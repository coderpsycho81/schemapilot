import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

let server: Server | undefined;

async function startService(status: number, body: string): Promise<string[]> {
  const requests: string[] = [];
  const started = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk) => (text += String(chunk)));
    request.on("end", () => {
      requests.push(`${request.method} ${request.url} ${text}`.trim());
      response.writeHead(status, { "content-type": "application/json" }).end(body);
    });
  });
  server = started;
  await new Promise<void>((resolve) => started.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("SCHEMAPILOT_API_URL", `http://127.0.0.1:${(started.address() as AddressInfo).port}/`);
  return requests;
}

function proposalRequest(body: string, contentType = "application/json"): Request {
  return new Request("http://localhost/api/assistant", {
    method: "POST",
    headers: { "content-type": contentType, "content-length": String(body.length) },
    body,
  });
}

afterEach(() => {
  server?.close();
  server = undefined;
  vi.unstubAllEnvs();
});

describe("assistant status", () => {
  it("is unavailable without a service, or when the service does not answer", async () => {
    vi.stubEnv("SCHEMAPILOT_API_URL", "");
    expect(await (await GET()).json()).toEqual({ available: false });
    vi.stubEnv("SCHEMAPILOT_API_URL", "http://127.0.0.1:1");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ available: false });
  });

  it("follows the service", async () => {
    await startService(200, '{"available":true}');
    expect(await (await GET()).json()).toEqual({ available: true });
  });
});

describe("proposals", () => {
  it("passes the description and the answer through", async () => {
    const requests = await startService(429, '{"error":"busy"}');
    const response = await POST(proposalRequest('{"description":"A shop"}'));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "busy" });
    expect(requests).toEqual(['POST /assistant/proposals {"description":"A shop"}']);
  });

  it("refuses other content types and oversized requests without calling the service", async () => {
    const requests = await startService(200, "{}");
    expect((await POST(proposalRequest("{}", "text/plain"))).status).toBe(415);
    expect((await POST(proposalRequest("x".repeat(40_000)))).status).toBe(413);
    expect(requests).toEqual([]);
  });

  it("reports a service that cannot be reached", async () => {
    vi.stubEnv("SCHEMAPILOT_API_URL", "http://127.0.0.1:1");
    const response = await POST(proposalRequest("{}"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  });
});
