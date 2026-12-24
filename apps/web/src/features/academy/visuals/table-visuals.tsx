"use client";

import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Choices } from "./choices";
import { DataTable, VisualNote } from "./data-table";

const PARTS = ["row", "column", "value"] as const;
const EXAMPLE_ROW = 1;
const EXAMPLE_COLUMN = "email";

export function AnatomyVisual() {
  const t = useTranslations("academy.visuals.anatomy");
  const [part, setPart] = useState<(typeof PARTS)[number]>("row");

  return (
    <>
      <Choices label={t("label")} options={PARTS} value={part} nameOf={t} onChange={setPart} />
      <DataTable
        name="users"
        columns={["id", "full_name", "email"]}
        rows={[
          ["1", "Ada", "ada@example.com"],
          ["2", "Deniz", "deniz@example.com"],
          ["3", "Mert", "mert@example.com"],
        ]}
        isActive={(row, column) =>
          (part === "column" || row === EXAMPLE_ROW) && (part === "row" || column === EXAMPLE_COLUMN)
        }
      />
    </>
  );
}

const STORAGE_KINDS = ["list", "database"] as const;

export function OneListVisual() {
  const t = useTranslations("academy.visuals.oneList");
  const [kind, setKind] = useState<(typeof STORAGE_KINDS)[number]>("list");

  return (
    <>
      <Choices label={t("label")} options={STORAGE_KINDS} value={kind} nameOf={t} onChange={setKind} />
      {kind === "list" ? (
        <DataTable
          name="loans.txt"
          columns={["book", "member", "email"]}
          rows={[
            ["Emma", "Ada", "ada@example.com"],
            ["Dune", "Ada", "ada@example.com"],
            ["Ulysses", "Mert", "mert@example.com"],
            ["Momo", "Ada", "ada@example.com"],
          ]}
          isActive={(row, column) => column === "email" && row !== 2}
        />
      ) : (
        <div className="grid gap-2">
          <DataTable
            name="members"
            keyColumn="id"
            columns={["id", "full_name", "email"]}
            rows={[
              ["1", "Ada", "ada@example.com"],
              ["2", "Mert", "mert@example.com"],
            ]}
            isActive={(row, column) => row === 0 && column === "email"}
          />
          <DataTable
            name="loans"
            columns={["book", "member_id"]}
            rows={[
              ["Emma", "1"],
              ["Dune", "1"],
              ["Ulysses", "2"],
              ["Momo", "1"],
            ]}
          />
        </div>
      )}
      <VisualNote>{t(`${kind}Note`)}</VisualNote>
    </>
  );
}

export function SameNameVisual() {
  const t = useTranslations("academy.visuals.sameName");
  const [hasKey, setHasKey] = useState(false);
  const rows = [
    ["Deniz Kaya", "2026-03-02"],
    ["Ada Demir", "2026-03-02"],
    ["Deniz Kaya", "2026-03-02"],
  ];

  return (
    <>
      <DataTable
        name="members"
        keyColumn="member_id"
        columns={[...(hasKey ? ["member_id"] : []), "full_name", "joined_on"]}
        rows={rows.map((row, index) => (hasKey ? [String(index + 1), ...row] : row))}
        isActive={(row, column) => (hasKey ? column === "member_id" : row !== 1)}
      />
      <Button variant="outline" className="mt-2" onClick={() => setHasKey(!hasKey)}>
        {hasKey ? t("remove") : t("add")}
      </Button>
    </>
  );
}

const CUSTOMERS = { Ada: "1", Deniz: "2", Mert: "3" } as const;
type Customer = keyof typeof CUSTOMERS;
const CUSTOMER_NAMES = Object.keys(CUSTOMERS) as Customer[];
const ORDERS = [
  ["101", "1", "2026-05-04"],
  ["102", "2", "2026-05-06"],
  ["103", "1", "2026-05-09"],
] as const;

export function LinkedRowsVisual() {
  const t = useTranslations("academy.visuals.linkedRows");
  const [name, setName] = useState<Customer>("Ada");
  const id = CUSTOMERS[name];

  return (
    <>
      <Choices
        label={t("label")}
        options={CUSTOMER_NAMES}
        value={name}
        nameOf={(option) => option}
        onChange={setName}
      />
      <div className="grid gap-2">
        <DataTable
          name="customers"
          keyColumn="id"
          columns={["id", "full_name"]}
          rows={CUSTOMER_NAMES.map((customer) => [CUSTOMERS[customer], customer])}
          isActive={(row) => CUSTOMER_NAMES[row] === name}
        />
        <DataTable
          name="orders"
          columns={["id", "customer_id", "ordered_on"]}
          rows={ORDERS}
          isActive={(row) => ORDERS[row]?.[1] === id}
        />
      </div>
      <VisualNote>
        {t("note", { name, count: ORDERS.filter(([, customerId]) => customerId === id).length })}
      </VisualNote>
    </>
  );
}
