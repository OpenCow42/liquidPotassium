import { describe, expect, it } from "vitest";
import { hosting, hostingBase, mailFixture, success } from "./mail-organization-fixture.js";

const filtersUrl = `${hostingBase}/filters`;
const foldersUrl = `${hostingBase}/folders`;
const getConfig = { method: "GET", url: filtersUrl };
const getFolders = { method: "GET", url: foldersUrl };
const standard = { use_scripts: false, prevent_script: true };
const conditions = [
  { property: "from", operator: "not_end", value: "@example.test" },
  { property: "subject", operator: "not contains", value: "skip" },
];
const actions = [{ type: "move", value: "Archive/Invoices" }, { type: "flag_seen" }, { type: "stop" }];
const payload = { name: "New rule", has_all_of: false, conditions, actions };
const filter = {
  ...payload,
  name: "Invoices",
  is_enabled: false,
  template_id: null,
  actions: [{ type: "move", value: ["Archive/Invoices"] }, { type: "flag_seen", value: "" }, { type: "stop", value: [] }],
};
const other = { ...filter, name: "Other", is_enabled: true };
const configured = { ...standard, filters: [filter, other], scripts: [{ name: "Private", content: "stop;" }], script: "generated", templates: [] };
const destinations = { folders: [{ name: "Inbox" }, { name: "Archive/Invoices" }], archives_folder: "Archive" };

