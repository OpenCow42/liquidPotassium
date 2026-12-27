# liquid-potassium

Domain-oriented TypeScript SDK and OpenClaw integration for the Infomaniak API.

`liquid-potassium` turns the Infomaniak OpenAPI specification into a generated, searchable, tested Node SDK. It also ships compact OpenClaw tools so agents can search, describe, discover resource IDs, and call Infomaniak operations without registering one tool per endpoint.

This is an unofficial community project and is not affiliated with Infomaniak.

## Highlights

- TypeScript-first SDK for Node.js 22+ and ESM.
- Generated coverage for all 1,634 operations in the committed Infomaniak OpenAPI spec.
- Domain clients for `kdrive`, `mail`, `kchat`, `newsletter`, `publicCloud`, `video`, `vod`, `radio`, `domains`, `account`, `profile`, `ai`, `kmeet`, `swissBackup`, `urlShortener`, `etickets`, and shared `core` operations.
- Searchable operation catalog with docs-enriched metadata from a committed Infomaniak Developer Portal snapshot.
- Resource discovery helpers for common opaque IDs such as kDrive drive IDs.
- Reviewed Mail application helpers for mailbox consumption routes that are not present in the public OpenAPI spec.
- Reviewed kChat WebSocket helpers for hosted Infomaniak Echo/Pusher events and plain Mattermost WebSocket events.
- Curated domain workflow actions for migration-friendly tasks such as mailbox reads, kDrive browsing/uploads, kChat posts, and resource discovery.
- Native OpenClaw plugin with six compact tools.
- No real network calls in tests; runtime HTTP goes through injected `fetch`.
- 100% unit coverage threshold for handwritten runtime, generation, catalog, discovery, and OpenClaw adapter code.

## Install

```bash
npm install liquid-potassium
```

For local development, use Node.js 24.16 or later in the 24.x line, or Node.js 26.1 or later. OpenClaw requires that runtime for development. CI separately installs the packed SDK on Node.js 22 and checks the SDK and tool exports without a host.

```bash
git clone https://github.com/OpenCow42/liquidPotassium.git
cd liquidPotassium
npm ci
npm run ci
```

## Quick Start

```ts
import { createInfomaniakClient, searchOperations } from "liquid-potassium";

const client = createInfomaniakClient({
  token: process.env.INFOMANIAK_TOKEN,
  fetch,
});

const matches = searchOperations({
  domain: "kdrive",
  query: "accessible drives",
  limit: 5,
});

const drives = await client.kdrive.operations.kdriveaccessiblesdrivesv2({
  query: { account_id: 123456 },
});
```

Every SDK request supports an injected `fetch`, bearer token providers, custom headers, custom base URLs, and `AbortSignal`.

## Client Surfaces

Generated domain operations:

```ts
await client.kdrive.operations.kdrivegetfilesindirectoryv3({
  path: { drive_id: 3024749, file_id: 1 },
  query: { limit: 100, with: "path,capabilities" },
});
```

Raw typed request helpers:

```ts
await client.raw.GET("/1/kmeet/rooms/{room_id}/settings", {
  path: { room_id: "room-123" },
});
```

Operation catalog:

```ts
import {
  describeOperation,
  isMutatingOperation,
  listDomains,
  listOperations,
  searchOperations,
} from "liquid-potassium";

const domains = listDomains();
const reads = listOperations({ domain: "kdrive", method: "GET", mutating: false });
const operation = describeOperation("kDriveAccessiblesDrivesV2");
const mutating = isMutatingOperation(operation.operationId);
```

## Resource Discovery

Resource discovery helps callers find required IDs before calling operations.

```ts
import { createInfomaniakClient, describeOperationRequirements } from "liquid-potassium";

const client = createInfomaniakClient({ token: process.env.INFOMANIAK_TOKEN, fetch });

const requirements = describeOperationRequirements("kDriveGetFilesInDirectoryV3");
const drives = await client.discovery.discover({ kind: "kdriveDrive", parents: { account_id: 123456 } });
```

Discovery uses reviewed read-only operations. If an ID cannot be discovered through the public API, the SDK returns a structured `no_public_discovery` suggestion instead of guessing.

## Domain Workflow Actions

For OpenClaw and `potassium-openclaw` migration work, prefer the curated workflow layer when a task maps to a common product action. It gives adapters a stable domain/action surface without hiding the generated operation catalog.

```ts
const client = createInfomaniakClient({ token: process.env.INFOMANIAK_TOKEN, fetch });

const mailActions = client.workflows.listActions({ domain: "mail" });
const upload = client.workflows.describeAction("kdrive", "uploadFile");

const directory = await client.workflows.run({
  domain: "kdrive",
  action: "listDirectory",
  input: { drive_id: 3024749, file_id: 1, limit: 100, with: "path,capabilities" },
});
```

