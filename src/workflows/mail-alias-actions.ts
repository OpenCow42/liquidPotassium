import { InfomaniakError } from "../client/errors.js";
import { field, integerParam, operationAction, optionalQuery, optionalString, requiredInteger, requiredString, withSignal } from "./domain-action-helpers.js";
import type { DomainActionDefinition } from "./domain-action-types.js";

const mailboxFields = [
  field("service_mail", "number", true, "Mail Hosting service identifier."),
  field("mailbox", "string", true, "Mailbox username."),
];

function mailboxPath(input: Record<string, unknown>) {
  return { service_mail: requiredInteger(input, "service_mail"), mailbox: requiredString(input, "mailbox") };
}

export const mailAliasActions: readonly DomainActionDefinition[] = [
  operationAction({
    domain: "mail",
    action: "listMailboxAliases",
    operationId: "Mail/ServicesListMailboxAliasesV2",
    summary: "List aliases for one mailbox.",
    description: "Read a page of Mail Hosting aliases with their addresses and statuses.",
    input: [
      ...mailboxFields,
      field("search", "string", false, "Filter alias addresses."),
      field("page", "number", false, "Page number."),
      field("per_page", "number", false, "Number of aliases per page."),
    ],
    buildRequest: (input, signal) =>
      withSignal({
        path: mailboxPath(input),
        query: optionalQuery({
          search: optionalString(input, "search"),
          page: integerParam(input.page),
          per_page: integerParam(input.per_page),
        }),
      }, signal),
  }),
  operationAction({
    domain: "mail",
    action: "createMailboxAlias",
    operationId: "Mail/ServicesCreateMailboxAliasesV2",
    summary: "Create an alias for one mailbox.",
    description: "Add one alias using the Mail Hosting v2 route.",
    input: [...mailboxFields, field("alias", "string", true, "Alias username or address.")],
    buildRequest: (input, signal) => {
      const alias = requiredString(input, "alias");
      if (!/^[A-Za-z0-9._@-]+$/u.test(alias)) {
        throw new InfomaniakError("alias contains characters that Mail Hosting does not accept.");
      }
      return withSignal({ path: mailboxPath(input), body: { alias } }, signal);
    },
  }),
  operationAction({
    domain: "mail",
    action: "deleteMailboxAlias",
    operationId: "Mail/ServicesDeleteMailboxAliasesV2",
    summary: "Delete an alias from one mailbox.",
    description: "Remove the specified alias using the Mail Hosting v2 route.",
    input: [...mailboxFields, field("alias", "string", true, "Alias username or address to remove.")],
    buildRequest: (input, signal) =>
      withSignal({ path: { ...mailboxPath(input), alias: requiredString(input, "alias") } }, signal),
  }),
];
