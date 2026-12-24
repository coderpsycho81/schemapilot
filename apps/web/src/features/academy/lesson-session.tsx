"use client";

import { createProject, findTable } from "@schemapilot/schema-core";
import { ReactFlowProvider } from "@xyflow/react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import type { AdvancedFeature } from "@/features/editor/editor-mode";
import { LessonFeaturesContext } from "@/features/editor/editor-mode";
import { EditorContext } from "@/features/editor/editor-context";
import { createEditorStore, NO_SELECTION, type EditorStore } from "@/features/editor/editor-store";
import { RelationshipDialog } from "@/features/editor/relationship-dialog";
import { useShortcuts } from "@/features/editor/use-shortcuts";
import { Workspace } from "@/features/workspace/workspace";
import { academyProgress, completeLesson, forgetPosition, saveStep } from "./academy-progress";
import { LessonCoach } from "./lesson-coach";
import { LESSONS } from "./lessons";
import type { Lesson } from "./lessons/lesson";
import { useGuide } from "./use-guide";
import { solveTask } from "./solve-task";

const NO_FEATURES: readonly AdvancedFeature[] = [];
const NO_GUIDES: readonly string[] = [];
/** Leads out of the details on small screens, where they cover the rest of the editor. */
const WAY_BACK = "back";

function openStartingTable(store: EditorStore, lesson: Lesson) {
  const { document, select } = store.getState();
  const isPresent = lesson.openTableId !== undefined && findTable(document, lesson.openTableId);
  select(isPresent ? { kind: "tables", tableIds: [isPresent.id] } : NO_SELECTION);
}

function startLesson(lesson: Lesson, name: string) {
  const saved = academyProgress.get().inProgress[lesson.id];
  const start = lesson.createStart();
  const store = createEditorStore({ ...createProject(name), document: saved?.document ?? start });
  openStartingTable(store, lesson);
  const stepIndex = lesson.steps.findIndex((step) => step.id === saved?.stepId);
  return { store, start, stepIndex: Math.max(stepIndex, 0) };
}

/** Runs the real editor on a practice design that never appears among the projects. */
export function LessonSession({ lesson }: { lesson: Lesson }) {
  const t = useTranslations("academy");
  const title = t(`lessons.${lesson.id}.title`);
  const [{ store, start, stepIndex: firstIndex }] = useState(() => startLesson(lesson, title));
  const [stepIndex, setStepIndex] = useState(firstIndex);
  const [doneTaskIds, setDoneTaskIds] = useState<readonly string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const step = isComplete ? undefined : lesson.steps[stepIndex];
  const isTaskDone = step !== undefined && doneTaskIds.includes(step.id);

  useEffect(() => {
    if (step?.kind !== "task") return;
    const check = () => {
      if (!step.isDone({ state: store.getState(), start })) return;
      setDoneTaskIds((ids) => (ids.includes(step.id) ? ids : [...ids, step.id]));
    };
    check();
    return store.subscribe(check);
  }, [start, step, store]);

  useEffect(() => {
    if (!step) return;
    const save = () => saveStep(lesson.id, { stepId: step.id, document: store.getState().document });
    if (stepIndex > 0) save();
    return store.subscribe((state, previous) => {
      if (state.document !== previous.document) save();
    });
  }, [lesson.id, step, stepIndex, store]);

  const guides = useMemo(() => {
    if (step?.kind === "reading") return step.guides ?? NO_GUIDES;
    return step?.kind === "task" && step.guides.length > 0 && !isTaskDone
      ? [...step.guides, WAY_BACK]
      : NO_GUIDES;
  }, [isTaskDone, step]);
  useGuide(guides);

  function restart() {
    const { edit, setDialect } = store.getState();
    edit(() => start);
    setDialect("postgresql");
    openStartingTable(store, lesson);
    setDoneTaskIds([]);
    setIsComplete(false);
    setStepIndex(0);
    forgetPosition(lesson.id);
  }

  function goForward() {
    if (stepIndex < lesson.steps.length - 1) {
      setStepIndex(stepIndex + 1);
      return;
    }
    completeLesson(lesson.id);
    if (!lesson.isProject) forgetPosition(lesson.id);
    setIsComplete(true);
  }

  const header = (
    <div className="flex min-w-0 items-center gap-1">
      <Button variant="ghost" size="icon" asChild>
        <Link href="/academy" aria-label={t("leave")} title={t("leave")}>
          <ArrowLeft aria-hidden />
        </Link>
      </Button>
      <div className="min-w-0">
        <h1 className="truncate text-sm font-medium">{title}</h1>
        <p className="truncate text-xs text-muted-foreground">
          {t("lessonNumber", { number: LESSONS.indexOf(lesson) + 1, total: LESSONS.length })}
        </p>
      </div>
    </div>
  );

  const coach = (
    <LessonCoach
      lesson={lesson}
      stepIndex={stepIndex}
      start={start}
      isTaskDone={isTaskDone}
      isComplete={isComplete}
      onBack={() => setStepIndex(stepIndex - 1)}
      onForward={goForward}
      onRestart={restart}
      onSolve={() => step?.kind === "task" && solveTask(store, lesson, step, start)}
    />
  );

  return (
    <EditorContext value={store}>
      <LessonFeaturesContext value={lesson.features ?? NO_FEATURES}>
        <ReactFlowProvider>
          <Shortcuts />
          <div className="flex h-dvh flex-col overflow-hidden">
            <title>{t("lessonTitle", { lesson: title })}</title>
            <Workspace lesson={{ header, coach, showsSql: lesson.showsSql ?? false }} />
            <RelationshipDialog />
          </div>
        </ReactFlowProvider>
      </LessonFeaturesContext>
    </EditorContext>
  );
}

function Shortcuts() {
  useShortcuts();
  return null;
}
