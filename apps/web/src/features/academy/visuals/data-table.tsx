import { cn } from "@/lib/utils";

interface DataTableProps {
  name: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  keyColumn?: string;
  isActive?: (rowIndex: number, column: string) => boolean;
}

/** A small table with example rows. */
export function DataTable({ name, columns, rows, keyColumn, isActive }: DataTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-canvas">
      <table className="w-full border-collapse text-left font-mono text-[11px]">
        <caption className="border-b px-2 py-1.5 text-left text-xs font-medium">{name}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className={cn(
                  "border-b px-2 py-1 font-normal text-muted-foreground",
                  column === keyColumn && "text-key",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {columns.map((column, columnIndex) => (
                <td
                  key={column}
                  className={cn(
                    "px-2 py-1 whitespace-nowrap transition-colors",
                    isActive?.(rowIndex, column) && "bg-primary/20",
                  )}
                >
                  {row[columnIndex]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function VisualNote({ children }: { children: string }) {
  return (
    <p aria-live="polite" className="mt-2 text-[13px] leading-relaxed text-pretty text-muted-foreground">
      {children}
    </p>
  );
}
