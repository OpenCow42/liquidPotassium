import { describe, expect, it, vi } from "vitest";
import { describeDomainAction, runDomainAction, type DomainWorkflowRuntimeClient } from "../../../src/index.js";

const cases: Array<[string, string, string, Record<string, unknown>, Record<string, unknown>]> = [
  ["core", "searchFaqs", "ToolsSearchPublishedFaqsV2", { q: " mail ", lang: "fr", page: 2, per_page: 5 }, { query: { q: "mail", lang: "fr", page: 2, per_page: 5 } }],
  ["core", "getFaq", "ToolsShowAFaqV2", { faq_id: 42, lang: "fr" }, { path: { faq: 42 }, query: { lang: "fr" } }],
  ["core", "listPopularFaqs", "ToolsPopularFaqsV2", {}, { query: {} }],
  ["core", "listFaqServices", "ToolsListAllFaqsServicesV2", {}, { query: {} }],
  ["core", "listFaqsByService", "ToolsListFaqsByServiceV2", { service_slug: "mail" }, { path: { service: "mail" }, query: {} }],
  ["publicCloud", "listAccountProjects", "Public/CloudListAllProjects", { account_id: 1, public_cloud_id: 2, with: "services", group_by: "public_cloud", per_page: 1 }, { query: { account_id: 1, public_cloud_id: 2, with: "services", group_by: "public_cloud", per_page: 1 } }],
  ["publicCloud", "listAccountObjectStorages", "Public/CloudListAllObjectStorages", { account_id: 1, page: 2 }, { query: { account_id: 1, page: 2 } }],
  ["publicCloud", "listS3Regions", "Public/CloudGetRegions", {}, {}],
  ["publicCloud", "listKubernetesRegions", "Public/CloudListRegions", {}, {}],
  ["publicCloud", "listKubernetesVersions", "Public/CloudListKubernetesVersions", {}, {}],
  ["publicCloud", "listKubernetesAvailabilityZones", "Public/CloudListAvailabilityZones", { region: " dc3-a " }, { query: { region: "dc3-a" } }],
  ["publicCloud", "listKubernetesAvailabilityZones", "Public/CloudListAvailabilityZones", { region: "dc4-a" }, { query: { region: "dc4-a" } }],
  ["publicCloud", "listDatabaseRegions", "get_1_public_clouds_dbaas_regions", {}, {}],
  ["publicCloud", "listDatabaseEngines", "Public/CloudListTypes", {}, {}],
  ["publicCloud", "getS3Prices", "Public/CloudGetPrices", { currency: "EUR" }, { query: { filter: { currency: "EUR" } } }],
  ["publicCloud", "listMediaConverterPacks", "mediaConversionListPacks", {}, {}],
  ["publicCloud", "getMediaConverterPack", "mediaConversionShowPack", { pack_id: "basic" }, { path: { pack: "basic" } }],
  ["publicCloud", "listAccountMediaConverters", "mediaConversionListConverters", { account_id: 1 }, { path: { account: 1 } }],
];

describe("catalog read workflows", () => {
  it.each(cases)("dispatches %s/%s and preserves its envelope", async (domain, action, operationId, input, request) => {
    const envelope = { data: { items: [] } };
    const requestOperation = vi.fn().mockResolvedValue(envelope);
    const client = { requestOperation } as unknown as DomainWorkflowRuntimeClient;
    const signal = new AbortController().signal;
    expect(describeDomainAction(domain, action)).toMatchObject({ mutating: false, operationIds: [operationId], input: expect.any(Array) });
    const result = await runDomainAction(client, { domain, action, input, signal });
    expect(requestOperation).toHaveBeenCalledWith(operationId, { ...request, signal });
    expect(result.result).toBe(envelope);
  });
  it("accepts FAQ pagination limits and service pages beyond the search limit", async () => {
    const requestOperation = vi.fn().mockResolvedValue({});
    const client = { requestOperation } as unknown as DomainWorkflowRuntimeClient;
    await runDomainAction(client, { domain: "core", action: "searchFaqs", input: { q: "ok", page: 100, per_page: 100, lang: "it" } });
    await runDomainAction(client, { domain: "core", action: "listFaqsByService", input: { service_slug: "mail", page: 101 } });
    expect(requestOperation).toHaveBeenLastCalledWith("ToolsListFaqsByServiceV2", { path: { service: "mail" }, query: { page: 101 } });
  });
  it("omits an unspecified currency and signal", async () => {
    const requestOperation = vi.fn().mockResolvedValue({});
    await runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain: "publicCloud", action: "getS3Prices" });
    expect(requestOperation).toHaveBeenCalledWith("Public/CloudGetPrices", { query: {} });
  });
  it.each([
    ["core", "searchFaqs", {}], ["core", "searchFaqs", { q: " " }], ["core", "getFaq", { faq_id: 0 }],
    ["core", "getFaq", { faq_id: Number.MAX_SAFE_INTEGER + 1 }], ["core", "searchFaqs", { q: "ok", page: "2" }],
    ["core", "searchFaqs", { q: "ok", lang: null }], ["core", "searchFaqs", { q: "ok", lang: "pt" }],
    ["core", "searchFaqs", { q: "ok", page: 101 }], ["core", "searchFaqs", { q: "ok", per_page: 101 }], ["core", "listFaqsByService", { service_slug: 4 }],
    ["publicCloud", "getS3Prices", { currency: "USD" }], ["publicCloud", "listAccountProjects", { account_id: 1, group_by: "other" }],
    ["publicCloud", "listAccountObjectStorages", { account_id: -1 }], ["publicCloud", "getMediaConverterPack", { pack_id: "" }],
    ["publicCloud", "listS3Regions", { extra: true }],
    ["publicCloud", "listKubernetesAvailabilityZones", {}], ["publicCloud", "listKubernetesAvailabilityZones", { region: " " }],
    ["publicCloud", "listKubernetesAvailabilityZones", { region: "dc5-a" }], ["publicCloud", "listKubernetesAvailabilityZones", { region: 1 }],
    ["publicCloud", "listKubernetesAvailabilityZones", { region: "dc3-a", extra: true }],
    ["publicCloud", "listKubernetesRegions", { extra: true }], ["publicCloud", "listKubernetesVersions", { extra: true }],
    ["publicCloud", "listDatabaseRegions", { extra: true }], ["publicCloud", "listDatabaseEngines", { extra: true }],
  ])("rejects invalid input for %s/%s", async (domain, action, input) => {
    const requestOperation = vi.fn();
    await expect(runDomainAction({ requestOperation } as unknown as DomainWorkflowRuntimeClient, { domain, action, input })).rejects.toThrow();
    expect(requestOperation).not.toHaveBeenCalled();
  });
});
