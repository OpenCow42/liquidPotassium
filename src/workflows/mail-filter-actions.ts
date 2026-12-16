import { InfomaniakError } from "../client/errors.js";
import { field } from "./domain-action-helpers.js";
import type { DomainActionDefinition } from "./domain-action-types.js";
import { prepareFilter, readFilterChanges, validateFilterActivation } from "./mail-filter-payload.js";
import type { FilterAction } from "./mail-filter-payload.js";
import {
  asRecord, confirmedWrite, filterConfigOperation, filterFoldersOperation, findNamedEntry, mailboxFilterFields, mailboxFilterRequest,
  mailboxMode, mailOrganizationAction, mailString, namedEntries, namedField, nonblank, preview, readFilterConfig, requireConfirmation,
  requireUniqueName, responseBoolean, successData, unchanged,
} from "./mail-organization-helpers.js";
import type { MailboxFilterRequest } from "./mail-organization-helpers.js";

const createOperation = "Mail/ServicesAddAFilter";
const updateOperation = "Mail/ServicesUpdateAFilter";
const deleteOperation = "Mail/ServicesDeleteAFilter";
const activationOperation = "put_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_filters_set_activation";
const orderOperation = "put_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_filters_reorder";

function editableFilters(config: Record<string, unknown>) {
  if (responseBoolean(config.use_scripts) !== false) {
    throw new InfomaniakError("Standard filter changes require a mailbox already in standard filtering mode. Check listFilters.");
  }
  return namedEntries(config, "filters");
}

async function listFilterDestinations(request: MailboxFilterRequest) {
  const response = await request(filterFoldersOperation);
  const data = asRecord(successData(response, "The mailbox service did not return filter destinations. Check mailbox access."));
  if (!data) throw new InfomaniakError("The mailbox filter destinations are missing.");
  return { response, folders: namedEntries(data, "folders") };
}

async function validateFolderActions(actions: FilterAction[], request: MailboxFilterRequest) {
  const destinations = actions.filter((action) => action.type === "move" || action.type === "copy");
  if (destinations.length === 0) return;
  const { folders } = await listFilterDestinations(request);
  const names = new Set(folders.map((folder) => folder.name));
  const created = new Set<string>();
  for (const action of destinations) {
    if (action.value !== undefined && !names.has(action.value)) {
      throw new InfomaniakError("The rule destination is absent. Use the exact full name returned by listFilterFolders.");
    }
    const folder = action.create_a_folder;
    if (folder !== undefined) {
      if (names.has(folder) || created.has(folder)) throw new InfomaniakError("The inline folder already exists or would be created twice.");
      created.add(folder);
    }
  }
}

function editFilter(updating: boolean): DomainActionDefinition {
  return mailOrganizationAction({
    action: updating ? "updateFilter" : "createFilter",
    mutating: true,
    operationIds: [filterConfigOperation, filterFoldersOperation, updating ? updateOperation : createOperation],
    summary: updating ? "Update one standard server-side filter." : "Create a standard server-side filter.",
    description: updating
      ? "Supply only the filter fields to change. Omitted settings are copied from the exact selected rule."
      : "Rules persist on the server. New rules default to disabled and match all conditions.",
    input: [
      ...mailboxFilterFields,
      ...(updating ? [namedField] : []),
      field("payload", "object", true, "Filter fields: name, is_enabled, has_all_of, conditions, actions, template_id."),
    ],
    run: async (client, input, signal) => {
      const changes = readFilterChanges(input.payload);
      const oldName = updating ? mailString(input, "name") : undefined;
      const request = mailboxFilterRequest(client, input, signal);
      const config = await readFilterConfig(request);
      const filters = editableFilters(config);
      const existing = oldName === undefined ? undefined : findNamedEntry(filters, oldName, "filter");
      const payload = prepareFilter(changes, config, input, existing);
      requireUniqueName(filters.filter((filter) => filter !== existing), payload.name, "filter");
      await validateFolderActions(payload.actions, request);
      const body = oldName === undefined ? payload : { ...payload, old_name: oldName };
      return input.dry_run === true ? preview(body) : confirmedWrite(request, updating ? updateOperation : createOperation, { body });
    },
  });
}