File integrity and mailbox alias workflows use the current public routes. Use `kdrive/getFileHash` with `drive_id` and `file_id` to read the v3 hash and nullable multipart chunk size. Use `mail/listMailboxAliases`, `mail/createMailboxAlias`, and `mail/deleteMailboxAlias` with `service_mail` and `mailbox`. Listing accepts `page`, `per_page`, and `search`. Create and delete also require `alias`.

Use `mail/listDeliveryLogs` with `service_mail`, the mailbox username, `direction` (`sent` or `received`), and the `start_at` and `end_at` Unix timestamps in seconds. It checks access before fetching one page. `mail/listEmailSnippets` reads a page of saved snippets for the same mailbox.

Use `mail/getDeliveryLogStatus` to investigate a listed entry. Pass the same `service_mail`, `mailbox`, and `direction`, plus the entry's `id` as `message_id` and its Unix-second `date`. In an OpenClaw operation allowlist, include both `Mail/ServicesCheckIfYouHaveAccessToTheLogs` and `Mail/ServicesGetLogStatus`.

Use `kdrive/listFileActivities` with `drive_id` and `file_id` to investigate activity on a known file or directory. The action returns one page. Set `limit` from 5 to 1000, and pass the returned `cursor` when `has_more` is true. In OpenClaw, use `infomaniak_workflow_run` with the same action and inputs. If you restrict operations, allow `kDriveGetFileActivitiesV3`.

Use `kdrive/searchFiles` with `drive_id` and `query` to find indexed files and directories. Use `cursor` with either `searchFiles` or `listDirectory` to fetch the next page while keeping the other inputs the same. OpenClaw operation allowlists use `kDriveSearchFiledirectoryV3` for search and `kDriveGetFilesInDirectoryV3` for directory listing.

For Public Cloud planning, use `publicCloud/listKubernetesRegions` and `publicCloud/listKubernetesVersions`. Pass a supported region from the region list to `publicCloud/listKubernetesAvailabilityZones` as `region`. Use `publicCloud/listDatabaseRegions` and `publicCloud/listDatabaseEngines` to find available Database Service locations and engine versions. The same actions are available through `infomaniak_workflow_run`.

Other read workflows include `core/searchFaqs`, `core/getFaq`, FAQ discovery by service slug, account-wide Public Cloud and S3 inventory, S3 region and pricing catalogs, Media Converter packs and account inventory, `account/listTeamUserRoles`, and kDrive category and activity lists. Use `client.workflows.listActions()` to discover them and `client.workflows.describeAction()` to see their inputs.

Workflow actions are intentionally small and typed. Each action exposes required inputs, operation IDs, and mutating metadata. Actions may call generated OpenAPI operations, the reviewed `mail.application` surface, or SDK discovery helpers, but they still use the same injected `fetch` and no-network test rules as the rest of the SDK.

## Mail folders and persistent filters

The [Mail organization guide](docs/mail-organization.md) covers all 23 new SDK workflows and companion Swift CLI commands, including nested folders, standard rules, ordered actions and Sieve import and export. Enabled rules run on Infomaniak's servers after the client exits.

```ts
const preview = await client.workflows.run({
  domain: "mail",
  action: "createFolder",
  input: { mailbox_uuid: "mailbox-uuid", name: "Invoices", if_not_exists: true, dry_run: true },
});
```

Use `listFilters` and `listSieveScripts` with `service_mail` and `mailbox` to check the current mode. New rules and scripts default to disabled. The workflows preserve the mode, check destinations and require confirmation for deletion. OpenClaw exposes them through `infomaniak_workflow_run` with mutations blocked by default.

## Mail Application API

The generated `mail` domain covers public Mail Hosting/admin routes under `/1/mail_hostings/**` and `/2/mail_hostings/**`.

Mailbox consumption uses Infomaniak's Mail application API at `https://mail.infomaniak.com/api`, which is not present in the committed public OpenAPI spec. Those reviewed routes are exposed separately:

```ts
const mailboxes = await client.mail.application.listUserMailboxes();
const folders = await client.mail.application.listFolders("mailbox-uuid");
const threads = await client.mail.application.listThreads("mailbox-uuid", "inbox", {
  filter: "unseen",
});
const message = await client.mail.application.getMessage(
  "/api/mail/mailbox-uuid/folder/inbox/message/42",
  { preferredFormat: "text" },
);
```

`mailApplicationBaseUrl` defaults to `https://mail.infomaniak.com`. Route provenance and maintenance rules are documented in [`docs/mail-application-api.md`](docs/mail-application-api.md).

## kChat WebSocket API

Hosted Infomaniak kChat exposes live events through an Echo/Pusher-compatible socket at `websocket.kchat.infomaniak.com`, with private subscription auth through the kChat team host. The reviewed SDK surface lives under `client.kchat.websocket` and keeps all network dependencies injectable:

