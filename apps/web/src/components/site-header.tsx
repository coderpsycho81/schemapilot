"use client";

import Link from "next/link";
import { useTranslations } from "use-intl";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import { LanguageSelector } from "@/features/preferences/language-selector";
import { ThemeToggle } from "@/features/preferences/theme-toggle";

export function SiteHeader({ children }: { children?: ReactNode }) {
  const t = useTranslations("common");

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b bg-card px-3 pointer-coarse:h-14">
      <SkipLink />
      <Link
        href="/"
        aria-label={t("homeLink")}
        className="mr-auto flex items-center gap-2 rounded-md py-1 pr-2"
      >
        <LogoMark className="size-5" />
        <span className="text-sm font-semibold tracking-tight max-[23rem]:hidden">{t("productName")}</span>
      </Link>
      {children}
      <LanguageSelector />
      <ThemeToggle />
    </header>
  );
}
