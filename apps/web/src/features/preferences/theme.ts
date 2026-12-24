export type Theme = "dark" | "light";

const DEFAULT_THEME: Theme = "dark";

export function resolveTheme(savedPreference: string | undefined): Theme {
  return savedPreference === "light" || savedPreference === "dark" ? savedPreference : DEFAULT_THEME;
}
