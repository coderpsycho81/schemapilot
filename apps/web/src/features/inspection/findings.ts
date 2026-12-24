import {
  inspectDesign,
  type DesignFinding,
  type DesignFindingCode,
  type DesignSeverity,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import type { SqlIssue } from "@schemapilot/sql-engine";

export type Severity = "error" | DesignSeverity;

export interface Place {
  tableId: string;
  columnIds: readonly string[];
  foreignKeyId?: string | undefined;
  /** Present when the finding can be settled with one click. */
  fixable?: DesignFinding;
}

export interface FindingGroup {
  code: SqlIssue["code"] | DesignFindingCode;
  severity: Severity;
  places: Place[];
}

const SEVERITY_ORDER: Severity[] = ["error", "warning", "suggestion"];

/** Combines what a database would reject with advice on the design, the most serious first. */
export function groupFindings(
  issues: readonly SqlIssue[],
  findings: readonly DesignFinding[],
): FindingGroup[] {
  const groups = new Map<FindingGroup["code"], FindingGroup>();
  function add(code: FindingGroup["code"], severity: Severity, place: Place) {
    const group = groups.get(code) ?? { code, severity, places: [] };
    group.places.push(place);
    groups.set(code, group);
  }

  for (const issue of issues) {
    add(issue.code, "error", {
      tableId: issue.tableId,
      columnIds: issue.columnId ? [issue.columnId] : [],
      foreignKeyId: "foreignKeyId" in issue ? issue.foreignKeyId : undefined,
    });
  }
  for (const finding of findings) {
    const { code, severity, tableId, columnIds, fix } = finding;
    add(code, severity, { tableId, columnIds, ...(fix && { fixable: finding }) });
  }
  return [...groups.values()].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
}

const inspected = new WeakMap<SchemaDocument, DesignFinding[]>();

/** Documents never change in place, so every view of one document can share the result. */
export function inspectOnce(document: SchemaDocument): DesignFinding[] {
  const findings = inspected.get(document) ?? inspectDesign(document);
  inspected.set(document, findings);
  return findings;
}
