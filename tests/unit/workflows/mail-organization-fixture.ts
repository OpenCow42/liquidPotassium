import { vi } from "vitest";
import { createInfomaniakClient } from "../../../src/index.js";

export function success(data: unknown): Response {
  return Response.json({ result: "success", data });
}

export function mailFixture(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const client = createInfomaniakClient({ token: "mail-fixture", fetch });
  const signal = new AbortController().signal;
  return {
    client, fetch, signal,
    run(action: string, input: Record<string, unknown>) {
      return client.workflows.run({ domain: "mail", action, input, signal });
    },
    requests() {
      return fetch.mock.calls.map(([url, init]) => ({
        url,
        method: init?.method,
        body: typeof init?.body === "string" ? JSON.parse(init.body) as unknown : undefined,
      }));
    },
  };
}

export const hosting = { service_mail: 12, mailbox: "demo" };
export const hostingBase = "https://api.infomaniak.com/1/mail_hostings/12/mailboxes/demo/auth";
