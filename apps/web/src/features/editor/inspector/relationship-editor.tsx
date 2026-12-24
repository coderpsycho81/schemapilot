"use client";

import {
  createId,
  findTable,
  foreignKeyCardinality,
  isBareJunction,
  isForeignKeyOptional,
  isKeyedByForeignKey,
  junctionSides,
  REFERENTIAL_ACTIONS,
  setCardinality,
  updateForeignKey,
  type Cardinality,
  type ForeignKey,
  type ReferentialAction,
  type Table,
} from "@schemapilot/schema-core";
import { Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { CardinalityOptions } from "../cardinality-options";
import { deleteSelection } from "../delete-selection";
import { useEditor, useEditorStore } from "../editor-context";
import { useEditorMode } from "../editor-mode";
import { InspectorSection } from "./inspector-section";
import { IssueList } from "./issue-list";

export function RelationshipEditor({ table, foreignKey }: { table: Table; foreignKey: ForeignKey }) {
  const t = useTranslations("inspector.relationship");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const { shows } = useEditorMode();
  const sides = junctionSides(table);
  const parent = findTable(document, sides ? sides[0].targetTableId : foreignKey.targetTableId);
  const child = sides ? findTable(document, sides[1].targetTableId) : table;
  const target = findTable(document, foreignKey.targetTableId);
  if (!parent || !child || !target) return null;

  const isKeyed = !sides && isKeyedByForeignKey(table, foreignKey);
  const isLocked = sides !== null && !isBareJunction(table);

  function disabledOptions(): Cardinality[] {
    if (isLocked) return ["oneToOne", "oneToMany"];
    const disabled: Cardinality[] = [];
    if (isKeyed) disabled.push("oneToMany");
    if (!sides && child?.primaryKey.length === 0) disabled.push("manyToMany");
    return disabled;
  }

  function changeCardinality(cardinality: Cardinality) {
    const newId = createId();
    const { edit, select } = store.getState();
    edit((current) => setCardinality(current, table.id, foreignKey.id, cardinality, newId));

    const next = store.getState().document;
    const junction = findTable(next, newId);
    const [firstSide] = junction?.foreignKeys ?? [];
    if (junction && firstSide) {
      select({ kind: "relationship", tableId: junction.id, foreignKeyId: firstSide.id });
      return;
    }
    const owner = next.tables.find((candidate) => candidate.foreignKeys.some((key) => key.id === newId));
    if (owner) select({ kind: "relationship", tableId: owner.id, foreignKeyId: newId });
  }

  const canSetNull = isForeignKeyOptional(table, foreignKey);

  function actionField(event: "onDelete" | "onUpdate") {
    return (
      <Field label={t(event, { parent: target?.name ?? "" })}>
        {(id) => (
          <Select
            id={id}
            data-guide={event}
            value={foreignKey[event]}
            onChange={({ target: select }) =>
              store.getState().edit((current) =>
                updateForeignKey(current, table.id, foreignKey.id, {
                  [event]: select.value as ReferentialAction,
                }),
              )
            }
          >
            {REFERENTIAL_ACTIONS.map((action) => (
              <option
                key={action}
                value={action}
                disabled={action === "setNull" && !canSetNull && foreignKey[event] !== action}
              >
                {t(`actions.${action}`, { child: table.name })}
              </option>
            ))}
          </Select>
        )}
      </Field>
    );
  }

  return (
    <>
      <div className="grid gap-3 px-3 pb-3">
        <IssueList table={table} foreignKeyId={foreignKey.id} />
        <CardinalityOptions
          legend={t("kind")}
          value={sides ? "manyToMany" : foreignKeyCardinality(table, foreignKey)}
          parentName={parent.name}
          childName={child.name}
          disabledOptions={disabledOptions()}
          onChange={changeCardinality}
        />
        {isKeyed && <p className="text-xs text-muted-foreground">{t("keyedHint")}</p>}
        {isLocked && (
          <p className="text-xs text-muted-foreground">{t("junctionHint", { junction: table.name })}</p>
        )}
      </div>
      <InspectorSection title={`${target.name} → ${table.name}`}>
        <div className="grid gap-3">
          {actionField("onDelete")}
          {(shows("keyChanges") || foreignKey.onUpdate !== "noAction") && actionField("onUpdate")}
          {!canSetNull && <p className="text-xs text-muted-foreground">{t("setNullHint")}</p>}
        </div>
      </InspectorSection>
      <div className="border-t p-3">
        <Button variant="danger" className="w-full" onClick={() => deleteSelection(store)}>
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          {isBareJunction(table) ? t("deleteJunctionHint", { junction: table.name }) : t("deleteHint")}
        </p>
      </div>
    </>
  );
}
