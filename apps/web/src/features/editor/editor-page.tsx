"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { LoadingPage } from "@/components/loading-page";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";
import { browserProjectRepository } from "@/features/projects/browser-project-repository";
import { ProjectUnreadableError, type StoredProject } from "@/features/projects/project-repository";
import { StorageErrorPage } from "@/features/projects/storage-error-page";
import { ProjectSession } from "./project-session";

type LoadState =
  | { status: "loading" | "missing" | "unreadable" | "storageError" }
  | { status: "ready"; stored: StoredProject; loadCount: number };

export function EditorPage({ projectId }: { projectId: string }) {
  const t = useTranslations("projects");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [loadCount, setLoadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    browserProjectRepository
      .load(projectId)
      .then((stored): LoadState => (stored ? { status: "ready", stored, loadCount } : { status: "missing" }))
      .catch((error: unknown): LoadState => {
        console.error("Loading the project failed", error);
        return { status: error instanceof ProjectUnreadableError ? "unreadable" : "storageError" };
      })
      .then((next) => isCurrent && setState(next));
    return () => {
      isCurrent = false;
    };
  }, [projectId, loadCount]);

  const reload = useCallback(() => setLoadCount((count) => count + 1), []);

  switch (state.status) {
    case "ready":
      return (
        <ProjectSession
          key={`${state.stored.project.id}:${state.loadCount}`}
          stored={state.stored}
          onReload={reload}
        />
      );
    case "loading":
      return <LoadingPage />;
    case "storageError":
      return <StorageErrorPage />;
    default:
      return (
        <MessagePage
          title={t(`${state.status}.title`)}
          description={t(`${state.status}.description`)}
          action={
            <Button asChild>
              <Link href="/projects">{t(`${state.status}.action`)}</Link>
            </Button>
          }
        />
      );
  }
}
