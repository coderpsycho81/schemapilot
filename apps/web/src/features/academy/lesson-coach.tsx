"use client";

import type { SchemaDocument } from "@schemapilot/schema-core";
import { Check, ChevronDown, ChevronUp, Circle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/features/editor/editor-context";
import { cn } from "@/lib/utils";
import { LessonComplete } from "./lesson-complete";
import {
  ANSWERS,
  type Answer,
  type Lesson,
  type Question,
  type Reading,
  type Step,
  type Task,
} from "./lessons/lesson";
import { Visual } from "./visuals/visual";

const richText = {
  c: (chunks: ReactNode) => <code className="rounded bg-muted px-1 py-0.5 text-[0.92em]">{chunks}</code>,
};

interface LessonCoachProps {
  lesson: Lesson;
  stepIndex: number;
  start: SchemaDocument;
  isTaskDone: boolean;
  isComplete: boolean;
  onBack: () => void;
  onForward: () => void;
  onRestart: () => void;
  onSolve: () => void;
}

/** The instructions beside the editor, or above it on small screens. */
export function LessonCoach(props: LessonCoachProps) {
  const { lesson, stepIndex, start, isTaskDone, isComplete, onBack, onForward, onRestart, onSolve } = props;
  const t = useTranslations("academy");
  const [isMinimized, setIsMinimized] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const shownStep = useRef(stepIndex);
  const step = lesson.steps[stepIndex];
  const stepCount = lesson.steps.length;
  const isLast = stepIndex === stepCount - 1;

  useEffect(() => {
    const position = isComplete ? stepCount : stepIndex;
    if (shownStep.current === position) return;
    shownStep.current = position;
    content.current?.focus();
  }, [isComplete, stepCount, stepIndex]);

  if (!step) return null;
  const isWaiting = step.kind === "task" && !isTaskDone;

  return (
    <aside
      aria-label={t("coach")}
      className={cn(
        "flex shrink-0 flex-col border-b bg-card xl:h-full xl:max-h-none xl:w-80 xl:border-r xl:border-b-0",
        step.kind === "task" ? "max-h-[45dvh]" : "max-h-[70dvh]",
      )}
    >
      <div className="flex items-center gap-1 py-1 pr-1.5 pl-3">
        <StepProgress value={isComplete ? stepCount : stepIndex} total={stepCount} />
        <IconButton label={t("restart")} onClick={onRestart}>
          <RotateCcw aria-hidden />
        </IconButton>
        <div className="xl:hidden">
          <IconButton
            label={isMinimized ? t("expand") : t("minimize")}
            aria-expanded={!isMinimized}
            onClick={() => setIsMinimized(!isMinimized)}
          >
            {isMinimized ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}
          </IconButton>
        </div>
      </div>
      <div className={cn("min-h-0 flex-1 flex-col xl:flex", isMinimized ? "hidden" : "flex")}>
        <div
          ref={content}
          tabIndex={-1}
          key={isComplete ? "complete" : step.id}
          className="min-h-0 flex-1 animate-step overflow-auto px-3 pb-3 outline-none"
        >
          {isComplete ? (
            <LessonComplete lesson={lesson} />
          ) : (
            <StepContent step={step} start={start} isTaskDone={isTaskDone} onSolve={onSolve} />
          )}
        </div>
        {!isComplete && (
          <div className="flex justify-between gap-2 border-t p-3">
            <Button variant="outline" disabled={stepIndex === 0} onClick={onBack}>
              {t("back")}
            </Button>
            <Button variant={isWaiting ? "outline" : "primary"} onClick={onForward}>
              {isWaiting ? t("skip") : isLast ? t("finish") : t("next")}
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}

function StepProgress({ value, total }: { value: number; total: number }) {
  const t = useTranslations("academy");
  const label = t("stepNumber", { number: Math.min(value + 1, total), total });

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{label}</span>
      <span aria-hidden className="flex min-w-0 flex-1 gap-1">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              index < value ? "bg-primary" : index === value ? "bg-primary/50" : "bg-muted",
            )}
          />
        ))}
      </span>
    </div>
  );
}

interface StepContentProps {
  step: Step;
  start: SchemaDocument;
  isTaskDone: boolean;
  onSolve: () => void;
}

