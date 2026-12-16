import { describe, expect, it } from "vitest";
import type { MailFolderDetails } from "../../../src/index.js";
import { mailFixture, success } from "./mail-organization-fixture.js";

const mailbox = { mailbox_uuid: "mailbox/uuid" };
const base = "https://mail.infomaniak.com/api/mail/mailbox%2Fuuid/folder";
const listing = { method: "GET", url: `${base}?with=ik-static` };

function folder(id: string, path: string, changes: Partial<MailFolderDetails> = {}): MailFolderDetails {
  return {
    id,
    path,
    name: path.split("/").at(-1)!,
    role: null,
    is_fake: false,
    separator: "/",
    total_count: 0,
    thread_count: 0,
    unread_count: 0,
    children: [],
    ...changes,
  };
}

const child = folder("id/child", "Projects/Reports");
const parent = folder("reports-parent", "Projects", { children: [child] });
const archive = folder("archive", "Archive");
const renamed = folder("renamed", "Projects/Quarterly");
const moved = folder("moved", "Archive/Quarterly");

describe("Mail application folder workflows", () => {
  it("creates a root and a child, inspects, renames, moves, and deletes using current server IDs", async () => {
    const { run, requests, fetch, signal } = mailFixture(
      success([]), success(folder("reports-parent", "Projects")),
      success([folder("reports-parent", "Projects")]), success(child),
      success([parent, archive]), success([parent, archive]), success(renamed),
      success([folder("reports-parent", "Projects", { children: [renamed] }), archive]), success(moved),
      success([folder("archive", "Archive", { children: [moved] })]), success(true),
    );
    expect((await run("createFolder", { ...mailbox, name: "Projects" })).result).toMatchObject({ data: { id: parent.id } });
    expect((await run("createFolder", { ...mailbox, name: "Reports", parent_path: "Projects" })).result).toMatchObject({ data: child });
    expect((await run("getFolder", { ...mailbox, folder_id: child.id })).result).toEqual({ result: "success", data: { folder: child, parent, children: [] } });
    expect((await run("renameFolder", { ...mailbox, folder_path: child.path, name: "Quarterly", confirm: true })).result).toMatchObject({ data: renamed });
    expect((await run("moveFolder", { ...mailbox, folder_id: renamed.id, parent_id: archive.id, confirm: true })).result).toMatchObject({ data: moved });
    expect((await run("deleteFolder", { ...mailbox, folder_id: moved.id, confirm: true })).result).toEqual({ result: "success", data: true });
    expect(requests()).toEqual([
      listing, { method: "POST", url: base, body: { name: "Projects" } },
      listing, { method: "POST", url: base, body: { name: "Reports", path: "Projects" } },
      listing, listing, { method: "POST", url: `${base}/id%2Fchild/rename`, body: { name: "Quarterly" } },
      listing, { method: "POST", url: `${base}/renamed/move`, body: { to: archive.id } },
      listing, { method: "DELETE", url: `${base}/moved` },
    ]);
    for (const [, init] of fetch.mock.calls) {
      expect(init?.signal).toBe(signal);
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer mail-fixture");
    }
  });

  it("returns an existing folder and previews every mutation without writes", async () => {
    const tree = [parent, archive];
    const { run, requests } = mailFixture(...Array.from({ length: 7 }, () => success(tree)));
    expect((await run("getFolder", { ...mailbox, folder_id: parent.id })).result).toMatchObject({ data: { parent: null, children: [child] } });
    expect((await run("createFolder", { ...mailbox, name: "Reports", parent_id: parent.id, if_not_exists: true })).result).toEqual({ result: "already_exists", data: child });
    expect((await run("createFolder", { ...mailbox, name: "New", dry_run: true })).result).toMatchObject({ result: "dry_run", data: { target_path: "New" } });
    expect((await run("renameFolder", { ...mailbox, folder_id: child.id, name: "New", dry_run: true })).result).toMatchObject({ result: "dry_run", data: { target_path: "Projects/New" } });
    expect((await run("moveFolder", { ...mailbox, folder_id: child.id, parent_id: archive.id, dry_run: true })).result).toMatchObject({ result: "dry_run", data: { target_path: "Archive/Reports" } });
    expect((await run("deleteFolder", { ...mailbox, folder_id: child.id, dry_run: true })).result).toMatchObject({ result: "dry_run", data: child });
    expect((await run("renameFolder", { ...mailbox, folder_id: child.id, name: child.name })).result).toMatchObject({ result: "unchanged" });
    expect(requests()).toEqual(Array(7).fill(listing));
  });

  it("handles an alternate delimiter and a move to the existing parent", async () => {
    const dot = folder("dot", "Projects", { separator: ".", children: [folder("nested", "Projects.Child", { name: "Child", separator: "." })] });
    const { run, requests } = mailFixture(success([dot]), success([dot]));
    expect((await run("createFolder", { ...mailbox, parent_id: "dot", name: "Quarterly", dry_run: true })).result)
      .toMatchObject({ data: { target_path: "Projects.Quarterly" } });
    expect((await run("moveFolder", { ...mailbox, folder_id: "nested", parent_id: "dot" })).result).toMatchObject({ result: "unchanged" });
    expect(requests()).toEqual([listing, listing]);
  });

  it("inspects a listed folder whose parent is absent without guessing its identity", async () => {
    const { run } = mailFixture(success([child]));
    expect((await run("getFolder", { ...mailbox, folder_id: child.id })).result)
      .toMatchObject({ data: { folder: child, parent: null } });
  });

  it("refuses to create a cycle using nested folder relationships as well as paths", async () => {
    const inconsistent = folder("nested", "Different");
    const middle = folder("intermediate", "Projects/Middle", { children: [inconsistent] });
    const tree = folder(parent.id, parent.path, { children: [middle] });
    const { run, requests } = mailFixture(success([tree]));
    await expect(run("moveFolder", { ...mailbox, folder_id: parent.id, parent_id: inconsistent.id, dry_run: true })).rejects.toThrow("descendants");
    expect(requests()).toEqual([listing]);
  });

  it.each([
    { refresh: [archive], expected: "already_exists" },
    { refresh: [], expected: "conflict" },
    { refresh: [folder("fake", "Archive", { is_fake: true })], expected: "conflict" },
  ])("reconciles an idempotent create conflict against fresh state ($expected)", async ({ refresh, expected }) => {
    const { run, requests } = mailFixture(success([]), new Response(null, { status: 409 }), success(refresh));
    const result = run("createFolder", { ...mailbox, name: "Archive", if_not_exists: true });
    if (expected === "already_exists") await expect(result).resolves.toMatchObject({ result: { result: "already_exists", data: archive } });
    else await expect(result).rejects.toMatchObject({ status: 409 });
    expect(requests()).toEqual([listing, { method: "POST", url: base, body: { name: "Archive" } }, listing]);
  });

  it.each([401, 403, 500])("propagates HTTP %i with no retry", async (status) => {
    const { run, fetch } = mailFixture(success([]), new Response(null, { status, headers: { "x-request-id": "fixture" } }));
    await expect(run("createFolder", { ...mailbox, name: "Archive", if_not_exists: true })).rejects.toMatchObject({ status, headers: { "x-request-id": "fixture" } });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["createFolder", { name: "Archive" }, [archive], "already occupies"],
    ["createFolder", { name: "Archive", if_not_exists: true }, [folder("fake", "Archive", { is_fake: true })], "already occupies"],
    ["createFolder", { name: "A", parent_id: "fake" }, [folder("fake", "Archive", { is_fake: true })], "non-internal"],
    ["createFolder", { name: "A", parent_path: ".iK/Sub" }, [folder("internal", ".iK/Sub")], "non-internal"],
    ["createFolder", { name: "A/B" }, [], "leaf folder"],
    ["createFolder", { name: "." }, [], "leaf folder"],
    ["createFolder", { name: ".." }, [], "leaf folder"],
    ["createFolder", { name: "A\nB" }, [], "leaf folder"],
    ["createFolder", { name: "INBOX" }, [], "reserved"],
    ["getFolder", { folder_id: "absent" }, [], "absent"],
    ["getFolder", { folder_id: archive.id }, [archive, archive], "multiple folders"],
    ["renameFolder", { folder_id: archive.id, name: parent.name, dry_run: true }, [archive, parent], "already occupies"],
    ["renameFolder", { folder_id: archive.id, name: "New" }, [archive], "confirm=true"],
    ["renameFolder", { folder_id: parent.id, name: "New", confirm: true },
      [{ ...parent, children: [{ ...child, role: "sent" }] }], "System folders"],
    ["moveFolder", { folder_id: parent.id, parent_id: child.id, dry_run: true }, [parent], "descendants"],
    ["moveFolder", { folder_id: parent.id, parent_id: parent.id, dry_run: true }, [parent], "descendants"],
    ["moveFolder", { folder_path: parent.path, parent_path: "Different", dry_run: true }, [parent, folder(parent.id, "Different")], "multiple folders"],
    ["deleteFolder", { folder_id: parent.id, confirm: true }, [folder(parent.id, parent.path), child], "child folders"],
    ["moveFolder", { folder_id: child.id, parent_id: archive.id }, [parent, archive], "confirm=true"],
    ["deleteFolder", { folder_id: parent.id, confirm: true }, [parent], "child folders"],
    ["deleteFolder", { folder_id: archive.id, confirm: true }, [folder(archive.id, archive.path, { has_sub_folders: true })], "child folders"],
    ["deleteFolder", { folder_id: archive.id, confirm: true }, [folder(archive.id, archive.path, { total_count: -1 })], "could not verify"],
    ["deleteFolder", { folder_id: archive.id, confirm: true }, [folder(archive.id, archive.path, { unread_count: 1 })], "its messages"],
    ["deleteFolder", { folder_id: "system", confirm: true }, [folder("system", "Sent", { role: "sent" })], "System folders"],
    ["deleteFolder", { folder_id: "system", confirm: true }, [folder("system", "Fake", { is_fake: true })], "System folders"],
    ["deleteFolder", { folder_id: "system", confirm: true }, [folder("system", "INBOX")], "System folders"],
  ] as const)("fails %s preflight before writing (%s)", async (action, input, tree, error) => {
    const { run, requests } = mailFixture(success(tree));
    await expect(run(action, { ...mailbox, ...input })).rejects.toThrow(error);
    expect(requests()).toEqual([listing]);
  });

  it.each([
    ["getFolder", {}],
    ["getFolder", { folder_id: "A", folder_path: "B" }],
    ["getFolder", { mailbox_uuid: ".", folder_id: archive.id }],
    ["getFolder", { mailbox_uuid: "..", folder_id: archive.id }],
    ["getFolder", { folder_id: " " }],
    ["moveFolder", { folder_id: "A" }],
    ["createFolder", { name: "C", if_not_exists: "true" }],
    ["createFolder", { name: "C", dry_run: "true" }],
    ["createFolder", { name: "C", confirm: 1 }],
    ["createFolder", { name: "C", unexpected: true }],
    ["deleteFolder", { folder_id: archive.id }],
  ] as const)("rejects invalid %s input before reading", async (action, input) => {
    const { run, fetch } = mailFixture();
    await expect(run(action, { ...mailbox, ...input })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { id: null }, { path: null }, { name: null }, { separator: null }, { role: 5 }, { is_fake: 1 }, { children: null },
  ])("rejects incomplete folder metadata %j", async (overrides) => {
    const { run, requests } = mailFixture(success([overrides === null ? null : { ...archive, ...overrides }]));
    await expect(run("deleteFolder", { ...mailbox, folder_id: archive.id, confirm: true })).rejects.toThrow("incomplete folder information");
    expect(requests()).toEqual([listing]);
  });

  it("rejects unsuccessful or malformed application envelopes", async () => {
    const { run, requests } = mailFixture(
      Response.json({ result: "error", data: [] }), success(null),
      success([]), Response.json({ result: "error", data: archive }),
      success([archive]), success(false),
    );
    await expect(run("getFolder", { ...mailbox, folder_id: archive.id })).rejects.toThrow("folder listing");
    await expect(run("getFolder", { ...mailbox, folder_id: archive.id })).rejects.toThrow("folder hierarchy");
    await expect(run("createFolder", { ...mailbox, name: "Archive" })).rejects.toThrow("folder change");
    await expect(run("deleteFolder", { ...mailbox, folder_id: archive.id, confirm: true })).rejects.toThrow("confirm the folder was deleted");
    expect(requests().map((request) => request.method)).toEqual(["GET", "GET", "GET", "POST", "GET", "DELETE"]);
  });

  it.each(["", ".", ".."])("refuses ambiguous path segments in the typed application methods (%j)", (segment) => {
    const { client, fetch } = mailFixture();
    expect(() => client.mail.application.createFolder(segment, { name: "Folder" })).toThrow("valid mailbox or folder identifier");
    expect(() => client.mail.application.deleteFolder("mailbox", segment)).toThrow("valid mailbox or folder identifier");
    expect(fetch).not.toHaveBeenCalled();
  });
});
