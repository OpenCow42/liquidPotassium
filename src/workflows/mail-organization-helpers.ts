import { InfomaniakError } from "../client/errors.js";
import type { OperationRequest } from "../client/generated-operation-client.js";
import { customAction, field, requiredInteger, withSignal } from "./domain-action-helpers.js";
import type { DomainActionDefinition, DomainWorkflowRuntimeClient } from "./domain-action-types.js";

const mutationFields = [
  field("dry_run", "boolean", false, "Check the change against current mailbox state without writing."),
  field("confirm", "boolean", false, "Explicitly authorize a destructive or sensitive change."),
];

export type MailOrganizationRun = Omit<DomainActionDefinition, "id" | "domain">;

export function mailOrganizationAction(options: MailOrganizationRun): DomainActionDefinition {
  const input = options.mutating ? [...options.input, ...mutationFields] : options.input;
  const keys = input.map((item) => item.name);
  return customAction({
    ...options,
    domain: "mail",
    input,
    run: async (client, values, signal) => {
      validateKeys(values, keys);
      if (options.mutating) {
        optionalBoolean(values, "dry_run");
        optionalBoolean(values, "confirm");
      }
      return options.run(client, values, signal);
    },
  });
}

export function validateKeys(input: Record<string, unknown>, keys: readonly string[]): void {
  for (const key of Object.keys(input)) {
    if (!keys.includes(key)) throw new InfomaniakError(`Unknown input field: ${key}.`);
  }
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function nonblank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !value.includes("\0");
}

export function mailString(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  if (!nonblank(value)) throw new InfomaniakError(`${key} must be a nonblank string without NUL characters.`);
  return value;
}

export function optionalMailString(input: Record<string, unknown>, key: string): string | undefined {
  return input[key] === undefined ? undefined : mailString(input, key);
}

export function pathSegment(input: Record<string, unknown>, key: string): string {
  const value = mailString(input, key);
  if (value === "." || value === "..") throw new InfomaniakError(`${key} must be a valid identifier.`);
  return value;
}

export function optionalBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
  const value = input[key];
  if (value !== undefined && typeof value !== "boolean") {
    throw new InfomaniakError(`${key} must be a boolean.`);
  }
  return value;
}

export function responseBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return undefined;
  switch (value.toLowerCase()) {
    case "true":
    case "1":
      return true;
    case "false":
    case "0":
      return false;
    default:
      return undefined;
  }
}

export function requireConfirmation(input: Record<string, unknown>, change: string): void {
  if (input.dry_run !== true && input.confirm !== true) {
    throw new InfomaniakError(`${change} requires confirm=true. Use dry_run=true to preview the change.`);
  }
}

export function successData(response: unknown, failure: string): unknown {
  const envelope = asRecord(response);
  if (envelope?.result !== "success") throw new InfomaniakError(failure);
  return envelope.data;
}

export const mailboxFilterFields = [
  field("service_mail", "number", true, "Positive Mail Hosting service identifier."),
  field("mailbox", "string", true, "Mailbox username (local part before @)."),
];

export const filterConfigOperation = "Mail/ServicesListFilters";
export const filterFoldersOperation = "get_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_folders";
export const namedField = field("name", "string", true, "Exact name from the mailbox listing.");

export function mailboxFilterRequest(client: DomainWorkflowRuntimeClient, input: Record<string, unknown>, signal: AbortSignal | undefined) {
  const hosting = requiredInteger(input, "service_mail");
  if (!Number.isSafeInteger(hosting) || hosting <= 0) throw new InfomaniakError("service_mail must be a positive safe integer.");
  const mailbox = mailString(input, "mailbox").trim();
  if (mailbox === "." || mailbox === ".." || /[@\s]/.test(mailbox)) {
    throw new InfomaniakError("mailbox must be the local part before @.");
  }

  return (operation: string, request: Pick<OperationRequest, "body" | "query"> = {}) =>
    client.requestOperation(operation, withSignal({ ...request, path: { mail_hosting_id: hosting, mailbox_name: mailbox } }, signal));
}

export type MailboxFilterRequest = ReturnType<typeof mailboxFilterRequest>;

export async function readFilterConfig(request: MailboxFilterRequest): Promise<Record<string, unknown>> {
  const data = asRecord(successData(await request(filterConfigOperation), "The mailbox service did not return its filtering configuration. Check mailbox access."));
  if (!data) throw new InfomaniakError("The mailbox filtering configuration is missing.");
  return data;
}

export type NamedMailboxEntry = { name: string } & Record<string, unknown>;

export function namedEntries(config: Record<string, unknown>, key: string): NamedMailboxEntry[] {
  const entries = config[key];
  if (!Array.isArray(entries)) throw new InfomaniakError(`The mailbox response did not include its ${key}.`);
  return entries.map((entry: unknown) => {
    const record = asRecord(entry);
    if (!record || !nonblank(record.name)) throw new InfomaniakError(`An entry in ${key} has no usable name.`);
    return { ...record, name: record.name };
  });
}

export function findNamedEntry(entries: NamedMailboxEntry[], name: string, label: string): NamedMailboxEntry {
  const matches = entries.filter((entry) => entry.name.toLowerCase() === name.toLowerCase());
  const entry = matches[0];
  if (!entry || matches.length > 1 || entry.name !== name) {
    throw new InfomaniakError(`Use an exact, unambiguous ${label} name from the mailbox listing.`);
  }
  return entry;
}

export function requireUniqueName(entries: NamedMailboxEntry[], name: string, label: string): void {
  if (entries.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
    throw new InfomaniakError(`A ${label} with that name already exists.`);
  }
}

export function mailboxMode(config: Record<string, unknown>) {
  return { use_scripts: responseBoolean(config.use_scripts), prevent_script: responseBoolean(config.prevent_script) };
}

export async function confirmedWrite(request: MailboxFilterRequest, operation: string, payload: Pick<OperationRequest, "body" | "query">) {
  const response = await request(operation, payload);
  const failure = "The mailbox service did not apply the change. Review the current configuration before retrying.";
  if (successData(response, failure) !== true) throw new InfomaniakError(failure);
  return response;
}

export function preview(data: unknown) {
  return { result: "dry_run", data };
}

export const unchanged = Object.freeze({ result: "unchanged", data: true });
