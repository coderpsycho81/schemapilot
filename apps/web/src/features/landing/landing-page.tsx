"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "use-intl";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { academyProgress } from "@/features/academy/academy-progress";
import { LESSONS } from "@/features/academy/lessons";
import { useStoredValue } from "@/lib/stored-value";
import { SchemaPreview } from "./schema-preview";

export function LandingPage() {
  const t = useTranslations("landing");
  const { completed } = useStoredValue(academyProgress);

  return (
    <div className="flex min-h-dvh flex-col">
      <title>{t("title")}</title>
      <meta name="description" content={t("description")} />
      <SiteHeader>
        <Button variant="ghost" asChild>
          <Link href="/projects">{t("projectsLink")}</Link>
        </Button>
      </SiteHeader>
      <main
        id="content"
        className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16"
      >
        <div>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
            {t("headline")}
          </h1>
          <p className="mt-4 max-w-prose leading-relaxed text-pretty text-muted-foreground">{t("intro")}</p>

          <nav aria-label={t("pathsLabel")} className="mt-8 grid gap-3">
            <Link
              href="/editor"
              className="group flex items-center justify-between gap-4 rounded-lg bg-primary px-4 py-3.5 text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <span>
                <span className="block font-semibold">{t("design.title")}</span>
                <span className="block text-sm">{t("design.description")}</span>
              </span>
              <ArrowRight
                aria-hidden
                className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
            <Link
              href="/academy"
              className="group flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3.5 transition-colors hover:bg-accent"
            >
              <span>
                <span className="block font-semibold">{t("learn.title")}</span>
                <span className="block text-sm text-muted-foreground">
                  {completed.length > 0
                    ? t("learn.status", { completed: completed.length, total: LESSONS.length })
                    : t("learn.description")}
                </span>
              </span>
              <ArrowRight
                aria-hidden
                className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </nav>

          <p className="mt-6 max-w-prose text-sm text-muted-foreground">{t("status")}</p>
        </div>
        <SchemaPreview label={t("previewLabel")} />
      </main>
      <SiteFooter />
    </div>
  );
}
