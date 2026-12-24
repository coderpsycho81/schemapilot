"use client";

import { IntlProvider } from "use-intl";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { detectLocale, type Locale } from "@/i18n/locale";
import { loadMessages, type Messages } from "@/i18n/messages";
import { LOCALE_COOKIE, savePreference } from "./preference-cookies";

/** Keeps server and browser output equal. Dates shown to people pass their own time zone instead. */
const DEFAULT_TIME_ZONE = "UTC";

interface LocaleContextValue {
  locale: Locale;
  /** Switches the interface and remembers the choice. Rejects if the catalog cannot be loaded. */
  chooseLocale: (locale: Locale) => Promise<void>;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

interface LocaleProviderProps {
  initialLocale: Locale;
  initialMessages: Messages;
  needsBrowserDetection: boolean;
  children: ReactNode;
}

export function LocaleProvider({
  initialLocale,
  initialMessages,
  needsBrowserDetection,
  children,
}: LocaleProviderProps) {
  const [active, setActive] = useState({ locale: initialLocale, messages: initialMessages });
  const latestRequest = useRef<Locale>(initialLocale);

  const applyLocale = useCallback(async (locale: Locale) => {
    latestRequest.current = locale;
    const messages = await loadMessages(locale);
    if (latestRequest.current === locale) {
      setActive({ locale, messages });
    }
  }, []);

  const chooseLocale = useCallback(
    async (locale: Locale) => {
      await applyLocale(locale);
      savePreference(LOCALE_COOKIE, locale);
    },
    [applyLocale],
  );

  useEffect(() => {
    if (!needsBrowserDetection) return;
    const detected = detectLocale(navigator.languages);
    if (detected !== initialLocale) {
      applyLocale(detected).catch((error: unknown) => console.error("Language detection failed", error));
    }
  }, [applyLocale, initialLocale, needsBrowserDetection]);

  useEffect(() => {
    document.documentElement.lang = active.locale;
  }, [active.locale]);

  const context = useMemo(() => ({ locale: active.locale, chooseLocale }), [active.locale, chooseLocale]);

  return (
    <LocaleContext value={context}>
      <IntlProvider timeZone={DEFAULT_TIME_ZONE} locale={active.locale} messages={active.messages}>
        {children}
      </IntlProvider>
    </LocaleContext>
  );
}

export function useLocalePreference(): LocaleContextValue {
  const context = use(LocaleContext);
  if (!context) throw new Error("useLocalePreference must be used within LocaleProvider");
  return context;
}
