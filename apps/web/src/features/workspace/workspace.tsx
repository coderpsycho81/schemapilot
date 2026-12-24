"use client";

import type { ReactNode } from "react";
import { CompactWorkspace } from "./compact-workspace";
import { DesktopWorkspace } from "./desktop-workspace";
import { useMediaQuery } from "./use-media-query";

const DESKTOP_QUERY = "(min-width: 64rem)";
const DESKTOP_LESSON_QUERY = "(min-width: 80rem)";

/** Turns the workspace into a practice area with instructions beside it. */
export interface LessonLayout {
  header: ReactNode;
  coach: ReactNode;
  showsSql: boolean;
}

export function Workspace({ lesson }: { lesson?: LessonLayout }) {
  const isDesktop = useMediaQuery(lesson ? DESKTOP_LESSON_QUERY : DESKTOP_QUERY);
  if (isDesktop === null) return null;
  return isDesktop ? <DesktopWorkspace lesson={lesson} /> : <CompactWorkspace lesson={lesson} />;
}
