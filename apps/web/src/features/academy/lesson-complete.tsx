"use client";

import { createProject } from "@schemapilot/schema-core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/features/editor/editor-context";
import { browserProjectRepository } from "@/features/projects/browser-project-repository";
import { useStoredValue } from "@/lib/stored-value";
import { academyProgress, forgetPosition, nextLessonId } from "./academy-progress";
import type { Lesson } from "./lessons/lesson";

export function LessonComplete({ lesson }: { lesson: Lesson }) {
  const t = useTranslations("academy");
  const nextId = nextLessonId(useStoredValue(academyProgress));

  return (
    <>
      <h2 className="text-base font-semibold">{t("completed.title")}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-pretty">
        {nextId ? t("completed.body", { lesson: t(`lessons.${lesson.id}.title`) }) : t("completed.all")}
      </p>
      <div className="mt-4 grid gap-2">
        {lesson.isProject && <KeepDesign lesson={lesson} />}
        {nextId && (
          <Button
            asChild
            variant={lesson.isProject ? "outline" : "primary"}
            className="h-auto min-h-9 py-1.5 whitespace-normal"
          >
            <Link href={`/academy/${nextId}`}>
              {t("completed.next", { lesson: t(`lessons.${nextId}.title`) })}
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/academy">{t("leave")}</Link>
        </Button>
      </div>
    </>
  );
}

/** Copies the finished practice design into the learner's projects. */
function KeepDesign({ lesson }: { lesson: Lesson }) {
  const t = useTranslations("academy.completed");
  const store = useEditorStore();
  const router = useRouter();
  const [hasFailed, setHasFailed] = useState(false);

  async function keep() {
    const { document, dialect } = store.getState();
    const project = { ...createProject(t("projectName")), document, dialect };
    try {
      await browserProjectRepository.save(project, null);
      forgetPosition(lesson.id);
      router.push(`/editor/${project.id}`);
    } catch (error) {
      console.error("Keeping the design failed", error);
      setHasFailed(true);
    }
  }

  return (
    <>
      <Button onClick={() => void keep()}>{t("keep")}</Button>
      {hasFailed && (
        <p role="alert" className="text-sm text-danger">
          {t("keepFailed")}
        </p>
      )}
    </>
  );
}