describe("standard mailbox filters", () => {
  it("uses the ordered configuration and exact destination discovery without exposing script source", async () => {
    const { run, requests } = mailFixture(success(configured), success(configured), success(destinations));
    expect((await run("listFilters", hosting)).result).toEqual({ result: "success", data: { ...standard, filters: [filter, other], templates: [] } });
    expect((await run("getFilter", { ...hosting, name: filter.name })).result).toEqual({ result: "success", data: filter });
    expect((await run("listFilterFolders", hosting)).result).toEqual({ result: "success", data: destinations });
    expect(requests()).toEqual([getConfig, getConfig, getFolders]);
  });

  it("creates, partially updates, enables, disables, reorders and deletes without rewriting another rule", async () => {
    const copy = { type: "copy", value: "Archive/Invoices" };
    const newFilter = { ...payload, is_enabled: false };
    const renamed = { ...filter, name: "Paid & Filed" };
    const { run, requests, fetch, signal } = mailFixture(
      success(configured), success(destinations), success(true),
      success(configured), success(destinations), success(true),
      success({ ...configured, filters: [renamed, other] }), success(destinations), success(true),
      success({ ...configured, filters: [{ ...renamed, is_enabled: true }, other] }), success(true),
      success({ ...configured, filters: [renamed, other] }), success(true),
      success({ ...configured, filters: [other, renamed] }), success(true),
    );
    expect((await run("createFilter", { ...hosting, payload: { ...payload, actions: [copy, ...actions] } })).result).toEqual({ result: "success", data: true });
    const mutation = await run("updateFilter", { ...hosting, name: filter.name, payload: { name: renamed.name } });
    expect(mutation.action.operationIds).toEqual(["Mail/ServicesListFilters", "get_1_mail_hostings_mail_hosting_id_mailboxes_mailbox_name_auth_folders", "Mail/ServicesUpdateAFilter"]);
    await run("enableFilter", { ...hosting, name: renamed.name });
    await run("disableFilter", { ...hosting, name: renamed.name });
    await run("reorderFilters", { ...hosting, order: [other.name, renamed.name], confirm: true });
    await run("deleteFilter", { ...hosting, name: renamed.name, confirm: true });
    expect(requests()).toEqual([
      getConfig, getFolders, { method: "POST", url: filtersUrl, body: { ...newFilter, actions: [copy, ...actions] } },
      getConfig, getFolders, { method: "PATCH", url: filtersUrl, body: { ...newFilter, name: renamed.name, old_name: filter.name, template_id: null } },
      getConfig, getFolders, { method: "PUT", url: `${filtersUrl}/set_activation`, body: { name: renamed.name, is_enabled: true } },
      getConfig, { method: "PUT", url: `${filtersUrl}/set_activation`, body: { name: renamed.name, is_enabled: false } },
      getConfig, { method: "PUT", url: `${filtersUrl}/reorder`, body: { order: [other.name, renamed.name] } },
      getConfig, { method: "DELETE", url: `${filtersUrl}?name=Paid+%26+Filed` },
    ]);
    for (const [, init] of fetch.mock.calls) {
      expect(init?.signal).toBe(signal);
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer mail-fixture");
    }
  });

  it("previews all mutations and treats already applied activation and ordering as unchanged", async () => {
    const { run, requests } = mailFixture(...Array.from({ length: 10 }, (_, index) => success(index === 2 || index === 4 ? destinations : configured)));
    await expect(run("createFilter", { ...hosting, payload: { ...payload, actions: [{ type: "stop" }] }, dry_run: true })).resolves.toMatchObject({
      result: { result: "dry_run", data: { is_enabled: false, has_all_of: false } },
    });
    await expect(run("updateFilter", { ...hosting, name: filter.name, payload: { template_id: null }, dry_run: true })).resolves.toMatchObject({
      result: { result: "dry_run", data: { template_id: null } },
    });
    await expect(run("enableFilter", { ...hosting, name: filter.name, dry_run: true })).resolves.toMatchObject({ result: { result: "dry_run" } });
    await expect(run("disableFilter", { ...hosting, name: filter.name, dry_run: true })).resolves.toMatchObject({ result: { result: "dry_run" } });
    await expect(run("disableFilter", { ...hosting, name: filter.name })).resolves.toMatchObject({ result: { result: "unchanged" } });
    await expect(run("reorderFilters", { ...hosting, order: [filter.name, other.name], dry_run: true })).resolves.toMatchObject({
      result: { result: "dry_run", data: { previous_order: [filter.name, other.name] } },
    });
    await expect(run("reorderFilters", { ...hosting, order: [filter.name, other.name], confirm: true })).resolves.toMatchObject({ result: { result: "unchanged" } });
    await expect(run("deleteFilter", { ...hosting, name: filter.name, dry_run: true })).resolves.toMatchObject({ result: { result: "dry_run" } });
    expect(requests().map((request) => request.method)).toEqual(Array(10).fill("GET"));
  });

  it("uses documented operators, supports inline folder creation, and preserves condition values", async () => {
    const { run, requests } = mailFixture(success(configured), success(destinations), success(true));
    const native = [
      { property: "cc", operator: '"begin"', value: " Sales" },
      { property: "to", operator: "is", value: "reader@example.test" },
      { property: "reply-to", operator: "matches", value: "*@example.test" },
      { property: "size", operator: "over", value: "10K" },
      { property: "body", operator: "under", value: "1M" },
      { property: "x-infomaniak-type", operator: "not matches", value: "news" },
    ];
    const ruleActions = [{ type: "move", create_a_folder: "Archive/New" }, { type: "forward", value: "copy@example.test" }, { type: "discard" }];
    await run("createFilter", { ...hosting, confirm: true, payload: { name: payload.name, conditions: native, actions: ruleActions } });
    expect(requests().at(-1)?.body).toEqual({
      name: payload.name, is_enabled: false, has_all_of: true,
      conditions: native.map((condition) => ({ ...condition, operator: condition.operator.replaceAll('"', "") })),
      actions: ruleActions,
    });
  });

  it("uses templates explicitly and normalizes known string flags in saved state", async () => {
    const template = { id: 8, has_all_conditions: "0", conditions, actions: [{ type: "stop", value: null }] };
    const { run, requests } = mailFixture(
      success({ ...configured, use_scripts: "FALSE", templates: [null, template] }), success(true),
      success({ ...configured, use_scripts: "0", filters: [{ ...filter, is_enabled: "1", has_all_of: "false" }] }), success(destinations), success(true),
    );
    await run("createFilter", { ...hosting, payload: { name: "From template", template_id: 8 } });
    await run("updateFilter", { ...hosting, name: filter.name, payload: { template_id: null } });
    expect(requests()[1]?.body).toEqual({ name: "From template", template_id: 8, is_enabled: false, has_all_of: false, conditions, actions: [{ type: "stop" }] });
    expect(requests().at(-1)?.body).toMatchObject({ is_enabled: true, has_all_of: false, template_id: null });
  });

  it("preserves an existing inline destination when the API returns an empty action value", async () => {
    const inlineRule = { ...filter, actions: [{ type: "move", create_a_folder: "New", value: "" }] };
    const { run, requests } = mailFixture(success({ ...configured, filters: [inlineRule] }), success(destinations), success(true));
    await run("updateFilter", { ...hosting, name: filter.name, payload: { has_all_of: true } });
    expect(requests().at(-1)?.body).toMatchObject({ actions: [{ type: "move", create_a_folder: "New" }] });
  });

  it.each([
    { order: [filter.name], names: [filter, other] },
    { order: [filter.name, filter.name], names: [filter, other] },
    { order: [filter.name, other.name], names: [filter, filter] },
    { order: [filter.name, "Someone else"], names: [filter, other] },
  ])("rejects an incomplete, duplicate, or unrelated order %j", async ({ order, names }) => {
    const { run, requests } = mailFixture(success({ ...configured, filters: names }));
    await expect(run("reorderFilters", { ...hosting, confirm: true, order })).rejects.toThrow("exactly once");
    expect(requests()).toEqual([getConfig]);
  });

  it.each([
    ["createFilter", { payload }, { ...configured, use_scripts: true }, "standard filtering mode"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, use_scripts: "unknown" }, "standard filtering mode"],
    ["getFilter", { name: "invoices" }, configured, "exact, unambiguous"],
    ["getFilter", { name: filter.name }, { ...configured, filters: [filter, filter] }, "exact, unambiguous"],
    ["getFilter", { name: filter.name }, { ...configured, filters: [filter, { ...filter, name: "invoices" }] }, "exact, unambiguous"],
    ["createFilter", { payload: { ...payload, name: "iNVOICES" } }, configured, "already exists"],
    ["updateFilter", { name: filter.name, payload: { name: other.name } }, configured, "already exists"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, future: true }] }, "unrecognized settings"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, template_id: 0 }] }, "template cannot be preserved"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, template_id: "8" }] }, "template cannot be preserved"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, is_enabled: null }] }, "missing filter activation"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, has_all_of: null }] }, "missing filter activation"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, actions: [{ type: "move", value: ["first", "second"] }] }] }, "multivalue"],
    ["createFilter", { payload: { ...payload, template_id: 99 } }, configured, "template is unavailable"],
    ["createFilter", { payload: { actions } }, configured, "payload.name"],
    ["createFilter", { payload: { ...payload, actions: [{ type: "discard" }] } }, configured, "confirm=true"],
    ["updateFilter", { name: filter.name, payload: {} }, { ...configured, filters: [{ ...filter, actions: [{ type: "forward", value: "x@example.test" }] }] }, "confirm=true"],
    ["enableFilter", { name: filter.name }, { ...configured, filters: [{ ...filter, actions: [{ type: "forward", value: "x@example.test" }] }] }, "confirm=true"],
    ["enableFilter", { name: filter.name }, { ...configured, filters: [{ ...filter, template_id: 7 }], templates: [{ id: 7, actions: [{ type: "discard" }] }] }, "confirm=true"],
    ["listFilters", {}, { ...configured, filters: undefined }, "include its filters"],
    ["listFilters", {}, { ...configured, filters: [null] }, "no usable name"],
    ["listFilters", {}, { ...configured, filters: [{ name: "" }] }, "no usable name"],
    ["listFilters", {}, null, "configuration is missing"],
  ] as const)("fails safely for %s with invalid saved mailbox state or conflicting input", async (action, input, data, error) => {
    const { run, requests } = mailFixture(success(data));
    await expect(run(action, { ...hosting, ...input })).rejects.toThrow(error);
    expect(requests()).toEqual([getConfig]);
  });

  it.each([
    { actions: [{ type: "copy", value: "Invoices" }], error: "exact full name" },
    { actions: [{ type: "move", create_a_folder: "Archive/Invoices" }], error: "already exists" },
    { actions: [{ type: "move", create_a_folder: "New" }, { type: "move", create_a_folder: "New" }], error: "created twice" },
  ])("does not submit invalid destinations ($error)", async ({ actions, error }) => {
    const { run, requests } = mailFixture(success(configured), success(destinations));
    await expect(run("createFilter", { ...hosting, payload: { ...payload, actions } })).rejects.toThrow(error);
    expect(requests()).toEqual([getConfig, getFolders]);
  });

  it.each([
    null,
    { ...payload, extra: true },
    { ...payload, name: " " },
    { ...payload, is_enabled: 1 },
    { ...payload, has_all_of: null },
    { ...payload, template_id: "99" },
    { ...payload, template_id: 1.5 },
    { ...payload, template_id: 0 },
    { ...payload, actions: "stop" },
    { ...payload, actions: [] },
    { ...payload, actions: [null] },
    { ...payload, actions: [{ type: "unknown" }] },
    { ...payload, actions: [{ type: "flag_seen", value: "" }] },
    { ...payload, actions: [{ type: "stop", create_a_folder: "New" }] },
    { ...payload, actions: [{ type: "copy", create_a_folder: "New" }] },
    { ...payload, actions: [{ type: "move", create_a_folder: "New", value: "Old" }] },
    { ...payload, actions: [{ type: "move", create_a_folder: "" }] },
    { ...payload, actions: [{ type: "move", value: "" }] },
    { ...payload, actions: [{ type: "forward", create_a_folder: "New", value: "x@example.test" }] },
    { ...payload, actions: [{ type: "forward" }] },
    { ...payload, actions: [{ type: "forward", value: "someone" }] },
    { ...payload, conditions: false },
    { ...payload, conditions: [] },
    { ...payload, conditions: [null] },
    { ...payload, conditions: [{ property: "unknown", operator: "is", value: "x" }] },
    { ...payload, conditions: [{ property: "from", operator: "unknown", value: "x" }] },
    { ...payload, conditions: [{ property: "from", operator: "is", value: " " }] },
  ])("rejects malformed or unsupported filter payload %j before transport", async (invalid) => {
    const { run, fetch } = mailFixture();
    await expect(run("createFilter", { ...hosting, payload: invalid })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    { service_mail: "12" }, { service_mail: 0 }, { service_mail: Number.MAX_SAFE_INTEGER + 1 },
    { mailbox: "demo@example.test" }, { mailbox: "de mo" }, { mailbox: " . " }, { mailbox: ".." }, { mailbox: "demo\0" },
  ])("validates the linked mailbox identifier %j before transport", async (fields) => {
    const { run, fetch } = mailFixture();
    await expect(run("listFilters", { ...hosting, ...fields })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects unconfirmed deletion and invalid or unconfirmed order before transport", async () => {
    const { run, fetch } = mailFixture();
    await expect(run("deleteFilter", { ...hosting, name: filter.name })).rejects.toThrow("confirm=true");
    await expect(run("reorderFilters", { ...hosting, order: filter.name })).rejects.toThrow("array");
    await expect(run("reorderFilters", { ...hosting, order: [5] })).rejects.toThrow("array");
    await expect(run("reorderFilters", { ...hosting, order: [filter.name] })).rejects.toThrow("confirm=true");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("checks success envelopes even for successful HTTP responses", async () => {
    const { run, requests } = mailFixture(
      Response.json({ result: "error", data: configured }),
      success(null),
      Response.json({ result: "error", data: destinations }),
      success(configured), success(false),
    );
    await expect(run("listFilters", hosting)).rejects.toThrow("Check mailbox access");
    await expect(run("listFilterFolders", hosting)).rejects.toThrow("destinations are missing");
    await expect(run("listFilterFolders", hosting)).rejects.toThrow("Check mailbox access");
    await expect(run("disableFilter", { ...hosting, name: other.name })).rejects.toThrow("did not apply the change");
    expect(requests()).toHaveLength(5);
  });
});
