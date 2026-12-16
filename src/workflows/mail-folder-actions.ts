import { InfomaniakError, InfomaniakOperationError } from "../client/errors.js";
import type { MailApplicationClient, MailFolderDetails } from "../client/mail-application.js";
import { field, mailRequestOptions } from "./domain-action-helpers.js";
import type { DomainActionDefinition, DomainWorkflowRuntimeClient } from "./domain-action-types.js";
import {
  asRecord, mailOrganizationAction, mailString, nonblank, optionalMailString, pathSegment, requireConfirmation, successData,
} from "./mail-organization-helpers.js";

const listFoldersOperation = "MailApplication/ListFolders";
const mailboxField = field("mailbox_uuid", "string", true, "Mail application mailbox UUID.");
const folderFields = [
  field("folder_id", "string", false, "Exact folder ID. Supply folder_id or folder_path."),
  field("folder_path", "string", false, "Exact mailbox-relative folder path."),
];
const parentFields = [
  field("parent_id", "string", false, "Exact destination parent ID. Supply parent_id or parent_path."),
  field("parent_path", "string", false, "Exact mailbox-relative destination parent path."),
];
const leafField = field("name", "string", true, "New leaf name without a hierarchy separator.");

type FolderLocator = { key: "id" | "path"; value: string };

function locator(input: Record<string, unknown>, prefix: "folder" | "parent", required: boolean): FolderLocator | undefined {
  const id = optionalMailString(input, `${prefix}_id`);
  const path = optionalMailString(input, `${prefix}_path`);
  if ((id !== undefined && path !== undefined) || (required && id === undefined && path === undefined)) {
    throw new InfomaniakError(`Provide exactly one of ${prefix}_id and ${prefix}_path.`);
  }
  if (id !== undefined) return { key: "id", value: id };
  return path === undefined ? undefined : { key: "path", value: path };
}

function requireListing(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new InfomaniakError("The Mail application did not return a folder hierarchy.");
  return value;
}

function readFolder(value: unknown): MailFolderDetails {
  const folder = asRecord(value);
  if (!folder || !nonblank(folder.id) || !nonblank(folder.path) || !nonblank(folder.name) ||
      !nonblank(folder.separator) || (folder.role !== null && !nonblank(folder.role)) ||
      typeof folder.is_fake !== "boolean" || !Array.isArray(folder.children)) {
    throw new InfomaniakError("The Mail application returned incomplete folder information. Refresh the folder hierarchy.");
  }
  return value as MailFolderDetails;
}

function flatten(folders: unknown[]): MailFolderDetails[] {
  return folders.flatMap((value) => {
    const folder = readFolder(value);
    return [folder, ...flatten(folder.children)];
  });
}

async function folderTree(application: MailApplicationClient, mailbox: string, signal: AbortSignal | undefined) {
  const response = await application.listFolders(mailbox, mailRequestOptions(signal));
  return flatten(requireListing(successData(response, "The Mail application did not confirm the folder listing. Check mailbox access.")));
}

function folderContext(client: DomainWorkflowRuntimeClient, input: Record<string, unknown>, signal: AbortSignal | undefined) {
  const mailbox = pathSegment(input, "mailbox_uuid");
  const application = client.mail.application;
  return { mailbox, application, options: mailRequestOptions(signal), tree: () => folderTree(application, mailbox, signal) };
}

function lookup(tree: MailFolderDetails[], selector: FolderLocator): MailFolderDetails | undefined {
  const matches = tree.filter((folder) => folder[selector.key] === selector.value);
  if (matches.length > 1) throw new InfomaniakError("The folder selector matches multiple folders. Refresh the folder hierarchy.");
  return matches[0];
}

function select(tree: MailFolderDetails[], selector: FolderLocator): MailFolderDetails {
  const folder = lookup(tree, selector);
  if (!folder) throw new InfomaniakError("The folder was absent from the mailbox. Refresh listFolders and check the folder ID or path.");
  const otherKey = selector.key === "id" ? "path" : "id";
  lookup(tree, { key: otherKey, value: folder[otherKey] });
  return folder;
}

function protectedPath(path: string, separator: string): boolean {
  const normalized = path.toLowerCase();
  return normalized === "inbox" || internalPath(normalized, separator);
}

function internalPath(path: string, separator: string): boolean {
  return path.toLowerCase().split(separator)[0] === ".ik";
}

