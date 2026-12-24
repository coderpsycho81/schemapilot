"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { DataTable, VisualNote } from "./data-table";

const LAST_NAMES = ["Kaya", "Demir", "Aydin", "Yilmaz", "Celik", "Sahin"];
const TARGET_ROW = LAST_NAMES.indexOf("Yilmaz");
const READ_INTERVAL_MS = 450;

type Search = { kind: "scan" | "lookup"; row: number };

/** Reads rows one at a time until the member is found, or jumps straight there with an index. */
export function IndexVisual() {
  const t = useTranslations("academy.visuals.index");
  const [search, setSearch] = useState<Search | null>(null);
  const isFound = search?.row === TARGET_ROW;

  useEffect(() => {
    if (!search || isFound) return;
    const timer = setTimeout(() => setSearch({ ...search, row: search.row + 1 }), READ_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [isFound, search]);

  const rowsRead = search?.kind === "lookup" ? 1 : TARGET_ROW + 1;

  return (
    <>
      <div className="mb-3 grid gap-1.5">
        <Button variant="outline" onClick={() => setSearch({ kind: "scan", row: 0 })}>
          {t("scan")}
        </Button>
        <Button variant="outline" onClick={() => setSearch({ kind: "lookup", row: TARGET_ROW })}>
          {t("lookup")}
        </Button>
      </div>
      <DataTable
        name="members"
        columns={["id", "last_name"]}
        rows={LAST_NAMES.map((name, index) => [String(index + 1), name])}
        isActive={(row) => row === search?.row}
      />
      <VisualNote>{isFound ? t("result", { count: rowsRead }) : t("start")}</VisualNote>
    </>
  );
}
