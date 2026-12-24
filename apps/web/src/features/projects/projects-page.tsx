"use client";

import { createProject } from "@schemapilot/schema-core";
import { Copy, Ellipsis, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { EmptyState } from "@/components/empty-state";
import { LoadingPage } from "@/components/loading-page";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { autoLayout } from "@/features/editor/canvas/auto-layout";
import type { ImportedDesign } from "@/features/import/import-dialog";
import { browserProjectRepository as repository } from "./browser-project-repository";
import { DeleteProjectDialog, RenameProjectDialog } from "./project-dialogs";
import type { ProjectSummary } from "./project-repository";
import { StorageErrorPage } from "./storage-error-page";

const ImportDialog = dynamic(() => import("@/features/import/import-dialog"), { ssr: false });

type ProjectList = ProjectSummary[] | "loading" | "failed";
type OpenDialog = { kind: "import" } | { kind: "rename" | "delete"; project: ProjectSummary } | null;

export function ProjectsPage() {
  const t = useTranslations("projects");
  const common = useTranslations("common");
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectList>("loading");
  const [dialog, setDialog] = useState<OpenDialog>(null);

  const fail = useCallback((error: unknown) => {
    console.error("Project storage failed", error);
    setProjects("failed");
  }, []);

  useEffect(() => {
    repository.list().then(setProjects).catch(fail);
  }, [fail]);

  /** Runs a storage change, then shows the updated list. */
  function run(change: () => Promise<unknown>) {
    setDialog(null);
    change()
      .then(() => repository.list())
      .then(setProjects)
      .catch(fail);
  }

  async function create() {
    const project = createProject(t("untitled"));
    await repository.save(project, null);
    router.push(`/editor/${project.id}`);
  }

  async function createExample() {
    const { createExampleShop } = await import("./example-shop");
    const project = { ...createProject(t("exampleName")), document: createExampleShop() };
    await repository.save(project, null);
    router.push(`/editor/${project.id}`);
  }

  async function createFromImport({ name, dialect, document, hasLayout }: ImportedDesign) {
    const layout = hasLayout ? document.layout : autoLayout(document);
    const project = { ...createProject(name ?? t("untitled")), dialect, document: { ...document, layout } };
    await repository.save(project, null);
    router.push(`/editor/${project.id}`);
  }

  async function duplicate({ id }: ProjectSummary) {
    const stored = await repository.load(id);
    if (!stored) return;
    const { name, document, dialect } = stored.project;
    const copy = { ...createProject(t("copyName", { name })), document, dialect };
    await repository.save(copy, null);
  }

  async function rename({ id }: ProjectSummary, name: string) {
    const stored = await repository.load(id);
    if (!stored) return;
    const updatedAt = new Date().toISOString();
    await repository.save({ ...stored.project, name, updatedAt }, stored.revision);
  }

  if (projects === "failed") return <StorageErrorPage />;
  if (projects === "loading") return <LoadingPage />;

  return (
    <div className="flex min-h-dvh flex-col">
      <title>{t("title")}</title>
      <SiteHeader>
        <Button variant="ghost" asChild>
          <Link href="/academy">{common("academy")}</Link>
        </Button>
      </SiteHeader>
      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog({ kind: "import" })}>
              <FileUp aria-hidden />
              {t("import")}
            </Button>
            <Button onClick={() => void create().catch(fail)}>
              <Plus aria-hidden />
              {t("create")}
            </Button>
          </div>
        </div>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">{t("storageNote")}</p>
        {projects.length === 0 ? (
          <div className="rounded-lg border bg-card p-3">
            <EmptyState title={t("empty.title")} description={t("empty.description")} />
            <Button
              variant="outline"
              className="mt-1 mb-2 ml-3"
              onClick={() => void createExample().catch(fail)}
            >
              {t("example")}
            </Button>
          </div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {projects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                onRename={() => setDialog({ kind: "rename", project })}
                onDuplicate={() => run(() => duplicate(project))}
                onDelete={() => setDialog({ kind: "delete", project })}
              />
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
      {dialog?.kind === "import" && (
        <ImportDialog
          target="project"
          defaultDialect="postgresql"
          onClose={() => setDialog(null)}
          onImport={(result) => void createFromImport(result).catch(fail)}
        />
      )}
      {dialog?.kind === "rename" && (
        <RenameProjectDialog
          name={dialog.project.name}
          onClose={() => setDialog(null)}
          onRename={(name) => run(() => rename(dialog.project, name))}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteProjectDialog
          name={dialog.project.name}
          onClose={() => setDialog(null)}
          onDelete={() => run(() => repository.remove(dialog.project.id))}
        />
      )}
    </div>
  );
}

interface ProjectRowProps {
  project: ProjectSummary;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function ProjectRow({ project, onRename, onDuplicate, onDelete }: ProjectRowProps) {
  const t = useTranslations("projects");
  const format = useFormatter();
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const date = format.dateTime(new Date(project.updatedAt), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });

  return (
    <li className="relative flex items-center gap-3 py-3 pr-2 pl-4 transition-colors hover:bg-accent/60">
      <div className="min-w-0 flex-1">
        <Link
          href={`/editor/${project.id}`}
          className="block truncate font-medium after:absolute after:inset-0"
        >
          {project.name}
        </Link>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("tableCount", { count: project.tableCount })} · {t("updated", { date })}
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("actions", { name: project.name })}
            className="relative z-10"
          >
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRename}>
            <Pencil aria-hidden />
            {t("rename")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onDuplicate}>
            <Copy aria-hidden />
            {t("duplicate")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onDelete} className="text-danger data-highlighted:text-danger">
            <Trash2 aria-hidden />
            {t("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