function containsProtectedFolder(folder: MailFolderDetails): boolean {
  return folder.role !== null || folder.is_fake || protectedPath(folder.path, folder.separator) ||
    folder.children.some(containsProtectedFolder);
}

function mutableFolder(tree: MailFolderDetails[], selector: FolderLocator): MailFolderDetails {
  const folder = select(tree, selector);
  if (containsProtectedFolder(folder)) {
    throw new InfomaniakError("System folders and hierarchy placeholders cannot be modified.");
  }
  return folder;
}

function destinationParent(tree: MailFolderDetails[], selector: FolderLocator): MailFolderDetails {
  const parent = select(tree, selector);
  if (parent.is_fake || internalPath(parent.path, parent.separator)) {
    throw new InfomaniakError("Choose an existing, non-internal destination parent.");
  }
  return parent;
}

function parentPath(folder: MailFolderDetails): string | undefined {
  const index = folder.path.lastIndexOf(folder.separator);
  return index < 0 ? undefined : folder.path.slice(0, index);
}

function containsDescendant(folder: MailFolderDetails, destination: MailFolderDetails): boolean {
  return folder.children.some((child) => child === destination || containsDescendant(child, destination));
}

function destinationPath(name: string, parent: string | undefined, separator: string): string {
  if (name.includes(separator) || name === "." || name === ".." || /[\r\n]/.test(name)) {
    throw new InfomaniakError("Supply a leaf folder name without a hierarchy separator or line break.");
  }
  const path = parent === undefined ? name : `${parent}${separator}${name}`;
  if (protectedPath(path, separator)) throw new InfomaniakError("The destination path is reserved by the Mail service.");
  return path;
}

function requireUnoccupied(tree: MailFolderDetails[], path: string): void {
  if (lookup(tree, { key: "path", value: path })) throw new InfomaniakError("A folder already occupies the destination path.");
}

function resultFolder(response: unknown): MailFolderDetails {
  return readFolder(successData(response, "The Mail application did not confirm the folder change. Refresh the folder hierarchy."));
}

