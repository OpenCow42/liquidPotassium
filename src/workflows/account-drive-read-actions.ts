import { InfomaniakError } from "../client/errors.js";
import { field, operationAction, optionalQuery, requiredString, withSignal } from "./domain-action-helpers.js";
import type { DomainActionDefinition, OperationActionOptions } from "./domain-action-types.js";

function positive(input: Record<string, unknown>, key: string): number {
  const value = input[key];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new InfomaniakError(`${key} must be a positive safe integer.`);
  return value;
}

function pagination(input: Record<string, unknown>): { cursor: string | undefined; limit: number | undefined } {
  const cursor = input.cursor === undefined ? undefined : requiredString(input, "cursor");
  const limit = input.limit === undefined ? undefined : positive(input, "limit");
  if (limit !== undefined && (limit < 5 || limit > 1000)) throw new InfomaniakError("limit must be from 5 to 1000.");
  return { cursor, limit };
}

function checked(options: Required<OperationActionOptions>): DomainActionDefinition {
  return operationAction({
    ...options,
    buildRequest: (input, signal) => {
      for (const key of Object.keys(input)) {
        if (!options.input.some((item) => item.name === key)) throw new InfomaniakError(`Unknown input: ${key}.`);
      }
      return options.buildRequest(input, signal);
    },
  });
}

const drive = field("drive_id", "number", true, "Drive identifier.");
export const accountDriveReadActions: readonly DomainActionDefinition[] = [
  checked({
    domain: "account",
    action: "listTeamUserRoles",
    operationId: "Core/ResourcesListTeamUserRoles",
    summary: "List account team user roles.",
    description: "Read team user roles for an account.",
    input: [field("account_id", "number", true, "Account identifier.")],
    buildRequest: (input, signal) => withSignal({ path: { account: positive(input, "account_id") } }, signal),
  }),
  checked({
    domain: "kdrive",
    action: "searchFiles",
    operationId: "kDriveSearchFiledirectoryV3",
    summary: "Search drive files and directories.",
    description: "Search one page of files and directories in a drive.",
    input: [
      drive,
      field("query", "string", true, "Search pattern; at least 3 characters are recommended for relevant results."),
      field("cursor", "string", false, "Pagination cursor."),
      field("limit", "number", false, "Page size from 5 to 1000."),
    ],
    buildRequest: (input, signal) => {
      const driveId = positive(input, "drive_id");
      const query = requiredString(input, "query");
      const { cursor, limit } = pagination(input);
      return withSignal({ path: { drive_id: driveId }, query: optionalQuery({ query, cursor, limit }) }, signal);
    },
  }),
  checked({
    domain: "kdrive",
    action: "listCategories",
    operationId: "kDriveGetAllCategoriesV2",
    summary: "List drive categories.",
    description: "Read categories for a drive.",
    input: [drive],
    buildRequest: (input, signal) => withSignal({ path: { drive_id: positive(input, "drive_id") } }, signal),
  }),
  checked({
    domain: "kdrive",
    action: "listFileActivities",
    operationId: "kDriveGetFileActivitiesV3",
    summary: "List file activities.",
    description: "Read one page of activities for a file or directory.",
    input: [
      drive,
      field("file_id", "number", true, "File or directory identifier."),
      field("cursor", "string", false, "Pagination cursor."),
      field("limit", "number", false, "Page size from 5 to 1000."),
    ],
    buildRequest: (input, signal) => {
      const driveId = positive(input, "drive_id");
      const fileId = positive(input, "file_id");
      const { cursor, limit } = pagination(input);
      return withSignal({ path: { drive_id: driveId, file_id: fileId }, query: optionalQuery({ cursor, limit }) }, signal);
    },
  }),
  checked({
    domain: "kdrive",
    action: "listActivities",
    operationId: "kDriveGetDriveActivitiesOfAllTheUsersV3",
    summary: "List drive activities.",
    description: "Read one page of drive activities.",
    input: [
      drive,
      field("lang", "string", false, "Language: de, en, es, fr, it, nl, or pt; defaults to en."),
      field("cursor", "string", false, "Pagination cursor."),
      field("limit", "number", false, "Page size from 5 to 1000."),
    ],
    buildRequest: (input, signal) => {
      const driveId = positive(input, "drive_id");
      const lang = input.lang === undefined ? "en" : requiredString(input, "lang");
      if (!["de", "en", "es", "fr", "it", "nl", "pt"].includes(lang)) throw new InfomaniakError("Unsupported lang.");
      const { cursor, limit } = pagination(input);
      return withSignal({ path: { drive_id: driveId }, query: optionalQuery({ lang, cursor, limit }) }, signal);
    },
  }),
];
