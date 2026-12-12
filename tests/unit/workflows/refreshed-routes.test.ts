import { describe, expect, it, vi } from "vitest";

import { createInfomaniakClient, describeDomainAction, getOperation } from "../../../src/index.js";

describe("refreshed kDrive and Mail workflows", () => {
  it("uses the v3 file hash route and returns the nullable chunk size", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      Response.json({ result: "success", data: { hash: "xxh3:sample", chunk_size: null } }),
    );
    const client = createInfomaniakClient({ token: "fixture-token", fetch });
    const abort = new AbortController();
    const result = await client.workflows.run({
      domain: "kdrive", action: "getFileHash", input: { drive_id: 42, file_id: 7 }, signal: abort.signal,
    });

    expect(result.result).toEqual({ result: "success", data: { hash: "xxh3:sample", chunk_size: null } });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.infomaniak.com/3/drive/42/files/7/hash",
      expect.objectContaining({ method: "GET", signal: abort.signal }),
    );
    expect(describeDomainAction("kdrive", "getFileHash").mutating).toBe(false);
    expect(getOperation("kDriveHashV3").docs?.url).toContain("/docs/api/get/3/drive/");
  });

  it("dispatches the v2 Mail aliases and retains mutation metadata", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json({ result: "success", data: [{ address: "demo@example.test", status: "enabled" }], page: 2, pages: 3 }))
      .mockResolvedValueOnce(Response.json({ result: "success", data: true }, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ result: "success", data: true }));
    const client = createInfomaniakClient({ token: "fixture-token", fetch });
    const mailbox = { service_mail: 12, mailbox: "demo" };
    const alias = "demo-alias@example.test";
    const path = "https://api.infomaniak.com/2/mail_hostings/12/mailboxes/demo/aliases";

    await expect(client.workflows.run({
      domain: "mail", action: "listMailboxAliases", input: { ...mailbox, page: 2, per_page: 5, search: "demo" },
    })).resolves.toMatchObject({ result: { page: 2, pages: 3, data: [{ address: "demo@example.test", status: "enabled" }] } });
    await expect(client.workflows.run({
      domain: "mail", action: "createMailboxAlias", input: { ...mailbox, alias: "invalid/alias" },
    })).rejects.toThrow("alias contains characters");
    await client.workflows.run({ domain: "mail", action: "createMailboxAlias", input: { ...mailbox, alias } });
    await client.workflows.run({ domain: "mail", action: "deleteMailboxAlias", input: { ...mailbox, alias } });

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch).toHaveBeenNthCalledWith(1, path + "?search=demo&page=2&per_page=5", expect.objectContaining({ method: "GET" }));
    expect(fetch).toHaveBeenNthCalledWith(2, path, expect.objectContaining({ method: "POST", body: JSON.stringify({ alias }) }));
    expect(fetch).toHaveBeenNthCalledWith(3, path + "/demo-alias%40example.test", expect.objectContaining({ method: "DELETE" }));
    expect(describeDomainAction("mail", "listMailboxAliases").mutating).toBe(false);
    expect(describeDomainAction("mail", "createMailboxAlias").mutating).toBe(true);
    expect(describeDomainAction("mail", "deleteMailboxAlias").mutating).toBe(true);
  });

  it("accepts legacy path arguments for a published wrapper after a template rename", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json({ result: "success" }))
      .mockResolvedValueOnce(Response.json({ result: "success" }));
    const client = createInfomaniakClient({ token: "fixture-token", fetch });
    const path = "https://api.infomaniak.com/1/mail_hostings/12/mailboxes/demo/signatures";

    await client.mail.operations.mailServiceslistallsignatures({ path: { mail_hosting_id: 12, mailbox_name: "demo" } });
    await client.mail.operations.mailServiceslistallsignatures({ path: { service_mail: 12, mailbox: "demo", mailbox_name: "old" } });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([path, path]);
  });
});
