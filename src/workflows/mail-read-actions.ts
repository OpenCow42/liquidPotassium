import { InfomaniakError } from "../client/errors.js";
import { customAction, field, operationAction, optionalQuery, requiredInteger, requiredString, withSignal } from "./domain-action-helpers.js";
import type { DomainActionDefinition, DomainWorkflowRuntimeClient } from "./domain-action-types.js";

const logAccessOperation = "Mail/ServicesCheckIfYouHaveAccessToTheLogs";
const mailboxFields = [
  field("service_mail", "number", true, "Mail Hosting service identifier."),
  field("mailbox", "string", true, "Mailbox username."),
];
const paginationFields = [field("page", "number", false, "Positive page number."), field("per_page", "number", false, "Positive number of results per page.")];

function validateKeys(input: Record<string, unknown>, keys: readonly string[]): void {
  for (const key of Object.keys(input)) {
    if (!keys.includes(key)) throw new InfomaniakError(`Unknown input: ${key}.`);
  }
}

function positiveInteger(input: Record<string, unknown>, key: string): number;
function positiveInteger(input: Record<string, unknown>, key: string, optional: true): number | undefined;
function positiveInteger(input: Record<string, unknown>, key: string, optional = false): number | undefined {
  if (optional && input[key] === undefined) return undefined;
  const value = requiredInteger(input, key);
  if (!Number.isSafeInteger(value) || value <= 0) throw new InfomaniakError(`${key} must be a positive safe integer.`);
  return value;
}

function mailbox(input: Record<string, unknown>) {
  return { service_mail: positiveInteger(input, "service_mail"), mailbox: requiredString(input, "mailbox") };
}

function deliveryDirection(input: Record<string, unknown>): "sent" | "received" {
  const direction = requiredString(input, "direction");
  if (direction !== "sent" && direction !== "received") throw new InfomaniakError("direction must be sent or received.");
  return direction;
}

async function checkLogAccess(
  client: DomainWorkflowRuntimeClient,
  path: { mail_hosting_id: number; mailbox_name: string },
  signal: AbortSignal | undefined,
): Promise<void> {
  const access = await client.requestOperation(logAccessOperation, withSignal({ path }, signal));
  if (typeof access !== "object" || access === null || !("data" in access) || access.data !== true) {
    throw new InfomaniakError("Mailbox delivery log access was not confirmed.");
  }
}

export const mailReadActions: readonly DomainActionDefinition[] = [
  customAction({
    domain: "mail",
    action: "listDeliveryLogs",
    mutating: false,
    operationIds: [logAccessOperation, "Mail/ServicesGetLogs"],
    summary: "List one page of mailbox delivery logs.",
    description: "Check log access before reading sent or received delivery logs for a Unix-second time range.",
    input: [
      ...mailboxFields,
      field("direction", "string", true, "Delivery direction: sent or received."),
      field("start_at", "number", true, "Start of range as Unix seconds."),
      field("end_at", "number", true, "End of range as Unix seconds."),
      ...paginationFields,
      field("date", "string", false, "Date ordering: asc or desc."),
      field("domain", "string", false, "Filter by domain."),
    ],
    run: async (client, input, signal) => {
      validateKeys(input, ["service_mail", "mailbox", "direction", "start_at", "end_at", "page", "per_page", "date", "domain"]);
      const target = mailbox(input);
      const direction = deliveryDirection(input);
      const start = requiredInteger(input, "start_at");
      const end = requiredInteger(input, "end_at");
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
        throw new InfomaniakError("start_at and end_at must be ordered nonnegative Unix seconds.");
      }
      const page = positiveInteger(input, "page", true);
      const perPage = positiveInteger(input, "per_page", true);
      const date = input.date === undefined ? undefined : requiredString(input, "date");
      if (date !== undefined && date !== "asc" && date !== "desc") throw new InfomaniakError("date must be asc or desc.");
      const domain = input.domain === undefined ? undefined : requiredString(input, "domain");
      const path = { mail_hosting_id: target.service_mail, mailbox_name: target.mailbox };
      await checkLogAccess(client, path, signal);
      return client.requestOperation("Mail/ServicesGetLogs", withSignal({
        path: { ...path, way: direction },
        query: optionalQuery({ start_at: start, end_at: end, page, per_page: perPage, date, domain }),
      }, signal));
    },
  }),
  customAction({
    domain: "mail",
    action: "getDeliveryLogStatus",
    mutating: false,
    operationIds: [logAccessOperation, "Mail/ServicesGetLogStatus"],
    summary: "Get the status of a mailbox delivery log entry.",
    description: "Check log access and retrieve an entry using its message ID and Unix-second date from the log list.",
    input: [
      ...mailboxFields,
      field("direction", "string", true, "Delivery direction: sent or received."),
      field("message_id", "string", true, "Opaque delivery log entry ID."),
      field("date", "number", true, "Entry date as Unix seconds."),
    ],
    run: async (client, input, signal) => {
      validateKeys(input, ["service_mail", "mailbox", "direction", "message_id", "date"]);
      const target = mailbox(input);
      const direction = deliveryDirection(input);
      if (typeof input.message_id !== "string" || input.message_id.trim().length === 0) throw new InfomaniakError("message_id is required.");
      const messageId = input.message_id;
      const date = positiveInteger(input, "date");
      const path = { mail_hosting_id: target.service_mail, mailbox_name: target.mailbox };
      await checkLogAccess(client, path, signal);
      return client.requestOperation("Mail/ServicesGetLogStatus", withSignal({
        path: { ...path, way: direction, message_id: messageId },
        query: { date },
      }, signal));
    },
  }),
  operationAction({
    domain: "mail",
    action: "listEmailSnippets",
    operationId: "Mail/ServicesListAllEmailSnippets",
    summary: "List one page of mailbox email snippets.",
    description: "Read email snippets for one mailbox.",
    input: [...mailboxFields, ...paginationFields],
    buildRequest: (input, signal) => {
      validateKeys(input, ["service_mail", "mailbox", "page", "per_page"]);
      return withSignal({
        path: mailbox(input),
        query: optionalQuery({ page: positiveInteger(input, "page", true), per_page: positiveInteger(input, "per_page", true) }),
      }, signal);
    },
  }),
];
