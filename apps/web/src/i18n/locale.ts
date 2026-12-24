export const LOCALES = ["en", "tr"] as const;

export type Locale = (typeof LOCALES)[number];

const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  tr: "Türkçe",
};

function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

/** Only the most preferred language counts, so `["de", "tr"]` resolves to English. */
export function detectLocale(preferredLanguages: readonly string[]): Locale {
  const language = preferredLanguages[0]?.split("-")[0]?.toLowerCase();
  return isLocale(language) ? language : DEFAULT_LOCALE;
}

export function parseAcceptLanguage(header: string): string[] {
  return header
    .split(",")
    .map((entry) => {
      const [tag = "", ...parameters] = entry.split(";").map((part) => part.trim());
      const quality = parameters.find((parameter) => parameter.startsWith("q="));
      return { tag, quality: quality ? Number(quality.slice(2)) : 1 };
    })
    .filter(({ tag, quality }) => tag !== "" && quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ tag }) => tag);
}

export interface LocaleResolution {
  locale: Locale;
  /** True when the request carried no signal and the browser should be asked instead. */
  needsBrowserDetection: boolean;
}

export function resolveRequestLocale(
  savedPreference: string | undefined,
  acceptLanguage: string | null,
): LocaleResolution {
  if (isLocale(savedPreference)) {
    return { locale: savedPreference, needsBrowserDetection: false };
  }
  const languages = parseAcceptLanguage(acceptLanguage ?? "");
  return { locale: detectLocale(languages), needsBrowserDetection: languages.length === 0 };
}
