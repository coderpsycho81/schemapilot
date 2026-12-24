"use client";

import { Tabs } from "radix-ui";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { SchemaInspector } from "@/features/inspection/schema-inspector";
import { countPlaces, useFindings } from "@/features/inspection/use-findings";
import { SqlPanel, SqlToolbar } from "@/features/sql/sql-panel";
import { cn } from "@/lib/utils";

const TABS = ["sql", "check"] as const;

interface BottomPanelProps {
  isCollapsed: boolean;
  /** Lessons leave out the Schema Inspector so that it does not compete with their instructions. */
  hasCheck: boolean;
}

export function BottomPanel({ isCollapsed, hasCheck }: BottomPanelProps) {
  const t = useTranslations("editor");
  const [tab, setTab] = useState<string>("sql");
  const { errors, advice } = countPlaces(useFindings());

  return (
    <Tabs.Root value={tab} onValueChange={setTab} asChild>
      <section
        aria-label={t(`panels.${tab === "check" ? "check" : "sql"}`)}
        inert={isCollapsed}
        className="flex h-full flex-col bg-card"
      >
        <div className="flex min-h-10 shrink-0 items-center gap-3 px-3 py-1">
          <Tabs.List aria-label={t("bottomTabs")} className="-ml-2 flex">
            {TABS.filter((id) => id === "sql" || hasCheck).map((id) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=active]:text-foreground pointer-coarse:h-11"
              >
                {t(`panels.${id}`)}
                {id === "check" && errors + advice > 0 && (
                  <span
                    className={cn(
                      "min-w-4.5 rounded-full bg-muted px-1 text-center text-[11px] leading-4.5 tabular-nums",
                      errors > 0 && "bg-danger/15 text-danger",
                    )}
                  >
                    {errors + advice}
                  </span>
                )}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {tab === "sql" && <SqlToolbar canEdit={hasCheck} />}
        </div>
        <Tabs.Content
          value="sql"
          className="flex min-h-0 flex-1 flex-col overflow-auto data-[state=inactive]:hidden"
        >
          <SqlPanel />
        </Tabs.Content>
        <Tabs.Content value="check" className="min-h-0 flex-1 overflow-auto data-[state=inactive]:hidden">
          <SchemaInspector />
        </Tabs.Content>
      </section>
    </Tabs.Root>
  );
}