function activation(enabled: boolean): DomainActionDefinition {
  return mailOrganizationAction({
    action: enabled ? "enableFilter" : "disableFilter",
    mutating: true,
    operationIds: [filterConfigOperation, ...(enabled ? [filterFoldersOperation] : []), activationOperation],
    summary: enabled ? "Enable one standard filter." : "Disable one standard filter.",
    description: "Change activation for the exact named rule without modifying its settings or position.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const request = mailboxFilterRequest(client, input, signal);
      const config = await readFilterConfig(request);
      const filter = findNamedEntry(editableFilters(config), name, "filter");
      if (responseBoolean(filter.is_enabled) === enabled && input.dry_run !== true) return unchanged;
      if (enabled) await validateFolderActions(validateFilterActivation(filter, config, input), request);
      const body = { name, is_enabled: enabled };
      return input.dry_run === true ? preview(body) : confirmedWrite(request, activationOperation, { body });
    },
  });
}

export const mailFilterActions: readonly DomainActionDefinition[] = [
  mailOrganizationAction({
    action: "listFilters",
    mutating: false,
    operationIds: [filterConfigOperation],
    summary: "List standard server-side filters in execution order.",
    description: "Includes the mailbox filtering mode and available templates. Use listSieveScripts for named scripts.",
    input: mailboxFilterFields,
    run: async (client, input, signal) => {
      const config = await readFilterConfig(mailboxFilterRequest(client, input, signal));
      return { result: "success", data: { ...mailboxMode(config), filters: namedEntries(config, "filters"), templates: config.templates } };
    },
  }),
  mailOrganizationAction({
    action: "listFilterFolders",
    mutating: false,
    operationIds: [filterFoldersOperation],
    summary: "List valid destinations for standard filter actions.",
    description: "Use exact full names from data.folders for move and copy actions.",
    input: mailboxFilterFields,
    run: async (client, input, signal) => (await listFilterDestinations(mailboxFilterRequest(client, input, signal))).response,
  }),
  mailOrganizationAction({
    action: "getFilter",
    mutating: false,
    operationIds: [filterConfigOperation],
    summary: "Inspect one standard server-side filter.",
    description: "Select one existing rule using the exact name from listFilters.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const config = await readFilterConfig(mailboxFilterRequest(client, input, signal));
      return { result: "success", data: findNamedEntry(namedEntries(config, "filters"), name, "filter") };
    },
  }),
  editFilter(false),
  editFilter(true),
  activation(true),
  activation(false),
  mailOrganizationAction({
    action: "reorderFilters",
    mutating: true,
    operationIds: [filterConfigOperation, orderOperation],
    summary: "Apply a complete standard filter execution order.",
    description: "Requires confirmation and each current exact rule name once. Preview includes the previous order.",
    input: [...mailboxFilterFields, field("order", "array", true, "Complete ordered list of current filter names.")],
    run: async (client, input, signal) => {
      const order = input.order;
      if (!Array.isArray(order) || !order.every(nonblank)) throw new InfomaniakError("order must be an array of filter names.");
      requireConfirmation(input, "Reordering filters");
      const request = mailboxFilterRequest(client, input, signal);
      const previous = editableFilters(await readFilterConfig(request)).map((filter) => filter.name);
      const names = new Set(order);
      if (order.length !== previous.length || names.size !== order.length ||
          new Set(previous).size !== previous.length || !previous.every((name) => names.has(name))) {
        throw new InfomaniakError("Include every current filter name exactly once in order. Refresh listFilters before retrying.");
      }
      if (input.dry_run === true) return preview({ previous_order: previous, order });
      if (order.every((name, index) => name === previous[index])) return unchanged;
      return confirmedWrite(request, orderOperation, { body: { order } });
    },
  }),
  mailOrganizationAction({
    action: "deleteFilter",
    mutating: true,
    operationIds: [filterConfigOperation, deleteOperation],
    summary: "Delete one named standard filter.",
    description: "Requires confirmation. Other rules remain in the same relative order.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      requireConfirmation(input, "Deleting a filter");
      const request = mailboxFilterRequest(client, input, signal);
      findNamedEntry(editableFilters(await readFilterConfig(request)), name, "filter");
      const query = { name };
      return input.dry_run === true ? preview(query) : confirmedWrite(request, deleteOperation, { query });
    },
  }),
];
