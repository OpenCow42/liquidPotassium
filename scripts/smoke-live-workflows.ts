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
function envelope(value: unknown): unknown {
  const result = record(value);
  if (result.result !== "success" || !("data" in result)) throw new SmokeCheckError("Expected success envelope.");
  return result.data;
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
async function run(domain: string, action: string, input: Record<string, unknown> = {}): Promise<unknown> {
  return envelope((await client.workflows.run({ domain, action, input })).result);
}
async function accountId(): Promise<number | undefined> {
  const accounts = array(await run("account", "listAccounts"));
  return accounts.length ? identifier(record(accounts[0]).id) : undefined;
}
async function check(group: Group): Promise<void> {
  if (group === "mail") {
    const mailboxes = array(envelope(await client.mail.application.listUserMailboxes()));
    if (!mailboxes.length) throw new SmokeCheckError("No authorized mailbox fixture available.");
    const mailbox = record(mailboxes[0]);
    const target = { service_mail: identifier(mailbox.hosting_id), mailbox: text(mailbox.mailbox ?? (typeof mailbox.email === "string" ? mailbox.email.split("@")[0] : undefined)) };
    const end = Math.floor(Date.now() / 1000);
    const logInput = { ...target, direction: "received", start_at: end - 86400, end_at: end, per_page: 1 };
    array(await run("mail", "listDeliveryLogs", logInput));
    array(await run("mail", "listEmailSnippets", { ...target, per_page: 1 }));
    const tool = createInfomaniakOpenClawTools({
      config: {
        token,
        blockMutating: true,
        allowedDomains: ["mail"],
        allowedOperations: ["Mail/ServicesCheckIfYouHaveAccessToTheLogs", "Mail/ServicesGetLogs"],
      },
      fetch: guardedFetch,
    }).find((candidate) => candidate.name === "infomaniak_workflow_run");
    if (!tool) throw new SmokeCheckError("OpenClaw workflow tool is missing.");
    const execution = await tool.execute("live-mail-check", { domain: "mail", action: "listDeliveryLogs", input: logInput });
    array(envelope(record(execution.details).result));
    console.log("mail: OpenClaw workflow passed");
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
      array(await run("kdrive", "listActivities", { drive_id, limit: 10 }));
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
