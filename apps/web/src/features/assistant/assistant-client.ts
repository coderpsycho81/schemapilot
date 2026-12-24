import { parseProposal, type SchemaProposal } from "@schemapilot/schema-core";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/locale";
import { ASSISTANT_ERRORS, type AssistantError } from "./contract";

const ENDPOINT = "/api/assistant";

export type ProposalResult = { proposal: SchemaProposal } | { error: AssistantError };

async function fetchAvailability(): Promise<boolean> {
  try {
    const response = await fetch(ENDPOINT);
    const status = (await response.json()) as { available?: unknown };
    return status.available === true;
  } catch {
    return false;
  }
}

/** False until the server confirms that an assistant is set up, which is optional. */
export function useAssistantAvailable(): boolean {
  const [isAvailable, setIsAvailable] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    void fetchAvailability().then((available) => isCurrent && setIsAvailable(available));
    return () => {
      isCurrent = false;
    };
  }, []);

  return isAvailable;
}

function readError(body: unknown): AssistantError {
  const code = (body as { error?: unknown } | null)?.error;
  return ASSISTANT_ERRORS.find((known) => known === code) ?? "failed";
}

/** Requests a proposal. Everything received is validated, because models and services can be wrong. */
export async function requestProposal(
  description: string,
  language: Locale,
  signal: AbortSignal,
): Promise<ProposalResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description, language }),
      signal,
    });
    const body: unknown = await response.json();
    if (!response.ok) return { error: readError(body) };
    const proposal = parseProposal(body);
    return proposal ? { proposal } : { error: "failed" };
  } catch {
    return { error: "failed" };
  }
}
