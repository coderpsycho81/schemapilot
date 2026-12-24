import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import {
  ProjectConflictError,
  readStoredProject,
  type ProjectRepository,
  type StoredProject,
} from "./project-repository";

const DATABASE_NAME = "schemapilot";
const DATABASE_VERSION = 1;

interface ProjectDatabase extends DBSchema {
  projects: { key: string; value: StoredProject };
}

let hasRequestedPersistence = false;

/** Asks the browser once not to clear projects when the device runs low on space. */
function requestPersistence(): void {
  if (hasRequestedPersistence) return;
  hasRequestedPersistence = true;
  navigator.storage
    .persist()
    .catch((error: unknown) => console.warn("Persistent storage was refused", error));
}

let connection: Promise<IDBPDatabase<ProjectDatabase>> | undefined;

function connect(): Promise<IDBPDatabase<ProjectDatabase>> {
  connection ??= openDB<ProjectDatabase>(DATABASE_NAME, DATABASE_VERSION, {
    upgrade: (database) => void database.createObjectStore("projects", { keyPath: "project.id" }),
    terminated: () => (connection = undefined),
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export const browserProjectRepository: ProjectRepository = {
  async list() {
    const records = await (await connect()).getAll("projects");
    return records
      .map(({ project }) => ({
        id: project.id,
        name: project.name,
        updatedAt: project.updatedAt,
        tableCount: project.document.tables.length,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async load(projectId) {
    const record = await (await connect()).get("projects", projectId);
    return record ? readStoredProject(record) : null;
  },

  async save(project, expectedRevision) {
    const transaction = (await connect()).transaction("projects", "readwrite");
    const current = await transaction.store.get(project.id);
    if ((current?.revision ?? null) !== expectedRevision) {
      await transaction.done;
      throw new ProjectConflictError();
    }
    const revision = (expectedRevision ?? 0) + 1;
    await transaction.store.put({ project, revision });
    await transaction.done;
    requestPersistence();
    return revision;
  },

  async remove(projectId) {
    await (await connect()).delete("projects", projectId);
  },
};
