"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { useThemePreference } from "./theme-provider";

export function ThemeToggle() {
  const t = useTranslations("preferences");
  const { theme, chooseTheme } = useThemePreference();
  const isDark = theme === "dark";

  return (
    <IconButton
      label={isDark ? t("switchToLight") : t("switchToDark")}
      onClick={() => chooseTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </IconButton>
  );
}
