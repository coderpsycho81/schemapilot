export const LOCALE_COOKIE = "sp_locale";
export const THEME_COOKIE = "sp_theme";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export function savePreference(name: string, value: string): void {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR_IN_SECONDS}; samesite=lax`;
}
