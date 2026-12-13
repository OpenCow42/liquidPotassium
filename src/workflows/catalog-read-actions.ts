import { InfomaniakError } from "../client/errors.js";
import { field, operationAction, optionalQuery, requiredString, withSignal } from "./domain-action-helpers.js";
import type { DomainActionDefinition, DomainActionInputField, OperationActionOptions } from "./domain-action-types.js";

const lang = field("lang", "string", false, "Language: de, en, es, fr, or it.");
const page = field("page", "number", false, "Positive page number.");
const perPage = field("per_page", "number", false, "Results per page, from 1 to 100.");
const account = field("account_id", "number", true, "Infomaniak account identifier.");
const cloud = field("public_cloud_id", "number", false, "Public Cloud product identifier.");
const include = field("with", "string", false, "Related resources to include.");
const inventoryFields = [account, cloud, include, page, field("per_page", "number", false, "Positive number of results per page.")];

function checkedAction(options: OperationActionOptions): DomainActionDefinition {
  const { buildRequest } = options;
  const fields: readonly DomainActionInputField[] = options.input ?? [];
  return operationAction({
    ...options,
    buildRequest: (input, signal) => {
      for (const key of Object.keys(input)) {
        if (!fields.some((item) => item.name === key)) throw new InfomaniakError(`Unknown input: ${key}.`);
      }
      return buildRequest ? buildRequest(input, signal) : withSignal({}, signal);
    },
  });
}

function positive(input: Record<string, unknown>, key: string, required: true): number;
function positive(input: Record<string, unknown>, key: string, required?: false, max?: number): number | undefined;
function positive(input: Record<string, unknown>, key: string, required = false, max = Number.MAX_SAFE_INTEGER): number | undefined {
  const value = input[key];
  if (value === undefined && !required) return undefined;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > max) {
    throw new InfomaniakError(`${key} must be a positive safe integer no greater than ${max}.`);
  }
  return value;
}

function optionalText(input: Record<string, unknown>, key: string): string | undefined {
  return input[key] === undefined ? undefined : requiredString(input, key);
}

function faqLanguage(input: Record<string, unknown>): string | undefined {
  const value = optionalText(input, "lang");
  if (value !== undefined && !["de", "en", "es", "fr", "it"].includes(value)) throw new InfomaniakError("lang must be de, en, es, fr, or it.");
  return value;
}

function faqPagination(input: Record<string, unknown>, maxPage = Number.MAX_SAFE_INTEGER): Record<string, unknown> {
  return optionalQuery({ lang: faqLanguage(input), page: positive(input, "page", false, maxPage), per_page: positive(input, "per_page", false, 100) });
}

function accountQuery(input: Record<string, unknown>): Record<string, unknown> {
  return optionalQuery({
    account_id: positive(input, "account_id", true),
    public_cloud_id: positive(input, "public_cloud_id"),
    with: optionalText(input, "with"),
    page: positive(input, "page"),
    per_page: positive(input, "per_page"),
  });
}

