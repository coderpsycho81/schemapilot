import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LocaleProvider } from "@/features/preferences/locale-provider";
import { LOCALE_COOKIE, THEME_COOKIE } from "@/features/preferences/preference-cookies";
import { resolveTheme } from "@/features/preferences/theme";
import { ThemeProvider } from "@/features/preferences/theme-provider";
import { resolveRequestLocale } from "@/i18n/locale";
import { loadMessages } from "@/i18n/messages";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
});

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const { locale, needsBrowserDetection } = resolveRequestLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get("accept-language"),
  );
  const theme = resolveTheme(cookieStore.get(THEME_COOKIE)?.value);

  return (
    <html lang={locale} data-theme={theme} className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="font-sans antialiased">
        <LocaleProvider
          initialLocale={locale}
          initialMessages={await loadMessages(locale)}
          needsBrowserDetection={needsBrowserDetection}
        >
          <ThemeProvider initialTheme={theme}>
            <TooltipProvider delayDuration={400}>{children}</TooltipProvider>
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
