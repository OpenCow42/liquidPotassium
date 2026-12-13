import { describe, expect, it, vi } from "vitest";
import { createInfomaniakClient, describeDomainAction } from "../../../src/index.js";

const input = { service_mail: 12, mailbox: "demo", direction: "sent", start_at: 100, end_at: 200 };
const base = "https://api.infomaniak.com/1/mail_hostings/12/mailboxes/demo";

describe("Mail read workflows", () => {
  it("checks access before reading one page and forwards the signal", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({ data: true })).mockResolvedValueOnce(Response.json({ data: [], page: 2 }));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    const signal = new AbortController().signal;
    const result = await client.workflows.run({ domain: "mail", action: "listDeliveryLogs", input: { ...input, page: 2, per_page: 5, date: "desc", domain: "example.test" }, signal });
    expect(result.result).toEqual({ data: [], page: 2 });
    expect(fetch).toHaveBeenNthCalledWith(1, `${base}/logs/has_access`, expect.objectContaining({ method: "GET", signal }));
    expect(fetch).toHaveBeenNthCalledWith(2, `${base}/logs/sent?start_at=100&end_at=200&page=2&per_page=5&date=desc&domain=example.test`, expect.objectContaining({ method: "GET", signal }));
    expect(result.action.operationIds).toEqual(["Mail/ServicesCheckIfYouHaveAccessToTheLogs", "Mail/ServicesGetLogs"]);
    expect(result.action.mutating).toBe(false);
  });

  it.each([false, null, "true", {}, []])("fails closed when access response data is %j", async (data) => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ data }));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    await expect(client.workflows.run({ domain: "mail", action: "listDeliveryLogs", input })).rejects.toThrow("access was not confirmed");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { direction: "unknown" }, { start_at: -1 }, { start_at: 201 }, { end_at: 1.5 },
    { page: 0 }, { per_page: "5" }, { date: "other" }, { domain: "" }, { service_mail: 0 }, { mailbox: "" }, { unexpected: true },
  ])("rejects invalid input %j before any request", async (change) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const client = createInfomaniakClient({ token: "fixture", fetch });
    await expect(client.workflows.run({ domain: "mail", action: "listDeliveryLogs", input: { ...input, ...change } })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("checks access and retrieves an opaque delivery log entry with its date", async () => {
    const envelope = { result: "success", data: { succeed: true, status: { code: "250" } } };
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(Response.json({ data: true })).mockResolvedValueOnce(Response.json(envelope));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    const signal = new AbortController().signal;
    const result = await client.workflows.run({ domain: "mail", action: "getDeliveryLogStatus", input: { service_mail: 12, mailbox: " demo ", direction: "received", message_id: "id/with?+", date: 1700000000 }, signal });
    expect(result.result).toEqual(envelope);
    expect(fetch).toHaveBeenNthCalledWith(1, `${base}/logs/has_access`, expect.objectContaining({ method: "GET", signal }));
    expect(fetch).toHaveBeenNthCalledWith(2, `${base}/logs/received/id%2Fwith%3F%2B?date=1700000000`, expect.objectContaining({ method: "GET", signal }));
    expect(result.action.operationIds).toEqual(["Mail/ServicesCheckIfYouHaveAccessToTheLogs", "Mail/ServicesGetLogStatus"]);
    expect(result.action.mutating).toBe(false);
  });

  it("does not retrieve status when log access is denied", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ data: false }));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    await expect(client.workflows.run({ domain: "mail", action: "getDeliveryLogStatus", input: { service_mail: 12, mailbox: "demo", direction: "sent", message_id: "id", date: 1 } })).rejects.toThrow("access was not confirmed");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    { service_mail: 0 }, { service_mail: Number.MAX_SAFE_INTEGER + 1 }, { mailbox: " " }, { direction: "other" },
    { message_id: " " }, { message_id: 1 }, { date: 0 }, { date: 1.5 }, { date: Number.MAX_SAFE_INTEGER + 1 }, { date: undefined }, { extra: true },
  ])("rejects invalid status input %j before any request", async (change) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const client = createInfomaniakClient({ token: "fixture", fetch });
    await expect(client.workflows.run({ domain: "mail", action: "getDeliveryLogStatus", input: { service_mail: 12, mailbox: "demo", direction: "sent", message_id: "id", date: 1, ...change } })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("propagates an abort during the access check", async () => {
    const controller = new AbortController();
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (_url, init) => {
      expect(init?.signal).toBe(controller.signal);
      controller.abort();
      throw new DOMException("Aborted", "AbortError");
    });
    const client = createInfomaniakClient({ token: "fixture", fetch });
    await expect(client.workflows.run({ domain: "mail", action: "getDeliveryLogStatus", input: { service_mail: 12, mailbox: "demo", direction: "sent", message_id: "id", date: 1 }, signal: controller.signal })).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("reads snippets with optional pagination and propagates abort", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ data: [] }));
    const client = createInfomaniakClient({ token: "fixture", fetch });
    const signal = new AbortController().signal;
    const result = await client.workflows.run({ domain: "mail", action: "listEmailSnippets", input: { service_mail: 12, mailbox: "demo", page: 1, per_page: 5 }, signal });
    expect(result.result).toEqual({ data: [] });
    expect(fetch).toHaveBeenCalledWith(`${base}/email-snippets?page=1&per_page=5`, expect.objectContaining({ method: "GET", signal }));
    expect(describeDomainAction("mail", "listEmailSnippets")).toMatchObject({ mutating: false, operationIds: ["Mail/ServicesListAllEmailSnippets"] });
    await expect(client.workflows.run({ domain: "mail", action: "listEmailSnippets", input: { service_mail: 12, mailbox: "demo", page: -1 } })).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
