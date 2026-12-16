# Organize incoming Mail

Enabled filters run at Infomaniak on future deliveries, even after the client exits. To file messages already in a mailbox, use the existing message move workflow. Check the [standard rule guide](https://www.infomaniak.com/en/support/faq/1729/filter-incoming-emails-with-simple-sorting-rules) for execution order and the [Sieve guide](https://www.infomaniak.com/en/support/faq/1839/filter-incoming-emails-using-the-sieve-language) for plan restrictions.

## Choose a mailbox

Supply the bearer token through `INFOMANIAK_TOKEN`. Use a user linked to the mailbox with permission to manage folders and rules. The [Mail Hosting API](https://developer.infomaniak.com/docs/api/get/1/mail_hostings/%7Bmail_hosting_id%7D/mailboxes/%7Bmailbox_name%7D/auth/filters) specifies bearer authentication. Check the user and token for HTTP 401 and the mailbox permissions and subscription for HTTP 403. Keep mailbox lists, rule details and Sieve source private.

The Mail application uses the mailbox UUID. Mail Hosting uses the numeric hosting ID and username before the @ sign. The examples below use the same mailbox for both. In Node 22 or later, set `MAIL_ADDRESS` to an exact linked address.

```js
import { createInfomaniakClient } from "liquid-potassium";

const client = createInfomaniakClient({ token: process.env.INFOMANIAK_TOKEN });
const { data } = await client.mail.application.listUserMailboxes();
const matches = data.filter(b => b.email === process.env.MAIL_ADDRESS);
if (matches.length !== 1) throw new Error("Select exactly one linked mailbox");
const [box] = matches;
const app = { mailbox_uuid: box.uuid };
const host = { service_mail: box.hosting_id, mailbox: box.mailbox };
const mail = async (action, input) =>
  (await client.workflows.run({ domain: "mail", action, input })).result;
const config = await mail("listFilters", host);
if (config.data.use_scripts !== false) throw new Error("Standard filtering is unavailable");
```

## Route new invoices

Check that the folder name is suitable for this mailbox. Executing this example creates a folder if needed and a disabled rule. The rule moves matching mail, marks it read and stops later rules.

```js
await mail("createFolder", { ...app, name: "Invoices", if_not_exists: true });
const destinations = await mail("listFilterFolders", host);
if (!destinations.data.folders.some(f => f.name === "Invoices")) {
  throw new Error("Refresh the destination list before creating the rule");
}
const payload = {
  name: "File invoices",
  has_all_of: true,
  conditions: [
    { property: "from", operator: "end", value: "@billing.example" },
    { property: "subject", operator: "contains", value: "Invoice" }
  ],
  actions: [{ type: "move", value: "Invoices" }, { type: "flag_seen" }, { type: "stop" }]
};
await mail("createFilter", { ...host, payload, dry_run: true });
await mail("createFilter", { ...host, payload });
const saved = await mail("getFilter", { ...host, name: payload.name });
```

Inspect `saved.data` before running `await mail("enableFilter", { ...host, name: payload.name })`. Set `has_all_of: false` for OR. A partial update such as `await mail("updateFilter", { ...host, name: payload.name, payload: { name: "Billing" } })` preserves omitted fields. A supplied array replaces that entire list. If the read schema contains values that cannot be preserved, the workflow rejects the edit.

## Workflow reference

Use the `mail` domain. Every mutation accepts `dry_run: true` to run preflight reads without applying the change. Responses use `result` and `data`. Check for `dry_run`, `unchanged` or `already_exists` as well as `success`. The client never switches modes or submits the combined mailbox script. Preflight reads and writes are separate requests. Avoid concurrent edits, refresh after ambiguous failures and verify the resulting order.

| Workflow | Input in addition to the selected mailbox |
| --- | --- |
| `listFolders`, `getFolder` | Use `app`. For one folder supply either `folder_id` or `folder_path`. |
| `createFolder` | `name`, optional `parent_id` or `parent_path`, optional `if_not_exists` |
| `renameFolder`, `moveFolder`, `deleteFolder` | Folder selector and `confirm: true`. Rename takes `name`. Move takes an existing parent selector. Delete requires an empty custom leaf. |
| `listFilterFolders`, `listFilters`, `listSieveScripts` | Use `host` for these and all following actions. Lists expose mode and activation without Sieve source. |
| `getFilter`, `enableFilter`, `disableFilter`, `deleteFilter` | Exact `name`. Deletion requires `confirm: true`. |
| `createFilter`, `updateFilter` | `payload` as above, plus original `name` on update. Forwarding and discard require confirmation on create, update and enable. |
| `reorderFilters` | `order` containing every current rule name exactly once and `confirm: true` |
| `getSieveScript`, `exportSieveScript` | Exact `name`. The result includes `data.content`. |
| `createSieveScript`, `importSieveScript` | Unused `name` and nonblank `content`. Both create disabled scripts. |
| `updateSieveScript` | Original `name`, replacement `content`, optional `new_name`, and `confirm: true`. Activation is preserved. |
| `enableSieveScript`, `disableSieveScript`, `deleteSieveScript` | Exact `name`. Enable and delete require confirmation. Check for another enabled script first. |

Conditions support `from`, `to`, `cc`, `reply-to`, `subject`, `body`, `size` and `x-infomaniak-type`. Use `begin`, `contains`, `end`, `is`, `matches`, their negations prefixed with `not ` or `not_`, or `over` and `under`. Use string values. The server decides which combinations are valid. See [Infomaniak's condition descriptions](https://www.infomaniak.com/en/support/faq/2360/service-mail-understand-the-filtering-conditions-for-incoming-emails).

Actions include `move` and `copy` with an exact folder name, `forward` with one address, and `discard`, `flag_seen`, `stop` without a value. Inline creation uses `{ type: "move", create_a_folder: "NewFolder" }`. A positive `template_id` selects a listed template. Use `null` to remove its link on update.

## OpenClaw

Use `infomaniak_workflow_list`, `infomaniak_workflow_describe` and `infomaniak_workflow_run`. An allowlist must include every operation returned by describe, including reads. The plugin blocks mutations by default. Even previews of mutating actions require an authorized configuration with `blockMutating: false` and top-level `confirm_mutating: true`. For sensitive writes, also supply `input.confirm: true` after the user approves the effect. Do not retry a denied workflow through raw operations. The underlying SDK transport methods and generated operations do not perform workflow preflights.

```json
{
  "domain": "mail",
  "action": "createFolder",
  "input": { "mailbox_uuid": "replace-with-uuid", "name": "Invoices", "if_not_exists": true, "dry_run": true },
  "confirm_mutating": true
}
```

## Swift CLI examples

The companion [Potassium CLI 0.4.0](https://github.com/OpenCow42/tool-releases/releases/tag/potassium-0.4.0) is installed separately. These Bash or zsh examples use `jq` and the same two environment variables as above. Pick unused paths and names in a test mailbox. Run the sections in order. Review the dry runs before confirming changes. JSON is the default and each command accepts `--format text`.

```bash
pot catalog --namespace mail
pot catalog --command mail.filter-create
selection=$(pot mail user-mailboxes | jq -ce --arg email "$MAIL_ADDRESS" '[.data[] | select(.email == $email)] | if length == 1 then .[0] else error("Select a unique mailbox") end')
app=(--mailbox-uuid "$(jq -er .uuid <<<"$selection")")
box=(--mail-hosting-id "$(jq -er .hosting_id <<<"$selection")" --mailbox "$(jq -er .mailbox <<<"$selection")")
pot mail folders "${app[@]}"
pot mail folder-create "${app[@]}" --name Projects --if-not-exists
pot mail folder-create "${app[@]}" --name Reading --if-not-exists
pot mail folder-create "${app[@]}" --parent-path Projects --name Weekly --if-not-exists
pot mail folder-get "${app[@]}" --folder-path Projects/Weekly --format text
pot mail folder-rename "${app[@]}" --folder-path Projects/Weekly --name Digest --confirm
pot mail folder-move "${app[@]}" --folder-path Projects/Digest --parent-path Reading --confirm
pot mail folder-delete "${app[@]}" --folder-path Reading/Digest --dry-run
pot mail folder-delete "${app[@]}" --folder-path Reading/Digest --confirm
```

Copy newsletters to Reading and keep the original message. The two example rules start disabled. The relative reorder leaves all other rules in their previous relative order.

```bash
pot mail filters "${box[@]}" --format text
pot mail filter-folders "${box[@]}"
pot mail filter-create "${box[@]}" --name News --condition 'from:is:digest@example.org' --copy-to Reading --dry-run
pot mail filter-create "${box[@]}" --name News --condition 'from:is:digest@example.org' --copy-to Reading
pot mail filter-create "${box[@]}" --config-json '{"name":"Reports","has_all_of":false,"conditions":[{"property":"subject","operator":"contains","value":"Weekly"},{"property":"from","operator":"is","value":"reports@example.org"}],"actions":[{"type":"move","value":"Projects"},{"type":"flag_seen"},{"type":"stop"}]}'
pot mail filter-get "${box[@]}" --name Reports
pot mail filter-update "${box[@]}" --name Reports --match all
pot mail filter-reorder "${box[@]}" --name Reports --before News --confirm
pot mail filter-enable "${box[@]}" --name News
pot mail filter-disable "${box[@]}" --name News
pot mail filter-delete "${box[@]}" --name News --confirm
pot mail filter-delete "${box[@]}" --name Reports --confirm
```

Run the following separately on an eligible mailbox already in advanced mode. Infomaniak disables standard rules when the mode changes. The CLI handles files and stdin. The SDK and plugin exchange source strings. Choose new filenames for export.

```bash
pot mail sieve-scripts "${box[@]}"
printf '%s\n' 'if header :is "Subject" "Weekly" { stop; }' | pot mail sieve-create "${box[@]}" --name Weekly --file -
pot mail sieve-get "${box[@]}" --name Weekly
pot mail sieve-export "${box[@]}" --name Weekly --output weekly-backup.sieve
pot mail sieve-import "${box[@]}" --name WeeklyCopy --file weekly-backup.sieve
printf '%s\n' 'if header :is "Subject" "Digest" { stop; }' | pot mail sieve-update "${box[@]}" --name Weekly --file - --confirm
pot mail sieve-enable "${box[@]}" --name Weekly --confirm
pot mail sieve-disable "${box[@]}" --name Weekly
pot mail sieve-delete "${box[@]}" --name WeeklyCopy --confirm
pot mail sieve-delete "${box[@]}" --name Weekly --confirm
```

## Coverage and limitations

The 1,634-operation OpenAPI catalog is unchanged. Mail Hosting v1 uses `/1/mail_hostings/{mail_hosting_id}/mailboxes/{mailbox_name}/auth` with these suffixes.

| Suffix | Operations |
| --- | --- |
| `/folders` | GET valid filter destinations. PUT changes special mappings and is unused here. |
| `/filters` | GET combined configuration, POST create, PATCH by `old_name`, DELETE by query `name` |
| `/filters/set_activation`, `/filters/reorder` | PUT activation or complete execution order |
| `/filters/scripts`, `/filters/scripts/set_activation` | POST, PATCH and DELETE named scripts, PUT activation |

Folder writes use the [Mail application routes](mail-application-api.md). Refresh after writes because IDs can change and the hierarchy can take time to update. Direct moves to the root returned HTTP 500. There is no standalone Sieve syntax validation or mode-switch endpoint in the export. An advanced mailbox must report `use_scripts=true` and `prevent_script=false`. No workflow changes these flags.

Live verification on 16 December 2026 covered folders, filter destinations, standard rule changes, ordering, activation and the mode guard. The test mailbox blocked advanced mode. Named Sieve writes, actual message delivery, forwarding, discard, templates and inline folder creation still require separate live verification. All have offline request or guard coverage where applicable.
