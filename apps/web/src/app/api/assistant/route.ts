import type { AssistantError } from "@/features/assistant/contract";

const STATUS_TIMEOUT = 3_000;
/** Longer than the service waits for its provider, including one retry. */
const PROPOSAL_TIMEOUT = 260_000;
/** Leaves room for the longest description, even when every character is escaped. */
const MAX_REQUEST_LENGTH = 32_000;

function serviceUrl(path: string): string | null {
  const base = process.env.SCHEMAPILOT_API_URL;
  return base ? `${base.replace(/\/+$/, "")}${path}` : null;
}

function errorResponse(error: AssistantError, status: number): Response {
  return Response.json({ error }, { status });
}

/** Reports whether the assistant can be used. A service that is off or missing is not an error. */
export async function GET(): Promise<Response> {
  const url = serviceUrl("/assistant");
  try {
    if (!url) return Response.json({ available: false });
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(STATUS_TIMEOUT) });
    const status = (await response.json()) as { available?: unknown };
    return Response.json({ available: response.ok && status.available === true });
  } catch {
    return Response.json({ available: false });
  }
}

/** Passes a description to the service, so that browsers never talk to it or see its keys. */
export async function POST(request: Request): Promise<Response> {
  const url = serviceUrl("/assistant/proposals");
  if (!url) return errorResponse("unavailable", 503);
  // Other sites cannot send this content type without permission, so they cannot use up the limit.
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return errorResponse("failed", 415);
  const length = Number(request.headers.get("content-length") ?? Infinity);
  if (length > MAX_REQUEST_LENGTH) return errorResponse("failed", 413);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: await request.text(),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(PROPOSAL_TIMEOUT)]),
    });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return errorResponse("unavailable", 503);
  }
}
