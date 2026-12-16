import { InfomaniakError } from "../client/errors.js";
import {
  asRecord, mailString, nonblank, optionalBoolean, optionalMailString, requireConfirmation, responseBoolean, validateKeys,
} from "./mail-organization-helpers.js";
import type { NamedMailboxEntry } from "./mail-organization-helpers.js";

const properties = new Set(["body", "cc", "from", "reply-to", "size", "subject", "to", "x-infomaniak-type"]);
const comparisons = ["begin", "contains", "end", "is", "matches"];
const operators = new Set([...comparisons, ...comparisons.map((value) => `not ${value}`), ...comparisons.map((value) => `not_${value}`), "over", "under"]);
const parameterless = new Set(["discard", "flag_seen", "stop"]);
const filterKeys = ["name", "is_enabled", "has_all_of", "conditions", "actions", "template_id"];

interface FilterCondition {
  property: string;
  operator: string;
  value: string;
}

export type FilterAction =
  | { type: "move" | "copy"; value: string; create_a_folder?: never }
  | { type: "move"; create_a_folder: string; value?: never }
  | { type: "forward"; value: string; create_a_folder?: never }
  | { type: string; value?: never; create_a_folder?: never };

interface FilterChanges {
  name: string | undefined;
  is_enabled: boolean | undefined;
  has_all_of: boolean | undefined;
  conditions: FilterCondition[] | undefined;
  actions: FilterAction[] | undefined;
  template_id: number | null | undefined;
}

function filterConditions(value: unknown): FilterCondition[] {
  if (!Array.isArray(value) || value.length === 0) throw new InfomaniakError("Provide at least one filter condition.");
  return Array.from(value, (condition: unknown) => {
    const record = asRecord(condition);
    if (!record) throw new InfomaniakError("Each filter condition must be an object.");
    validateKeys(record, ["property", "operator", "value"]);
    const property = mailString(record, "property");
    const operator = mailString(record, "operator").replace(/^"(.*)"$/, "$1");
    if (!properties.has(property) || !operators.has(operator)) {
      throw new InfomaniakError("Choose a documented filter condition property and comparison operator.");
    }
    return { property, operator, value: mailString(record, "value") };
  });
}

function filterActions(value: unknown, saved: boolean): FilterAction[] {
  if (!Array.isArray(value) || value.length === 0) throw new InfomaniakError("Provide at least one filter action.");
  return Array.from(value, (action: unknown) => {
    const record = asRecord(action);
    if (!record) throw new InfomaniakError("Each filter action must be an object.");
    validateKeys(record, ["type", "value", "create_a_folder"]);
    const type = mailString(record, "type");
    const folder = record.create_a_folder;
    const creates = folder !== null && folder !== undefined;
    let destination = record.value;
    if (saved && Array.isArray(destination)) {
      if (destination.length > 1) throw new InfomaniakError("Supply replacement actions to update a filter with a multivalue action.");
      destination = destination[0];
    }
    if (saved && destination === "" && (parameterless.has(type) || creates)) destination = undefined;
    const hasValue = destination !== null && destination !== undefined;

    if (type === "move" || type === "copy") {
      if (creates && type === "move" && !hasValue && nonblank(folder)) return { type, create_a_folder: folder };
      if (!creates && nonblank(destination)) return { type, value: destination };
      throw new InfomaniakError("Provide an exact destination for move or copy, or create_a_folder for move.");
    }
    if (type === "forward") {
      if (creates || !nonblank(destination) || !/^[^@\s]+@[^@\s]+$/.test(destination)) {
        throw new InfomaniakError("Provide one email address for a forward action.");
      }
      return { type, value: destination };
    }
    if (parameterless.has(type) && !hasValue && !creates) return { type };
    throw new InfomaniakError("Use a documented filter action. Discard, flag_seen and stop take no value.");
  });
}

export function readFilterChanges(value: unknown): FilterChanges {
  const input = asRecord(value);
  if (!input) throw new InfomaniakError("payload must be a filter configuration object.");
  validateKeys(input, filterKeys);
  const template = input.template_id;
  if (template !== null && template !== undefined &&
      (typeof template !== "number" || !Number.isSafeInteger(template) || template <= 0)) {
    throw new InfomaniakError("template_id must be a positive safe integer or null.");
  }

  return {
    name: optionalMailString(input, "name"),
    is_enabled: optionalBoolean(input, "is_enabled"),
    has_all_of: optionalBoolean(input, "has_all_of"),
    conditions: input.conditions === undefined ? undefined : filterConditions(input.conditions),
    actions: input.actions === undefined ? undefined : filterActions(input.actions, false),
    template_id: template,
  };
}

function findTemplate(config: Record<string, unknown>, id: unknown): Record<string, unknown> | undefined {
  if (typeof id !== "number" || !Array.isArray(config.templates)) return undefined;
  return config.templates.map(asRecord).find((template) => template?.id === id);
}

function requireSafeActions(input: Record<string, unknown>, actions: FilterAction[], template: Record<string, unknown> | undefined) {
  const sensitive = (type: unknown) => type === "forward" || type === "discard";
  if (actions.some((action) => sensitive(action.type)) ||
      (Array.isArray(template?.actions) && template.actions.some((action: unknown) => sensitive(asRecord(action)?.type)))) {
    requireConfirmation(input, "Forwarding or discarding incoming mail");
  }
}

export function prepareFilter(
  changes: FilterChanges, config: Record<string, unknown>, input: Record<string, unknown>, existing?: NamedMailboxEntry,
) {
  const oldTemplate = existing?.template_id;
  if (existing && Object.keys(existing).some((key) => !filterKeys.includes(key))) {
    throw new InfomaniakError("The saved filter has unrecognized settings. Edit it in Mail to preserve those settings.");
  }
  const templateId = changes.template_id === undefined ? oldTemplate : changes.template_id;
  if (templateId !== null && templateId !== undefined && (typeof templateId !== "number" || !Number.isSafeInteger(templateId) || templateId < 1)) {
    throw new InfomaniakError("The saved template cannot be preserved. Explicitly supply template_id or null.");
  }
  const template = findTemplate(config, templateId);
  if (typeof changes.template_id === "number" && !template) throw new InfomaniakError("The selected filter template is unavailable for this mailbox.");

  const name = changes.name ?? existing?.name;
  if (!name) throw new InfomaniakError("payload.name is required when creating a filter.");
  const isEnabled = changes.is_enabled ?? (existing ? responseBoolean(existing.is_enabled) : false);
  const hasAllOf = changes.has_all_of ?? (existing ? responseBoolean(existing.has_all_of) : responseBoolean(template?.has_all_conditions) ?? true);
  if (typeof isEnabled !== "boolean" || typeof hasAllOf !== "boolean") {
    throw new InfomaniakError("Provide the missing filter activation or match setting explicitly.");
  }

  const source = existing ?? template;
  const conditions = changes.conditions ?? filterConditions(source?.conditions);
  const actions = changes.actions ?? filterActions(source?.actions, true);
  requireSafeActions(input, actions, template);
  return {
    name,
    is_enabled: isEnabled,
    has_all_of: hasAllOf,
    conditions,
    actions,
    ...(templateId === undefined ? {} : { template_id: templateId }),
  };
}

export function validateFilterActivation(filter: NamedMailboxEntry, config: Record<string, unknown>, input: Record<string, unknown>) {
  filterConditions(filter.conditions);
  const actions = filterActions(filter.actions, true);
  requireSafeActions(input, actions, findTemplate(config, filter.template_id));
  return actions;
}
