"use client";

import { Languages } from "lucide-react";
import { useTranslations } from "use-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/locale";
import { useLocalePreference } from "./locale-provider";

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("preferences");
  const { locale, chooseLocale } = useLocalePreference();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  async function select(next: Locale) {
    try {
      await chooseLocale(next);
      setOpen(false);
    } catch {
      setFailed(true);
    }
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    setFailed(false);
  }

  return (
    <DropdownMenu open={open} onOpenChange={changeOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "icon" : "default"}
          aria-label={`${t("language")}: ${LOCALE_NAMES[locale]}`}
        >
          <Languages aria-hidden />
          {!compact && (
            <span aria-hidden className="max-sm:hidden">
              {LOCALE_NAMES[locale]}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale}>
          {LOCALES.map((option) => (
            <DropdownMenuRadioItem
              key={option}
              value={option}
              lang={option}
              onSelect={(event) => {
                event.preventDefault();
                void select(option);
              }}
            >
              {LOCALE_NAMES[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {failed && (
          <p role="alert" className="max-w-56 px-2 py-1.5 text-xs text-muted-foreground">
            {t("languageLoadFailed")}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
