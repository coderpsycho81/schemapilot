import type { Dialect, Project } from "@schemapilot/schema-core";

/** Characters that Windows, macOS or Linux do not allow in file names. */
const FORBIDDEN_IN_FILE_NAMES = /[\\/:*?"<>|\p{Cc}]+/gu;

export function toFileName(projectName: string, extension: string): string {
  const name = projectName.replace(FORBIDDEN_IN_FILE_NAMES, "-").replace(/^[.\s]+|[.\s]+$/g, "");
  return `${name || "schema"}.${extension}`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadSql(sql: string, projectName: string, dialect: Dialect): void {
  downloadBlob(new Blob([sql], { type: "application/sql" }), toFileName(projectName, `${dialect}.sql`));
}

export function downloadProject(project: Project): void {
  const text = `${JSON.stringify(project, null, 2)}\n`;
  downloadBlob(new Blob([text], { type: "application/json" }), toFileName(project.name, "json"));
}
