import { parseProject, type Project } from "@schemapilot/schema-core";

export interface StoredProject {
  project: Project;
  /** Increases with every save, so a tab can tell when its copy is out of date. */
  revision: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  tableCount: number;
}

/** Storage boundary for projects. A synchronized cloud store can implement the same contract. */
export interface ProjectRepository {
  list(): Promise<ProjectSummary[]>;
  load(projectId: string): Promise<StoredProject | null>;
  /** Pass null as the expected revision to create a project. Resolves to the new revision. */
  save(project: Project, expectedRevision: number | null): Promise<number>;
  remove(projectId: string): Promise<void>;
}

/** The stored project was changed or deleted since this copy was loaded. */
export class ProjectConflictError extends Error {
  override name = "ProjectConflictError";
}

/** The stored data is damaged or was written by an incompatible version. */
export class ProjectUnreadableError extends Error {
  override name = "ProjectUnreadableError";
}

export function readStoredProject(record: { project: unknown; revision: number }): StoredProject {
  const project = parseProject(record.project);
  if (!project) throw new ProjectUnreadableError();
  return { project, revision: record.revision };
}
