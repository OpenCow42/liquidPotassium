import { describe, expect, it, vi } from "vitest";
import { createInfomaniakClient, describeDomainAction, runDomainAction, type DomainWorkflowRuntimeClient } from "../../../src/index.js";

const cases = [
  ["account", "listTeamUserRoles", "Core/ResourcesListTeamUserRoles", { account_id: 1 }, { path: { account: 1 } }],
  ["kdrive", "listCategories", "kDriveGetAllCategoriesV2", { drive_id: 2 }, { path: { drive_id: 2 } }],
  ["kdrive", "listActivities", "kDriveGetDriveActivitiesOfAllTheUsersV3", { drive_id: 2, lang: "fr", cursor: " next ", limit: 5 }, { path: { drive_id: 2 }, query: { lang: "fr", cursor: "next", limit: 5 } }],
  [
    "kdrive", "listFileActivities", "kDriveGetFileActivitiesV3",
    { drive_id: 2, file_id: 3, cursor: " next ", limit: 5 },
    { path: { drive_id: 2, file_id: 3 }, query: { cursor: "next", limit: 5 } },
  ],
] as const;
describe("account and drive read workflows", () => {
  it.each(cases)("dispatches %s/%s", async (domain, action, operation, input, request) => {
    const envelope = { data: [] };
    const requestOperation = vi.fn().mockResolvedValue(envelope);
    const signal = new AbortController().signal;
    expect(describeDomainAction(domain, action)).toMatchObject({ mutating: false, operationIds: [operation] });
    expect((await runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain, action, input, signal })).result).toBe(envelope);
    expect(requestOperation).toHaveBeenCalledWith(operation, { ...request, signal });
  });
  it("defaults language and allows the maximum limit", async () => {
    const requestOperation = vi.fn().mockResolvedValue({});
    await runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain: "kdrive", action: "listActivities", input: { drive_id: 1, limit: 1000 } });
    expect(requestOperation).toHaveBeenCalledWith("kDriveGetDriveActivitiesOfAllTheUsersV3", { path: { drive_id: 1 }, query: { lang: "en", limit: 1000 } });
    await runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain: "kdrive", action: "listActivities", input: { drive_id: 1 } });
  });
  it("reads file activity through the client and preserves the envelope", async () => {
    const envelope = { result: "success", data: [{ id: 8 }], cursor: "next", has_more: true, response_at: "2026-12-13T00:00:00Z" };
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => Response.json(envelope));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    const signal = new AbortController().signal;
    const result = await client.workflows.run({ domain: "kdrive", action: "listFileActivities", input: { drive_id: 2, file_id: 3, limit: 1000 }, signal });
    expect(result.result).toEqual(envelope);
    expect(fetch).toHaveBeenCalledWith("https://api.infomaniak.com/3/drive/2/files/3/activities?limit=1000", expect.objectContaining({ method: "GET", signal }));
    await client.workflows.run({ domain: "kdrive", action: "listFileActivities", input: { drive_id: 2, file_id: 3 } });
    expect(fetch).toHaveBeenLastCalledWith("https://api.infomaniak.com/3/drive/2/files/3/activities", expect.objectContaining({ method: "GET" }));
  });
  it.each([
    ["account", "listTeamUserRoles", {}], ["account", "listTeamUserRoles", { account_id: 0 }], ["kdrive", "listCategories", { drive_id: Number.MAX_SAFE_INTEGER + 1 }],
    ["kdrive", "listActivities", { drive_id: 1, extra: true }], ["kdrive", "listActivities", { drive_id: 1, lang: "xx" }], ["kdrive", "listActivities", { drive_id: 1, cursor: "" }],
    ["kdrive", "listActivities", { drive_id: 1, limit: 4 }], ["kdrive", "listActivities", { drive_id: 1, limit: 1001 }], ["kdrive", "listActivities", { drive_id: 1, limit: 1.5 }],
  ])("rejects invalid %s/%s input", async (domain, action, input) => {
    const requestOperation = vi.fn();
    await expect(runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain, action, input })).rejects.toThrow();
    expect(requestOperation).not.toHaveBeenCalled();
  });
  it.each([
    {},
    { drive_id: 1 },
    { drive_id: 0, file_id: 2 },
    { drive_id: 1, file_id: -1 },
    { drive_id: 1, file_id: Number.MAX_SAFE_INTEGER + 1 },
    { drive_id: 1, file_id: 2, extra: true },
    { drive_id: 1, file_id: 2, cursor: " " },
    { drive_id: 1, file_id: 2, limit: 4 },
    { drive_id: 1, file_id: 2, limit: 1001 },
    { drive_id: 1, file_id: 2, limit: 5.5 },
  ])("rejects invalid file activity input %j", async (input) => {
    const requestOperation = vi.fn();
    await expect(runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain: "kdrive", action: "listFileActivities", input })).rejects.toThrow();
    expect(requestOperation).not.toHaveBeenCalled();
  });
});
