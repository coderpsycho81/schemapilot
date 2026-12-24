import type { ImportReport, ImportReportCode } from "@schemapilot/sql-import";
import { useTranslations } from "use-intl";

interface ReportEntry {
  text: string;
  places: string[];
  line: number;
}

function groupReports(reports: readonly ImportReport[]): [ImportReportCode, ReportEntry[]][] {
  const groups = new Map<ImportReportCode, Map<string, ReportEntry>>();
  for (const { code, text, table, line } of reports) {
    const entries = groups.get(code) ?? new Map<string, ReportEntry>();
    groups.set(code, entries);
    const entry = entries.get(text) ?? { text, places: [], line };
    entries.set(text, entry);
    if (table && !entry.places.includes(table)) entry.places.push(table);
  }
  return [...groups].map(([code, entries]) => [code, [...entries.values()]]);
}

const MAX_PLACES = 3;

/** Lists what the SQL contains that the design cannot, so nothing disappears unnoticed. */
export function ReportList({ reports }: { reports: readonly ImportReport[] }) {
  const t = useTranslations("importReports");

  return (
    <div className="grid gap-3">
      {groupReports(reports).map(([code, entries]) => (
        <section key={code}>
          <h4 className={code === "syntax" ? "font-medium text-danger" : "font-medium"}>{t(code)}</h4>
          <ul className="mt-1 max-h-48 space-y-0.5 overflow-auto text-xs text-muted-foreground">
            {entries.map(({ text, places, line }) => (
              <li key={text}>
                <code className="mr-2 font-mono break-all text-foreground">{text}</code>
                {places.length === 0
                  ? t("line", { line })
                  : places.length > MAX_PLACES
                    ? t("tables", { count: places.length })
                    : places.join(", ")}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
