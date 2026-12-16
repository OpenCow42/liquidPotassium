import { InfomaniakError } from "../client/errors.js";
import { field } from "./domain-action-helpers.js";
import type { DomainActionDefinition } from "./domain-action-types.js";
import {
  confirmedWrite, filterConfigOperation, findNamedEntry, mailboxFilterFields, mailboxFilterRequest, mailboxMode, mailOrganizationAction,
  mailString, namedEntries, namedField, optionalMailString, preview, readFilterConfig, requireConfirmation, requireUniqueName,
  responseBoolean, unchanged,
} from "./mail-organization-helpers.js";

const createOperation = "Mail/ServicesAddAScript";
const updateOperation = "Mail/ServicesUpdateAScript";
const deleteOperation = "Mail/ServicesDeleteAScript";
const activationOperation = "put_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_filters_scripts_set_activation";
const contentField = field("content", "string", true, "Sieve source as a nonblank string without NUL characters.");

function editableScripts(config: Record<string, unknown>) {
  if (responseBoolean(config.use_scripts) !== true || responseBoolean(config.prevent_script) !== false) {
    throw new InfomaniakError("Sieve writes require a supported mailbox already in advanced filtering mode. Check listSieveScripts.");
  }
  return namedEntries(config, "scripts");
}

function readScript(exporting: boolean): DomainActionDefinition {
  return mailOrganizationAction({
    action: exporting ? "exportSieveScript" : "getSieveScript",
    mutating: false,
    operationIds: [filterConfigOperation],
    summary: exporting ? "Export one named Sieve script as a source string." : "Inspect one named Sieve script.",
    description: "Select one exact name from listSieveScripts. Returns the source without accessing local files.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const config = await readFilterConfig(mailboxFilterRequest(client, input, signal));
      const script = findNamedEntry(namedEntries(config, "scripts"), name, "Sieve script");
      if (typeof script.content !== "string") throw new InfomaniakError("The mailbox did not return this script's source.");
      const data = { name, content: script.content };
      return { result: "success", data: exporting ? data : { ...data, is_enabled: responseBoolean(script.is_enabled) } };
    },
  });
}

function createScript(importing: boolean): DomainActionDefinition {
  return mailOrganizationAction({
    action: importing ? "importSieveScript" : "createSieveScript",
    mutating: true,
    operationIds: [filterConfigOperation, createOperation],
    summary: importing ? "Import Sieve source as a new disabled script." : "Create a new disabled Sieve script.",
    description: "Supply source directly. Existing names are protected and syntax is checked by the server on submission.",
    input: [...mailboxFilterFields, namedField, contentField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const content = mailString(input, "content");
      const request = mailboxFilterRequest(client, input, signal);
      const scripts = editableScripts(await readFilterConfig(request));
      requireUniqueName(scripts, name, "Sieve script");
      const body = { name, content, is_enabled: false };
      return input.dry_run === true ? preview(body) : confirmedWrite(request, createOperation, { body });
    },
  });
}

function activateScript(enabled: boolean): DomainActionDefinition {
  return mailOrganizationAction({
    action: enabled ? "enableSieveScript" : "disableSieveScript",
    mutating: true,
    operationIds: [filterConfigOperation, activationOperation],
    summary: enabled ? "Enable one named Sieve script." : "Disable one named Sieve script.",
    description: enabled
      ? "Requires confirmation. The mailbox must already support advanced filtering."
      : "Disable execution of the selected script in an advanced mailbox.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const request = mailboxFilterRequest(client, input, signal);
      const scripts = editableScripts(await readFilterConfig(request));
      const script = findNamedEntry(scripts, name, "Sieve script");
      if (responseBoolean(script.is_enabled) === enabled && input.dry_run !== true) return unchanged;
      if (enabled) {
        requireConfirmation(input, "Enabling a Sieve script");
        if (scripts.some((other) => other !== script && responseBoolean(other.is_enabled) !== false)) {
          throw new InfomaniakError("Another script may be active. Review listSieveScripts before changing the active script.");
        }
      }
      const body = { name, is_enabled: enabled };
      return input.dry_run === true ? preview(body) : confirmedWrite(request, activationOperation, { body });
    },
  });
}

export const mailSieveActions: readonly DomainActionDefinition[] = [
  mailOrganizationAction({
    action: "listSieveScripts",
    mutating: false,
    operationIds: [filterConfigOperation],
    summary: "List named Sieve scripts and the mailbox filtering mode.",
    description: "Includes script names and activation states. Use getSieveScript to read an individual source.",
    input: mailboxFilterFields,
    run: async (client, input, signal) => {
      const config = await readFilterConfig(mailboxFilterRequest(client, input, signal));
      const scripts = namedEntries(config, "scripts").map((script) => ({ name: script.name, is_enabled: responseBoolean(script.is_enabled) }));
      return { result: "success", data: { ...mailboxMode(config), scripts } };
    },
  }),
  readScript(false),
  readScript(true),
  createScript(false),
  createScript(true),
  mailOrganizationAction({
    action: "updateSieveScript",
    mutating: true,
    operationIds: [filterConfigOperation, updateOperation],
    summary: "Replace one named Sieve script's source and optionally rename it.",
    description: "Requires confirmation. Preserves the selected script's activation state.",
    input: [...mailboxFilterFields, namedField, contentField, field("new_name", "string", false, "Replacement script name.")],
    run: async (client, input, signal) => {
      const oldName = mailString(input, "name");
      const name = optionalMailString(input, "new_name") ?? oldName;
      const content = mailString(input, "content");
      requireConfirmation(input, "Updating a Sieve script");
      const request = mailboxFilterRequest(client, input, signal);
      const scripts = editableScripts(await readFilterConfig(request));
      const existing = findNamedEntry(scripts, oldName, "Sieve script");
      requireUniqueName(scripts.filter((script) => script !== existing), name, "Sieve script");
      const enabled = responseBoolean(existing.is_enabled);
      if (enabled === undefined || Object.keys(existing).some((key) => !["name", "content", "is_enabled"].includes(key))) {
        throw new InfomaniakError("The saved script's settings could not be preserved. Inspect the script in Mail.");
      }
      const body = { name, old_name: oldName, content, is_enabled: enabled };
      if (input.dry_run === true) return preview(body);
      if (name === oldName && content === existing.content) return unchanged;
      return confirmedWrite(request, updateOperation, { body });
    },
  }),
  activateScript(true),
  activateScript(false),
  mailOrganizationAction({
    action: "deleteSieveScript",
    mutating: true,
    operationIds: [filterConfigOperation, deleteOperation],
    summary: "Delete one named Sieve script.",
    description: "Requires confirmation. Export the source first if you need a copy.",
    input: [...mailboxFilterFields, namedField],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      requireConfirmation(input, "Deleting a Sieve script");
      const request = mailboxFilterRequest(client, input, signal);
      findNamedEntry(editableScripts(await readFilterConfig(request)), name, "Sieve script");
      const query = { name };
      return input.dry_run === true ? preview(query) : confirmedWrite(request, deleteOperation, { query });
    },
  }),
];
