// Explicitly invoked, read-only smoke checks. Never include API responses in output.
import { createInfomaniakClient, InfomaniakOperationError } from "../src/index.js";
import { createInfomaniakOpenClawTools } from "../src/openclaw/infomaniak-tools.js";

class SmokeCheckError extends Error {}

const groups = ["mail", "faq", "cloud", "account", "kdrive"] as const;
type Group = typeof groups[number];
const requested = process.argv[2];
if (process.argv.length > 3 || (requested !== undefined && !groups.includes(requested as Group))) {
  console.error("Usage: npm run smoke:live -- [mail|faq|cloud|account|kdrive]");
  process.exit(1);
}
const token = process.env.INFOMANIAK_TOKEN;
if (!token) {
  console.error("INFOMANIAK_TOKEN is required.");
  process.exit(1);
}
const officialOrigins = new Set(["https://api.infomaniak.com", "https://mail.infomaniak.com"]);
const guardedFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (!officialOrigins.has(url.origin) || request.method !== "GET" || request.body !== null) {
    throw new SmokeCheckError("Live checks require a bodyless GET to an Infomaniak API host.");
  }
  return fetch(request, { redirect: "error", signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]) });
};
const client = createInfomaniakClient({ token, fetch: guardedFetch });
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SmokeCheckError("Expected object.");
  return value as Record<string, unknown>;
}
function success(value: unknown): Record<string, unknown> {
  const result = record(value);
  if (result.result !== "success" || !("data" in result)) throw new SmokeCheckError("Expected success envelope.");
  return result;
}
function envelope(value: unknown): unknown {
  return success(value).data;
}
function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new SmokeCheckError("Expected array.");
  return value;
}
function identifier(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new SmokeCheckError("Expected positive numeric identifier.");
  return value;
}
function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new SmokeCheckError("Expected nonempty string.");
  return value;
}
function catalogStrings(value: unknown): string[] {
  const items = array(value).map(text);
  if (!items.length) throw new SmokeCheckError("Expected a populated cloud catalog.");
  return items;
}
function deliveryStatus(value: unknown): void {
  const detail = record(value);
  if (typeof detail.succeed !== "boolean") throw new SmokeCheckError("Expected a message delivery status.");
  text(record(detail.status).code);
}
async function run(domain: string, action: string, input: Record<string, unknown> = {}): Promise<unknown> {
  return envelope(await runWorkflow(domain, action, input));
}
async function runWorkflow(domain: string, action: string, input: Record<string, unknown>): Promise<unknown> {
  return (await client.workflows.run({ domain, action, input })).result;
}
async function runTool(domain: string, action: string, input: Record<string, unknown>, allowedOperations: string[]): Promise<unknown> {
  const tool = createInfomaniakOpenClawTools({
    config: { token, blockMutating: true, allowedDomains: [domain], allowedOperations },
    fetch: guardedFetch,
  }).find((candidate) => candidate.name === "infomaniak_workflow_run");
  if (!tool) throw new SmokeCheckError("OpenClaw workflow tool is missing.");
  const execution = await tool.execute("live-workflow-check", { domain, action, input });
  return record(execution.details).result;
}
function navigatorPage(value: unknown) {
  const page = success(value);
  const cursor = page.cursor;
  const hasCursor = typeof cursor === "string" && cursor.length > 0;
  if (typeof page.has_more !== "boolean" || (!hasCursor && (cursor !== null || page.has_more)) || !Number.isSafeInteger(page.response_at)) {
    throw new SmokeCheckError("Expected kDrive cursor metadata.");
  }
  return { entries: array(page.data).map(record), nextCursor: page.has_more && hasCursor ? cursor : undefined };
}
function hasFileActivity(value: unknown, fileId: number): boolean {
  return navigatorPage(value).entries.some((activity) => {
    if (activity.file_id !== fileId) return false;
    identifier(activity.id);
    text(activity.action);
    if (!Number.isSafeInteger(activity.created_at)) throw new SmokeCheckError("Expected file activity timestamp.");
    return true;
  });
}
async function checkFileActivities(driveId: number, activities: unknown[]): Promise<void> {
  const fileIds = new Set(activities.map((activity) => record(activity).file_id));
  for (const fileId of fileIds) {
    if (typeof fileId !== "number" || !Number.isSafeInteger(fileId) || fileId <= 0) continue;
    const input = { drive_id: driveId, file_id: fileId, limit: 5 };
    let response: unknown;
    try {
      response = await runWorkflow("kdrive", "listFileActivities", input);
    } catch (error) {
      if (error instanceof InfomaniakOperationError && error.status === 404) continue;
      throw error;
    }
    if (!hasFileActivity(response, fileId)) continue;
    const toolResponse = await runTool("kdrive", "listFileActivities", input, ["kDriveGetFileActivitiesV3"]);
    if (!hasFileActivity(toolResponse, fileId)) throw new SmokeCheckError("OpenClaw did not return matching file activity.");
    console.log("kdrive: matching file activity passed through SDK and OpenClaw");
    return;
  }
  throw new SmokeCheckError("No matching file activity fixture available.");
}
async function checkDirectoryPagination(driveId: number): Promise<Record<string, unknown>[]> {
  const root = navigatorPage(await runWorkflow("kdrive", "listDirectory", { drive_id: driveId, limit: 5 }));
  const directories = [1, ...root.entries.filter((entry) => entry.type === "dir").map((entry) => identifier(entry.id))];
  const visibleFiles = root.entries.filter((entry) => entry.type === "file");
  for (const directory of directories) {
    const input = { drive_id: driveId, file_id: directory, limit: 5 };
    const first = directory === 1 ? root : navigatorPage(await runWorkflow("kdrive", "listDirectory", input));
    if (directory !== 1) visibleFiles.push(...first.entries.filter((entry) => entry.type === "file"));
    if (!first.nextCursor) continue;

    const cursorInput = { ...input, cursor: first.nextCursor };
    const sdkPage = navigatorPage(await runWorkflow("kdrive", "listDirectory", cursorInput));
    const toolPage = navigatorPage(await runTool("kdrive", "listDirectory", cursorInput, ["kDriveGetFilesInDirectoryV3"]));
    const firstIds = new Set(first.entries.map((entry) => identifier(entry.id)));
    for (const continued of [sdkPage, toolPage]) {
      if (!continued.entries.length || continued.entries.some((entry) => firstIds.has(identifier(entry.id)))) {
        throw new SmokeCheckError("Expected a distinct nonempty kDrive continuation page.");
      }
    }
    visibleFiles.push(...sdkPage.entries.filter((entry) => entry.type === "file"));
    console.log("kdrive: directory continuation passed through SDK and OpenClaw");
    return visibleFiles;
  }
  throw new SmokeCheckError("No kDrive directory fixture with a continuation page available.");
}
async function checkFileSearch(driveId: number, listedFiles: Record<string, unknown>[], activities: unknown[]): Promise<void> {
  const candidates = listedFiles.slice(0, 3);
  if (!candidates.length) {
    const fileIds = new Set(activities.map((activity) => record(activity).file_id));
    for (const fileId of fileIds) {
      if (typeof fileId !== "number" || !Number.isSafeInteger(fileId) || fileId <= 0) continue;
      try {
        const file = record(await run("kdrive", "getFile", { drive_id: driveId, file_id: fileId }));
        if (file.type === "file") candidates.push(file);
        if (candidates.length === 3) break;
      } catch (error) {
        if (!(error instanceof InfomaniakOperationError) || error.status !== 404) throw error;
      }
    }
  }
  for (const candidate of candidates) {
    const fileId = identifier(candidate.id);
    const name = text(candidate.name);
    const words = (name.match(/[\p{L}\p{N}]{3,}/gu) ?? []).sort((left, right) => right.length - left.length);
    for (const query of new Set([name, ...words.slice(0, 2)])) {
      const input = { drive_id: driveId, query, limit: 25 };
      const page = navigatorPage(await runWorkflow("kdrive", "searchFiles", input));
      if (!page.entries.some((entry) => entry.id === fileId)) continue;
      const toolPage = navigatorPage(await runTool("kdrive", "searchFiles", input, ["kDriveSearchFiledirectoryV3"]));
      if (!toolPage.entries.some((entry) => entry.id === fileId)) throw new SmokeCheckError("OpenClaw did not return the matching indexed file.");
      console.log("kdrive: matching indexed search passed through SDK and OpenClaw");
      return;
    }
  }
  throw new SmokeCheckError("No matching indexed kDrive file fixture available.");
}
async function accountId(): Promise<number | undefined> {
  const accounts = array(await run("account", "listAccounts"));
  return accounts.length ? identifier(record(accounts[0]).id) : undefined;
}
async function checkCloudServiceCatalogs(): Promise<void> {
  const regions = catalogStrings(await run("publicCloud", "listKubernetesRegions"));
  const region = regions.find((item) => item === "dc3-a" || item === "dc4-a");
  if (!region) throw new SmokeCheckError("No supported Kubernetes region fixture available.");
  const availabilityZones = "listKubernetesAvailabilityZones";
  catalogStrings(await run("publicCloud", availabilityZones, { region }));
  catalogStrings(await run("publicCloud", "listKubernetesVersions"));
  catalogStrings(await run("publicCloud", "listDatabaseRegions"));
  const engines = array(await run("publicCloud", "listDatabaseEngines"));
  if (!engines.length) throw new SmokeCheckError("Expected a populated database engine catalog.");
  for (const entry of engines) {
    const engine = record(entry);
    text(engine.name);
    catalogStrings(engine.versions);
  }
  const toolResponse = await runTool("publicCloud", availabilityZones, { region }, ["Public/CloudListAvailabilityZones"]);
  catalogStrings(envelope(toolResponse));
  console.log("cloud: Kubernetes and database catalogs passed; availability zones also passed through OpenClaw");
}
async function check(group: Group): Promise<void> {
  if (group === "mail") {
    const mailboxes = array(envelope(await client.mail.application.listUserMailboxes()));
    if (!mailboxes.length) throw new SmokeCheckError("No authorized mailbox fixture available.");
    const mailbox = record(mailboxes[0]);
    const target = { service_mail: identifier(mailbox.hosting_id), mailbox: text(mailbox.mailbox ?? (typeof mailbox.email === "string" ? mailbox.email.split("@")[0] : undefined)) };
    const config = record(await run("mail", "listFilters", target));
    const sieve = record(envelope(await runTool("mail", "listSieveScripts", target, ["Mail/ServicesListFilters"])));
    array(config.filters);
    array(sieve.scripts);
    if (typeof config.use_scripts !== "boolean" || typeof config.prevent_script !== "boolean" ||
        config.use_scripts !== sieve.use_scripts || config.prevent_script !== sieve.prevent_script) {
      throw new SmokeCheckError("SDK and OpenClaw disagree on the current filtering mode.");
    }
    array(record(await run("mail", "listFilterFolders", target)).folders);
    const mailbox_uuid = text(mailbox.uuid);
    const first = record(array(await run("mail", "listFolders", { mailbox_uuid }))[0]);
    const folder = record(envelope(await runTool("mail", "getFolder", { mailbox_uuid, folder_id: text(first.id) }, ["MailApplication/ListFolders"])));
    if (record(folder.folder).path !== text(first.path)) throw new SmokeCheckError("Folder inspection did not match the listing.");
    console.log("mail: folder hierarchy, filter destinations and filtering mode passed through SDK and OpenClaw");
    const end = Math.floor(Date.now() / 1000);
    const logInput = { ...target, direction: "received", start_at: end - 86400, end_at: end, per_page: 3 };
    const logs = array(await run("mail", "listDeliveryLogs", logInput)).map(record);
    array(await run("mail", "listEmailSnippets", { ...target, per_page: 1 }));
    const toolResponse = await runTool("mail", "listDeliveryLogs", logInput, ["Mail/ServicesCheckIfYouHaveAccessToTheLogs", "Mail/ServicesGetLogs"]);
    array(envelope(toolResponse));
    const entry = logs.find(({ id, date }) => typeof id === "string" && id.trim() && typeof date === "number" && Number.isSafeInteger(date) && date > 0);
    if (!entry) throw new SmokeCheckError("No recent received delivery log fixture available.");
    const statusInput = { ...target, direction: logInput.direction, message_id: text(entry.id), date: identifier(entry.date) };
    deliveryStatus(await run("mail", "getDeliveryLogStatus", statusInput));
    const toolStatus = await runTool("mail", "getDeliveryLogStatus", statusInput, ["Mail/ServicesCheckIfYouHaveAccessToTheLogs", "Mail/ServicesGetLogStatus"]);
    deliveryStatus(envelope(toolStatus));
    console.log("mail: delivery-log listing and matching detail passed through SDK and OpenClaw");
  } else if (group === "faq") {
    const faqs = array(await run("core", "searchFaqs", { q: "kDrive", lang: "en", per_page: 1 }));
    if (!faqs.length) throw new SmokeCheckError("No FAQ fixture available.");
    const id = identifier(record(faqs[0]).id);
    if (record(await run("core", "getFaq", { faq_id: id, lang: "en" })).id !== id) throw new SmokeCheckError("FAQ identifier mismatch.");
    array(await run("core", "listPopularFaqs", { lang: "en" }));
    const services = array(await run("core", "listFaqServices", { lang: "en" }));
    if (!services.length) throw new SmokeCheckError("No FAQ service fixture available.");
    record(await run("core", "listFaqsByService", { service_slug: text(record(services[0]).slug), per_page: 1 }));
  } else if (group === "cloud") {
    array(await run("publicCloud", "listS3Regions"));
    array(await run("publicCloud", "getS3Prices", { currency: "CHF" }));
    await checkCloudServiceCatalogs();
    const packs = array(await run("publicCloud", "listMediaConverterPacks"));
    if (!packs.length) throw new SmokeCheckError("No Media Converter pack fixture available.");
    const packId = text(record(packs[0]).id);
    const pack = record(await run("publicCloud", "getMediaConverterPack", { pack_id: packId }));
    if (pack.id !== packId) throw new SmokeCheckError("Media Converter pack identifier mismatch.");
    const id = await accountId();
    if (id === undefined) throw new SmokeCheckError("No authorized account fixture for the inventory checks.");
    for (const action of ["listAccountProjects", "listAccountObjectStorages"]) {
      array(await run("publicCloud", action, { account_id: id, page: 1, per_page: 1 }));
    }
    array(await run("publicCloud", "listAccountMediaConverters", { account_id: id }));
  } else {
    const id = await accountId();
    if (id === undefined) throw new SmokeCheckError("No authorized account fixture available.");
    if (group === "account") array(await run("account", "listTeamUserRoles", { account_id: id }));
    else {
      const drives = array(await run("kdrive", "listAccessibleDrives", { account_id: id }));
      if (!drives.length) throw new SmokeCheckError("No authorized drive fixture available.");
      const drive_id = identifier(record(drives[0]).id);
      array(await run("kdrive", "listCategories", { drive_id }));
      const activities = array(await run("kdrive", "listActivities", { drive_id, limit: 20 }));
      await checkFileActivities(drive_id, activities);
      const listedFiles = await checkDirectoryPagination(drive_id);
      await checkFileSearch(drive_id, listedFiles, activities);
    }
  }
  console.log(`${group}: passed`);
}
for (const group of requested ? [requested as Group] : groups) {
  try {
    await check(group);
  } catch (error) {
    const detail = error instanceof SmokeCheckError
      ? error.message
      : error instanceof InfomaniakOperationError ? `HTTP ${error.status}` : "Request failed.";
    console.error(`${group}: failed (${detail})`);
    process.exitCode = 1;
  }
}
