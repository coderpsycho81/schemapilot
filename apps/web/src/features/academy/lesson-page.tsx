"use client";

import { useSyncExternalStore } from "react";
import { LoadingPage } from "@/components/loading-page";
import { findLesson } from "./lessons";
import type { LessonId } from "./lessons/lesson";
import { LessonSession } from "./lesson-session";

const subscribeToNothing = () => () => undefined;

/** Saved progress exists only in the browser, so the lesson starts there. */
export function LessonPage({ lessonId }: { lessonId: LessonId }) {
  const isBrowser = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const lesson = findLesson(lessonId);
  return isBrowser && lesson ? <LessonSession key={lesson.id} lesson={lesson} /> : <LoadingPage />;
}
