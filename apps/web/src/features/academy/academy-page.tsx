"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "use-intl";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { useStoredValue } from "@/lib/stored-value";
import { cn } from "@/lib/utils";
import { academyProgress, nextLessonId } from "./academy-progress";
import { LESSONS } from "./lessons";

export function AcademyPage() {
  const t = useTranslations("academy");
  const landing = useTranslations("landing");
  const progress = useStoredValue(academyProgress);
  const nextId = nextLessonId(progress);
  const hasStarted = progress.completed.length > 0 || Object.keys(progress.inProgress).length > 0;
  const progressText = t("progress", { completed: progress.completed.length, total: LESSONS.length });

  return (
    <div className="flex min-h-dvh flex-col">
      <title>{t("title")}</title>
      <SiteHeader>
        <Button variant="ghost" asChild>
          <Link href="/projects">{landing("projectsLink")}</Link>
        </Button>
      </SiteHeader>
      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8">
        <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-pretty text-muted-foreground">
          {nextId ? t("intro") : t("allDone")}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button asChild>
            {nextId ? (
              <Link href={`/academy/${nextId}`}>{hasStarted ? t("resume") : t("start")}</Link>
            ) : (
              <Link href="/editor">{t("design")}</Link>
            )}
          </Button>
          <div className="flex items-center gap-3">
            <progress
              aria-label={progressText}
              value={progress.completed.length}
              max={LESSONS.length}
              className="h-1.5 w-28 appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
            />
            <span className="text-sm text-muted-foreground">{progressText}</span>
          </div>
        </div>
        <ol className="mt-8 divide-y overflow-hidden rounded-lg border bg-card">
          {LESSONS.map(({ id }, index) => {
            const isCompleted = progress.completed.includes(id);
            const isInProgress = !isCompleted && progress.inProgress[id] !== undefined;
            return (
              <li
                key={id}
                className="relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent/60"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                    isCompleted && "border-primary text-primary",
                    id === nextId && "border-primary bg-primary font-semibold text-primary-foreground",
                  )}
                >
                  {isCompleted ? <Check className="size-3.5" /> : index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/academy/${id}`} className="font-medium after:absolute after:inset-0">
                    {t(`lessons.${id}.title`)}
                  </Link>
                  <p className="text-[13px] text-pretty text-muted-foreground">
                    {t(`lessons.${id}.summary`)}
                  </p>
                </div>
                {(isCompleted || isInProgress) && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {isCompleted ? t("state.completed") : t("state.inProgress")}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">{t("storageNote")}</p>
      </main>
      <SiteFooter />
    </div>
  );
}