export const catalogReadActions: readonly DomainActionDefinition[] = [
  checkedAction({
    domain: "core", action: "searchFaqs", operationId: "ToolsSearchPublishedFaqsV2", summary: "Search published FAQs.", description: "Search published FAQs and return the upstream response envelope.",
    input: [field("q", "string", true, "Search text."), lang, page, perPage],
    buildRequest: (input, signal) => withSignal({ query: { q: requiredString(input, "q"), ...faqPagination(input, 100) } }, signal),
  }),
  checkedAction({
    domain: "core", action: "getFaq", operationId: "ToolsShowAFaqV2", summary: "Read one FAQ.", description: "Read one FAQ and return the upstream response envelope.",
    input: [field("faq_id", "number", true, "FAQ identifier."), lang],
    buildRequest: (input, signal) => withSignal({ path: { faq: positive(input, "faq_id", true) }, query: optionalQuery({ lang: faqLanguage(input) }) }, signal),
  }),
  checkedAction({
    domain: "core", action: "listPopularFaqs", operationId: "ToolsPopularFaqsV2", summary: "List popular FAQs.", description: "List popular FAQs and return the upstream response envelope.", input: [lang],
    buildRequest: (input, signal) => withSignal({ query: optionalQuery({ lang: faqLanguage(input) }) }, signal),
  }),
  checkedAction({
    domain: "core", action: "listFaqServices", operationId: "ToolsListAllFaqsServicesV2", summary: "List FAQ services.", description: "List FAQ services and return the upstream response envelope.", input: [lang],
    buildRequest: (input, signal) => withSignal({ query: optionalQuery({ lang: faqLanguage(input) }) }, signal),
  }),
  checkedAction({
    domain: "core", action: "listFaqsByService", operationId: "ToolsListFaqsByServiceV2", summary: "List FAQs for a service slug.", description: "List FAQs for a service slug and return the upstream response envelope.",
    input: [field("service_slug", "string", true, "FAQ service slug."), lang, page, perPage],
    buildRequest: (input, signal) => withSignal({ path: { service: requiredString(input, "service_slug") }, query: faqPagination(input) }, signal),
  }),
  checkedAction({
    domain: "publicCloud", action: "listAccountProjects", operationId: "Public/CloudListAllProjects", summary: "List Public Cloud projects for an account.", description: "List account projects and return the upstream response envelope.",
    input: [...inventoryFields, field("group_by", "string", false, "Group by public_cloud.")],
    buildRequest: (input, signal) => {
      const group = optionalText(input, "group_by");
      if (group !== undefined && group !== "public_cloud") throw new InfomaniakError("group_by must be public_cloud.");
      return withSignal({ query: { ...accountQuery(input), ...optionalQuery({ group_by: group }) } }, signal);
    },
  }),
  checkedAction({
    domain: "publicCloud", action: "listAccountObjectStorages", operationId: "Public/CloudListAllObjectStorages", summary: "List Object Storages for an account.", description: "List account Object Storages and return the upstream response envelope.", input: inventoryFields,
    buildRequest: (input, signal) => withSignal({ query: accountQuery(input) }, signal),
  }),
  checkedAction({ domain: "publicCloud", action: "listS3Regions", operationId: "Public/CloudGetRegions", summary: "List Object Storage regions.", description: "List Object Storage regions and return the upstream response envelope." }),
  checkedAction({ domain: "publicCloud", action: "listKubernetesRegions", operationId: "Public/CloudListRegions", summary: "List Kubernetes regions.", description: "List Kubernetes regions and return the upstream response envelope." }),
  checkedAction({ domain: "publicCloud", action: "listKubernetesVersions", operationId: "Public/CloudListKubernetesVersions", summary: "List Kubernetes versions.", description: "List Kubernetes versions and return the upstream response envelope." }),
  checkedAction({
    domain: "publicCloud", action: "listKubernetesAvailabilityZones", operationId: "Public/CloudListAvailabilityZones", summary: "List Kubernetes availability zones.", description: "List availability zones for a Kubernetes region and return the upstream response envelope.",
    input: [field("region", "string", true, "Kubernetes region: dc3-a or dc4-a.")],
    buildRequest: (input, signal) => {
      const region = requiredString(input, "region");
      if (region !== "dc3-a" && region !== "dc4-a") throw new InfomaniakError("region must be dc3-a or dc4-a.");
      return withSignal({ query: { region } }, signal);
    },
  }),
  checkedAction({ domain: "publicCloud", action: "listDatabaseRegions", operationId: "get_1_public_clouds_dbaas_regions", summary: "List Database Service regions.", description: "List Database Service regions and return the upstream response envelope." }),
  checkedAction({ domain: "publicCloud", action: "listDatabaseEngines", operationId: "Public/CloudListTypes", summary: "List Database Service engines.", description: "List Database Service engines and return the upstream response envelope." }),
  checkedAction({
    domain: "publicCloud", action: "getS3Prices", operationId: "Public/CloudGetPrices", summary: "Read Object Storage prices.", description: "Read Object Storage prices and return the upstream response envelope.",
    input: [field("currency", "string", false, "Price currency: CHF or EUR.")],
    buildRequest: (input, signal) => {
      const currency = optionalText(input, "currency");
      if (currency !== undefined && currency !== "CHF" && currency !== "EUR") throw new InfomaniakError("currency must be CHF or EUR.");
      return withSignal({ query: currency === undefined ? {} : { filter: { currency } } }, signal);
    },
  }),
  checkedAction({ domain: "publicCloud", action: "listMediaConverterPacks", operationId: "mediaConversionListPacks", summary: "List Media Converter packs.", description: "List Media Converter packs and return the upstream response envelope." }),
  checkedAction({
    domain: "publicCloud", action: "getMediaConverterPack", operationId: "mediaConversionShowPack", summary: "Read one Media Converter pack.", description: "Read a Media Converter pack and return the upstream response envelope.",
    input: [field("pack_id", "string", true, "Pack identifier.")],
    buildRequest: (input, signal) => withSignal({ path: { pack: requiredString(input, "pack_id") } }, signal),
  }),
  checkedAction({
    domain: "publicCloud", action: "listAccountMediaConverters", operationId: "mediaConversionListConverters", summary: "List Media Converters for an account.", description: "List account Media Converters and return the upstream response envelope.", input: [account],
    buildRequest: (input, signal) => withSignal({ path: { account: positive(input, "account_id", true) } }, signal),
  }),
];