export const mailFolderActions: readonly DomainActionDefinition[] = [
  mailOrganizationAction({
    action: "getFolder",
    mutating: false,
    operationIds: [listFoldersOperation],
    summary: "Inspect one mailbox folder and its hierarchy.",
    description: "Find a folder by its current ID or exact full path. Includes its parent and immediate children.",
    input: [mailboxField, ...folderFields],
    run: async (client, input, signal) => {
      const selector = locator(input, "folder", true)!;
      const tree = await folderContext(client, input, signal).tree();
      const folder = select(tree, selector);
      const path = parentPath(folder);
      const parent = path === undefined ? null : lookup(tree, { key: "path", value: path }) ?? null;
      const children = tree.filter((entry) => parentPath(entry) === folder.path);
      return { result: "success", data: { folder, parent, children } };
    },
  }),
  mailOrganizationAction({
    action: "createFolder",
    mutating: true,
    operationIds: [listFoldersOperation, "MailApplication/CreateFolder"],
    summary: "Create a root folder or a child under an existing parent.",
    description: "Check for collisions using the mailbox hierarchy. Use if_not_exists to reuse an exact existing folder.",
    input: [mailboxField, leafField, ...parentFields, field("if_not_exists", "boolean", false, "Reuse an existing real folder at the exact destination.")],
    run: async (client, input, signal) => {
      const name = mailString(input, "name");
      const selector = locator(input, "parent", false);
      const reuse = input.if_not_exists;
      if (reuse !== undefined && typeof reuse !== "boolean") throw new InfomaniakError("if_not_exists must be a boolean.");
      const context = folderContext(client, input, signal);
      const tree = await context.tree();
      const parent = selector && destinationParent(tree, selector);
      const target = destinationPath(name, parent?.path, parent?.separator ?? tree[0]?.separator ?? "/");
      const existing = lookup(tree, { key: "path", value: target });
      if (existing) {
        if (reuse === true && !existing.is_fake) return { result: "already_exists", data: existing };
        throw new InfomaniakError("A folder already occupies the destination path.");
      }
      if (input.dry_run === true) return { result: "dry_run", data: { target_path: target } };
      try {
        const payload = parent ? { name, path: parent.path } : { name };
        const response = await context.application.createFolder(context.mailbox, payload, context.options);
        return { result: "success", data: resultFolder(response) };
      } catch (error) {
        if (reuse !== true || !(error instanceof InfomaniakOperationError) || error.status !== 409) throw error;
        const refreshed = lookup(await context.tree(), { key: "path", value: target });
        if (!refreshed || refreshed.is_fake) throw error;
        return { result: "already_exists", data: refreshed };
      }
    },
  }),
  mailOrganizationAction({
    action: "renameFolder",
    mutating: true,
    operationIds: [listFoldersOperation, "MailApplication/RenameFolder"],
    summary: "Rename a custom folder within its current parent.",
    description: "Requires confirmation. Use the returned folder ID for subsequent calls because the ID can change.",
    input: [mailboxField, ...folderFields, leafField],
    run: async (client, input, signal) => {
      const selector = locator(input, "folder", true)!;
      const name = mailString(input, "name");
      const context = folderContext(client, input, signal);
      const tree = await context.tree();
      const folder = mutableFolder(tree, selector);
      const target = destinationPath(name, parentPath(folder), folder.separator);
      if (target === folder.path) return { result: "unchanged", data: folder };
      requireUnoccupied(tree, target);
      requireConfirmation(input, "Renaming a folder");
      if (input.dry_run === true) return { result: "dry_run", data: { folder, target_path: target } };
      const response = await context.application.renameFolder(context.mailbox, folder.id, { name }, context.options);
      return { result: "success", data: resultFolder(response) };
    },
  }),
  mailOrganizationAction({
    action: "moveFolder",
    mutating: true,
    operationIds: [listFoldersOperation, "MailApplication/MoveFolder"],
    summary: "Move a custom folder under another existing folder.",
    description: "Requires confirmation and a destination parent. Use the returned folder ID for subsequent calls.",
    input: [mailboxField, ...folderFields, ...parentFields],
    run: async (client, input, signal) => {
      const source = locator(input, "folder", true)!;
      const destination = locator(input, "parent", true)!;
      const context = folderContext(client, input, signal);
      const tree = await context.tree();
      const folder = mutableFolder(tree, source);
      const parent = destinationParent(tree, destination);
      if (parent === folder || parent.path.startsWith(folder.path + folder.separator) || containsDescendant(folder, parent)) {
        throw new InfomaniakError("A folder cannot be moved into itself or one of its descendants.");
      }
      const target = destinationPath(folder.name, parent.path, parent.separator);
      if (target === folder.path) return { result: "unchanged", data: folder };
      requireUnoccupied(tree, target);
      requireConfirmation(input, "Moving a folder");
      if (input.dry_run === true) return { result: "dry_run", data: { folder, target_path: target } };
      const response = await context.application.moveFolder(context.mailbox, folder.id, { to: parent.id }, context.options);
      return { result: "success", data: resultFolder(response) };
    },
  }),
  mailOrganizationAction({
    action: "deleteFolder",
    mutating: true,
    operationIds: [listFoldersOperation, "MailApplication/DeleteFolder"],
    summary: "Delete a verified empty custom leaf folder.",
    description: "Requires confirmation. The mailbox must report no messages or child folders.",
    input: [mailboxField, ...folderFields],
    run: async (client, input, signal) => {
      const selector = locator(input, "folder", true)!;
      requireConfirmation(input, "Deleting a folder");
      const context = folderContext(client, input, signal);
      const tree = await context.tree();
      const folder = mutableFolder(tree, selector);
      if (folder.children.length > 0 || folder.has_sub_folders === true ||
          tree.some((entry) => entry.path.startsWith(folder.path + folder.separator))) {
        throw new InfomaniakError("Move or delete its child folders before deleting their parent.");
      }
      const counts = [folder.total_count, folder.thread_count, folder.unread_count];
      if (!counts.every((count) => Number.isSafeInteger(count) && count >= 0)) {
        throw new InfomaniakError("The mailbox could not verify the folder is empty. Refresh the folder listing.");
      }
      if (counts.some((count) => count > 0)) throw new InfomaniakError("Move or delete its messages before deleting this folder.");
      if (input.dry_run === true) return { result: "dry_run", data: folder };
      const response = await context.application.deleteFolder(context.mailbox, folder.id, context.options);
      const failure = "The Mail application did not confirm the folder was deleted. Refresh the folder listing.";
      if (successData(response, failure) !== true) throw new InfomaniakError(failure);
      return response;
    },
  }),
];
