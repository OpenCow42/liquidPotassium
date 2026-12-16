import { describe, expect, it, vi } from "vitest";
import { createInfomaniakOpenClawTools } from "../../../src/openclaw/infomaniak-tools.js";
import { hosting, success } from "../workflows/mail-organization-fixture.js";

const createFilterOperations = [
  "Mail/ServicesListFilters",
  "get_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_folders",
  "Mail/ServicesAddAFilter",
];

describe("OpenClaw mail organization workflow policy", () => {
  it("uses the existing workflow tools and applies allowlists to every preflight", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const allowed = createInfomaniakOpenClawTools({ fetch, config: { allowedDomains: ["mail"] } });
    const listing = await allowed.find((tool) => tool.name === "infomaniak_workflow_list")!.execute("mail", { domain: "mail" });
    expect(listing.details).toMatchObject({
      actions: expect.arrayContaining([
        expect.objectContaining({ action: "getFolder", mutating: false, operationIds: ["MailApplication/ListFolders"] }),
        expect.objectContaining({ action: "deleteFolder", mutating: true, operationIds: ["MailApplication/ListFolders", "MailApplication/DeleteFolder"] }),
        expect.objectContaining({ action: "createFilter", mutating: true, operationIds: createFilterOperations }),
        expect.objectContaining({ action: "exportSieveScript", mutating: false, operationIds: ["Mail/ServicesListFilters"] }),
        expect.objectContaining({ action: "importSieveScript", mutating: true, operationIds: ["Mail/ServicesListFilters", "Mail/ServicesAddAScript"] }),
      ]),
    });
    const partial = createInfomaniakOpenClawTools({ fetch, config: { allowedOperations: ["MailApplication/DeleteFolder", "Mail/ServicesAddAFilter"] } });
    const describeTool = partial.find((tool) => tool.name === "infomaniak_workflow_describe")!;
    await expect(describeTool.execute("mail", { domain: "mail", action: "deleteFolder" })).rejects.toThrow("not allowed");
    await expect(describeTool.execute("mail", { domain: "mail", action: "createFilter" })).rejects.toThrow("not allowed");
    const denied = createInfomaniakOpenClawTools({
      fetch, config: { blockMutating: false, allowedOperations: createFilterOperations, deniedOperations: [createFilterOperations[1]!] },
    });
    await expect(denied.find((tool) => tool.name === "infomaniak_workflow_run")!.execute("mail", {
      domain: "mail", action: "createFilter", input: { ...hosting, dry_run: true }, confirm_mutating: true,
    })).rejects.toThrow("not allowed");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("preserves mutation blocks and confirmation and previews with authorized preflights only", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(success({ use_scripts: false, filters: [] }))
      .mockResolvedValueOnce(success({ folders: [{ name: "Archive" }] }));
    const controller = new AbortController();
    const params = {
      domain: "mail",
      action: "createFilter",
      input: {
        ...hosting, dry_run: true,
        payload: { name: "Preview", conditions: [{ property: "from", operator: "is", value: "x@example.test" }], actions: [{ type: "move", value: "Archive" }] },
      },
    };
    const locked = createInfomaniakOpenClawTools({ fetch });
    await expect(locked.find((tool) => tool.name === "infomaniak_workflow_run")!.execute("mail", {
      ...params, confirm_mutating: true,
    })).rejects.toThrow("blocked by plugin config");
    const allowed = createInfomaniakOpenClawTools({
      fetch, config: { blockMutating: false, allowedOperations: createFilterOperations, token: "mail-fixture" },
    });
    const run = allowed.find((tool) => tool.name === "infomaniak_workflow_run")!;
    await expect(run.execute("mail", params)).rejects.toThrow("confirm_mutating=true");
    expect(fetch).not.toHaveBeenCalled();
    const result = await run.execute("mail", { ...params, confirm_mutating: true }, controller.signal);
    expect(result.details).toMatchObject({ result: { result: "dry_run", data: { name: "Preview", is_enabled: false } } });
    expect(fetch.mock.calls.map(([, request]) => [request?.method, request?.signal]))
      .toEqual([["GET", controller.signal], ["GET", controller.signal]]);
  });
});
