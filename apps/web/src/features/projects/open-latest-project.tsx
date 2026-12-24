"use client";

import { createProject } from "@schemapilot/schema-core";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { LoadingPage } from "@/components/loading-page";
import { browserProjectRepository } from "./browser-project-repository";
import { StorageErrorPage } from "./storage-error-page";

/** Continues with the most recent project, or creates the first one. */
export function OpenLatestProject() {
  const t = useTranslations("projects");
  const router = useRouter();
  const hasStarted = useRef(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    async function resolveProjectId(): Promise<string> {
      const [latest] = await browserProjectRepository.list();
      if (latest) return latest.id;
      const project = createProject(t("untitled"));
      await browserProjectRepository.save(project, null);
      return project.id;
    }

    resolveProjectId()
      .then((id) => router.replace(`/editor/${id}`))
      .catch((error: unknown) => {
        console.error("Opening a project failed", error);
        setHasFailed(true);
      });
  }, [router, t]);

  return hasFailed ? <StorageErrorPage /> : <LoadingPage />;
}
