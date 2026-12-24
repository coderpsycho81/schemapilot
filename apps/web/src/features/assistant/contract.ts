/** The limits of the assistant service, checked here first so that people see them while typing. */
export const MIN_DESCRIPTION_LENGTH = 10;
export const MAX_DESCRIPTION_LENGTH = 4000;

export const ASSISTANT_ERRORS = ["unavailable", "busy", "declined", "failed"] as const;
export type AssistantError = (typeof ASSISTANT_ERRORS)[number];