function StepContent({ step, ...task }: StepContentProps) {
  if (step.kind === "reading") return <ReadingStep reading={step} />;
  if (step.kind === "question") return <QuestionStep question={step} />;
  return <TaskStep task={step} {...task} />;
}

function StepTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold text-balance">{children}</h2>;
}

function StepText({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-sm leading-relaxed text-pretty">{children}</p>;
}

function ReadingStep({ reading: { id, visual } }: { reading: Reading }) {
  const t = useTranslations("academy.readings");

  return (
    <>
      <StepTitle>{t(`${id}.title`)}</StepTitle>
      <StepText>{t.rich(`${id}.body`, richText)}</StepText>
      {visual && (
        <div className="mt-4">
          <Visual id={visual} />
        </div>
      )}
    </>
  );
}

function TaskStep({ task, start, isTaskDone, onSolve }: Omit<StepContentProps, "step"> & { task: Task }) {
  const t = useTranslations("academy");
  const [showsHint, setShowsHint] = useState(false);

  return (
    <>
      <p className="mb-1 text-xs font-medium text-key">{t("taskLabel")}</p>
      <StepTitle>{t(`tasks.${task.id}.title`)}</StepTitle>
      <StepText>{t.rich(`tasks.${task.id}.body`, richText)}</StepText>
      {task.goals && <Goals goals={task.goals} start={start} />}
      <div role="status">
        {isTaskDone && (
          <div className="mt-3 flex animate-step gap-2 rounded-lg border border-primary/40 bg-primary/8 p-3 text-sm">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="text-pretty">
              <strong className="font-semibold">{t("doneLabel")}</strong>{" "}
              {t.rich(`tasks.${task.id}.done`, richText)}
            </p>
          </div>
        )}
      </div>
      {!isTaskDone && (
        <>
          {showsHint && (
            <p className="mt-3 animate-step border-l-2 border-key pl-3 text-sm leading-relaxed">
              {t.rich(`tasks.${task.id}.hint`, richText)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {!showsHint && (
              <Button variant="outline" onClick={() => setShowsHint(true)}>
                {t("hint")}
              </Button>
            )}
            <Button variant="ghost" onClick={onSolve}>
              {task.goals ? t("example") : t("solve")}
            </Button>
          </div>
          {task.goals && <p className="mt-1.5 text-xs text-muted-foreground">{t("exampleNote")}</p>}
        </>
      )}
    </>
  );
}

function Goals({ goals, start }: { goals: NonNullable<Task["goals"]>; start: SchemaDocument }) {
  const t = useTranslations("academy");
  const doneIds = useEditor((state) =>
    goals
      .filter((goal) => goal.isDone({ state, start }))
      .map(({ id }) => id)
      .join(),
  ).split(",");

  return (
    <ul className="mt-3 grid gap-1.5 text-sm">
      {goals.map(({ id }) => {
        const isDone = doneIds.includes(id);
        const Icon = isDone ? Check : Circle;
        return (
          <li key={id} className="flex gap-2">
            <Icon
              aria-hidden
              className={cn("mt-0.5 size-4 shrink-0", isDone ? "text-primary" : "text-route")}
            />
            <span className={cn(!isDone && "text-muted-foreground")}>
              <span className="sr-only">{isDone ? t("goalDone") : t("goalOpen")} </span>
              {t(`goals.${id}`)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function QuestionStep({ question: { id, answer } }: { question: Question }) {
  const t = useTranslations("academy");
  const [chosen, setChosen] = useState<Answer | null>(null);
  const isCorrect = chosen === answer;

  return (
    <>
      <p className="mb-1 text-xs font-medium text-key">{t("questionLabel")}</p>
      <StepTitle>{t(`questions.${id}.prompt`)}</StepTitle>
      <div className="mt-3 grid gap-1.5">
        {ANSWERS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={chosen === option}
            onClick={() => setChosen(option)}
            className={cn(
              "min-h-9 cursor-pointer rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:border-route pointer-coarse:min-h-11",
              chosen === option && (isCorrect ? "border-primary bg-primary/8" : "border-danger bg-danger/8"),
            )}
          >
            {t(`questions.${id}.${option}`)}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 text-sm leading-relaxed text-pretty">
        {chosen && (isCorrect ? `${t("correct")} ${t(`questions.${id}.explanation`)}` : t("incorrect"))}
      </p>
    </>
  );
}