```ts
const client = createInfomaniakClient({
  token: process.env.INFOMANIAK_TOKEN,
  fetch,
});

const abort = new AbortController();
await client.kchat.websocket.runConnection({
  teamName: "my-team",
  channelIds: ["channel-id-to-accept"],
  signal: abort.signal,
  onPost(event) {
    console.log(event.text, event.channelId, event.userName);
  },
});
```

By default the client resolves `private-team.<team_id>` and `presence-teamUser.<user_id>` from `teamName`, authenticates them through `/broadcasting/auth`, and emits normalized `posted` events. For a plain Mattermost server, set `protocol: "mattermost"` and provide `apiBaseUrl` or a full `url`.

After the Echo handshake, the SDK sends `pusher:ping` after 10 seconds without an incoming frame, or sooner if the server advertises a shorter activity timeout. Any incoming frame resets the timer. If the socket remains silent for 5 seconds after a ping, the SDK closes it and rejects `runConnection`. The caller controls reconnection. These timings follow the [kChat web client](https://github.com/Infomaniak/webapp-kChat/blob/1684e5fc61af51eb80d27328eab49617fd8eeb22/webapp/platform/client/src/websocket.ts#L219-L230) and apply only to Echo.

## OpenClaw Plugin

OpenClaw is an optional peer dependency. Install a compatible OpenClaw host (`^2026.6.6`) to use the native plugin; the SDK and `liquid-potassium/openclaw/tools` can be used without it.

The native plugin entry is exported at:

```ts
import plugin from "liquid-potassium/openclaw/plugin";
```

The plugin registers six compact tools:

- `infomaniak_domains`
- `infomaniak_search`
- `infomaniak_describe`
- `infomaniak_discover`
- `infomaniak_mail_application`
- `infomaniak_call`

Plugin config supports:

- `token`
- `baseUrl`
- `mailApplicationBaseUrl`
- `allowedDomains`
- `allowedOperations`
- `deniedOperations`
- `blockMutating`

The OpenClaw skill lives in [`openclaw/skills/infomaniak/SKILL.md`](openclaw/skills/infomaniak/SKILL.md). Agents should search, describe, discover, and only then call. Mutating operations require explicit user intent and plugin permission.

## Generation

The committed root spec is the immutable input:

- Raw source: `infomaniak_api_1781289971.json`
- Tooling copy: `spec/infomaniak.raw.json`
- Normalized output: `spec/infomaniak.normalized.json`
- Normalization report: `spec/normalization-report.json`
- Docs snapshot: `spec/infomaniak.docs-snapshot.json`
- Docs enrichment report: `spec/docs-enrichment-report.json`
- Generated SDK and tests: `src/generated`, `tests/generated`

Useful commands:

```bash
npm run normalize
npm run generate
npm run check:generated
npm run check:docs
```

`check:generated` re-runs normalization and generation, then fails if generated outputs drift from the committed state. `check:docs` validates the committed docs snapshot without fetching the web.

## Testing

Unit tests and CI run offline. Runtime HTTP goes through injected or mocked `fetch`.

```bash
npm run check:no-network
npm run check:docs
npm run typecheck
npm test
npm run test:coverage
npm run build
```

The full release gate is:

```bash
npm run ci
```

To run read-only integration checks from a source checkout, set an authorized `INFOMANIAK_TOKEN` and invoke the live smoke runner explicitly.

```bash
npm run smoke:live
npm run smoke:live -- mail
```

The optional group is `mail`, `faq`, `cloud`, `account`, or `kdrive`. The runner discovers fixtures visible to the token and checks response shapes without printing identifiers or payloads. The Mail group uses a recent received delivery-log entry to verify detail through the SDK and OpenClaw. The Cloud group checks availability zones for a listed Kubernetes region through both surfaces. The kDrive group checks matching file activity, a distinct directory continuation page, and a matching indexed file through both surfaces.

## Security

- Do not commit Infomaniak API tokens, cookies, mailbox content, customer data, or account-specific secrets.
- Prefer token providers or environment variables for credentials.
- The SDK does not log authorization headers or request bodies by default.
- Tests must use fixtures and mocked `fetch`, never live Infomaniak services.

## Project Status

The SDK is pre-1.0. Pin a version and review release notes before upgrading.

## Contributing

Before opening a change:

1. Read [`AGENTS.md`](AGENTS.md), [`MANIFESTO.md`](MANIFESTO.md), and [`MASTERPLAN.md`](MASTERPLAN.md).
2. Keep generated artifacts deterministic.
3. Add focused tests for handwritten behavior.
4. Run `npm run ci`.
5. Use Conventional Commits.

## License

Licensed under the [Apache License 2.0](LICENSE).
