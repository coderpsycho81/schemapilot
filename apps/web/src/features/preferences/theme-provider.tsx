"use client";

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import { savePreference, THEME_COOKIE } from "./preference-cookies";
import type { Theme } from "./theme";

interface ThemeContextValue {
  theme: Theme;
  chooseTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ initialTheme, children }: { initialTheme: Theme; children: ReactNode }) {
  const [theme, setTheme] = useState(initialTheme);

  const chooseTheme = useCallback((next: Theme) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    savePreference(THEME_COOKIE, next);
  }, []);

  const context = useMemo(() => ({ theme, chooseTheme }), [theme, chooseTheme]);

  return <ThemeContext value={context}>{children}</ThemeContext>;
}

export function useThemePreference(): ThemeContextValue {
  const context = use(ThemeContext);
  if (!context) throw new Error("useThemePreference must be used within ThemeProvider");
  return context;
}
