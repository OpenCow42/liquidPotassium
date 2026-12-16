import { describe, expect, it } from "vitest";
import { hosting, hostingBase, mailFixture, success } from "./mail-organization-fixture.js";

const filtersUrl = `${hostingBase}/filters`;
const scriptsUrl = `${filtersUrl}/scripts`;
const getConfig = { method: "GET", url: filtersUrl };
const source = 'if header :contains "Subject" "Weekly" { stop; }\n';
const revised = 'if header :contains "Subject" "Digest" { stop; }\n';
const script = { name: "Weekly", content: source, is_enabled: "false" };
const config = {
  use_scripts: "true",
  prevent_script: "0",
  scripts: [script],
  script: "mailbox-wide generated source",
  filters: [{ name: "Keep me" }],
};

describe("named Sieve scripts", () => {
  it("lists summaries and reads and exports the selected source only", async () => {
    const { run, requests } = mailFixture(success(config), success(config), success(config));
    expect((await run("listSieveScripts", hosting)).result).toEqual({ result: "success", data: {
      use_scripts: true, prevent_script: false, scripts: [{ name: script.name, is_enabled: false }],
    } });
    expect((await run("getSieveScript", { ...hosting, name: script.name })).result).toEqual({
      result: "success", data: { name: script.name, is_enabled: false, content: source },
    });
    expect((await run("exportSieveScript", { ...hosting, name: script.name })).result).toEqual({
      result: "success", data: { name: script.name, content: source },
    });
    expect(requests()).toEqual([getConfig, getConfig, getConfig]);
  });

  it("creates and imports disabled scripts, enables, updates without deactivation, disables, and deletes", async () => {
    const activated = { ...script, is_enabled: "1" };
    const renamed = { ...activated, name: "New & named", content: revised };
    const backup = { ...script, name: "Backup" };
    const { run, requests } = mailFixture(
      success({ ...config, scripts: [] }), success(true),
      success(config), success(true),
      success({ ...config, scripts: [script, backup] }), success(true),
      success({ ...config, scripts: [activated, backup] }), success(true),
      success({ ...config, scripts: [renamed, backup] }), success(true),
      success({ ...config, scripts: [{ ...renamed, is_enabled: false }, backup] }), success(true),
    );
    await run("createSieveScript", { ...hosting, name: script.name, content: source });
    await run("importSieveScript", { ...hosting, name: backup.name, content: source });
    await run("enableSieveScript", { ...hosting, name: script.name, confirm: true });
    await run("updateSieveScript", { ...hosting, name: script.name, new_name: renamed.name, content: revised, confirm: true });
    await run("disableSieveScript", { ...hosting, name: renamed.name });
    await run("deleteSieveScript", { ...hosting, name: renamed.name, confirm: true });
    expect(requests()).toEqual([
      getConfig, { method: "POST", url: scriptsUrl, body: { name: script.name, content: source, is_enabled: false } },
      getConfig, { method: "POST", url: scriptsUrl, body: { name: backup.name, content: source, is_enabled: false } },
      getConfig, { method: "PUT", url: `${scriptsUrl}/set_activation`, body: { name: script.name, is_enabled: true } },
      getConfig, { method: "PATCH", url: scriptsUrl, body: { name: renamed.name, old_name: script.name, content: revised, is_enabled: true } },
      getConfig, { method: "PUT", url: `${scriptsUrl}/set_activation`, body: { name: renamed.name, is_enabled: false } },
      getConfig, { method: "DELETE", url: `${scriptsUrl}?name=New+%26+named` },
    ]);
  });

  it("checks all dry runs and avoids resubmitting unchanged updates or activation", async () => {
    const { run, requests } = mailFixture(...Array.from({ length: 8 }, () => success(config)));
    const input = { ...hosting, name: script.name, dry_run: true };
    for (const action of ["createSieveScript", "importSieveScript"]) {
      await expect(run(action, { ...input, name: "New", content: revised })).resolves.toMatchObject({ result: { result: "dry_run", data: { is_enabled: false } } });
    }
    await expect(run("updateSieveScript", { ...input, content: revised })).resolves.toMatchObject({ result: { result: "dry_run", data: { old_name: script.name } } });
    await expect(run("updateSieveScript", { ...hosting, name: script.name, content: source, confirm: true })).resolves.toMatchObject({ result: { result: "unchanged" } });
    await expect(run("enableSieveScript", input)).resolves.toMatchObject({ result: { result: "dry_run", data: { is_enabled: true } } });
    await expect(run("disableSieveScript", input)).resolves.toMatchObject({ result: { result: "dry_run", data: { is_enabled: false } } });
    await expect(run("disableSieveScript", { ...hosting, name: script.name })).resolves.toMatchObject({ result: { result: "unchanged" } });
    await expect(run("deleteSieveScript", input)).resolves.toMatchObject({ result: { result: "dry_run", data: { name: script.name } } });
    expect(requests()).toEqual(Array(8).fill(getConfig));
  });

  it.each([
    { use_scripts: false, prevent_script: false },
    { use_scripts: true, prevent_script: true },
    { use_scripts: true, prevent_script: undefined },
    { use_scripts: undefined, prevent_script: false },
  ])("blocks Sieve writes when the current mode is ineligible (%j)", async (mode) => {
    const { run, requests } = mailFixture(...Array.from({ length: 6 }, () => success({ ...config, ...mode })));
    for (const action of ["createSieveScript", "importSieveScript", "updateSieveScript", "enableSieveScript", "disableSieveScript", "deleteSieveScript"]) {
      const content = /^(create|import|update)/.test(action) ? { content: source } : {};
      await expect(run(action, { ...hosting, name: script.name, confirm: true, ...content })).rejects.toThrow("supported mailbox already in advanced");
    }
    expect(requests()).toEqual(Array(6).fill(getConfig));
  });

  it.each([
    ["createSieveScript", { name: "wEEKLY", content: source }, config, "already exists"],
    ["updateSieveScript", { name: script.name, new_name: "Backup", content: revised, confirm: true },
      { ...config, scripts: [script, { ...script, name: "Backup" }] }, "already exists"],
    ["updateSieveScript", { name: script.name, content: revised, confirm: true },
      { ...config, scripts: [{ ...script, is_enabled: "unknown" }] }, "settings could not be preserved"],
    ["updateSieveScript", { name: script.name, content: revised, confirm: true },
      { ...config, scripts: [{ ...script, unsupported: true }] }, "settings could not be preserved"],
    ["exportSieveScript", { name: script.name }, { ...config, scripts: [{ ...script, content: null }] }, "script's source"],
    ["getSieveScript", { name: "weekly" }, config, "exact, unambiguous"],
    ["enableSieveScript", { name: script.name }, config, "confirm=true"],
    ["enableSieveScript", { name: script.name, confirm: true },
      { ...config, scripts: [script, { name: "Other", is_enabled: "true" }] }, "Another script may be active"],
  ] as const)("fails safely for %s", async (action, input, data, error) => {
    const { run, requests } = mailFixture(success(data));
    await expect(run(action, { ...hosting, ...input })).rejects.toThrow(error);
    expect(requests()).toEqual([getConfig]);
  });

  it("rejects empty or NUL-containing source, file paths and unconfirmed edits before transport", async () => {
    const { run, fetch } = mailFixture();
    await expect(run("createSieveScript", { ...hosting, name: script.name, content: " \n" })).rejects.toThrow("nonblank string");
    await expect(run("importSieveScript", { ...hosting, name: script.name, content: "stop;\0" })).rejects.toThrow("NUL");
    await expect(run("importSieveScript", { ...hosting, name: script.name, file_path: "/fixture/test.sieve" })).rejects.toThrow("Unknown input");
    await expect(run("updateSieveScript", { ...hosting, name: script.name, content: revised })).rejects.toThrow("confirm=true");
    await expect(run("deleteSieveScript", { ...hosting, name: script.name })).rejects.toThrow("confirm=true");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("cancels the preflight through the injected fetch", async () => {
    const { client, fetch } = mailFixture();
    const controller = new AbortController();
    fetch.mockImplementationOnce(async (_url, init) => {
      controller.abort();
      init?.signal?.throwIfAborted();
      return success(config);
    });
    await expect(client.workflows.run({
      domain: "mail", action: "deleteSieveScript", input: { ...hosting, name: script.name, confirm: true }, signal: controller.signal,
    })).rejects.toThrow(/abort/i);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
