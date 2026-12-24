"use client";

import { findTable, moveTables, type ForeignKey, type Position, type Table } from "@schemapilot/schema-core";
import {
  Background,
  ReactFlow,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from "@xyflow/react";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useEditor, useEditorStore } from "../editor-context";
import { NO_SELECTION, type Selection } from "../editor-store";
import { useAddTable } from "../use-add-table";
import { CanvasControls } from "./canvas-controls";
import { GRID_SIZE, tableHeight, TABLE_WIDTH } from "./geometry";
import { laneOffset } from "./relationship-route";
import { RelationshipEdge, type RelationshipEdgeType } from "./relationship-edge";
import { SOURCE_HANDLE_ID, TableNode, TARGET_HANDLE_ID, type TableNodeType } from "./table-node";
import { FIT_VIEW_OPTIONS } from "./view-options";

const NODE_TYPES = { table: TableNode };
const EDGE_TYPES = { relationship: RelationshipEdge };
const SNAP_GRID: [number, number] = [GRID_SIZE, GRID_SIZE];
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2;
const REVEAL_DURATION_MS = 200;
const NO_DATA: Record<string, never> = {};

/**
 * The canvas skips tables and lines whose object is the same as before. Tables and foreign keys never
 * change in place, so the last object made for each one can be used again until something differs.
 */
const nodeCache = new WeakMap<Table, TableNodeType>();
const edgeCache = new WeakMap<ForeignKey, RelationshipEdgeType>();

function toNode(table: Table, position: Position, selected: boolean, ariaLabel: string): TableNodeType {
  const cached = nodeCache.get(table);
  if (
    cached?.position.x === position.x &&
    cached.position.y === position.y &&
    cached.selected === selected &&
    cached.ariaLabel === ariaLabel
  ) {
    return cached;
  }
  const size = { width: TABLE_WIDTH, height: tableHeight(table) };
  const node: TableNodeType = {
    id: table.id,
    type: "table",
    position,
    data: NO_DATA,
    selected,
    ariaLabel,
    measured: size,
    ...size,
  };
  nodeCache.set(table, node);
  return node;
}

function toEdge(
  key: ForeignKey,
  childId: string,
  lane: number,
  selected: boolean,
  ariaLabel: string,
): RelationshipEdgeType {
  const cached = edgeCache.get(key);
  if (
    cached?.target === childId &&
    cached.data?.laneOffset === lane &&
    cached.selected === selected &&
    cached.ariaLabel === ariaLabel
  ) {
    return cached;
  }
  const edge: RelationshipEdgeType = {
    id: key.id,
    type: "relationship",
    source: key.targetTableId,
    target: childId,
    sourceHandle: SOURCE_HANDLE_ID,
    targetHandle: TARGET_HANDLE_ID,
    data: { laneOffset: lane },
    selected,
    ariaLabel,
  };
  edgeCache.set(key, edge);
  return edge;
}

export function SchemaCanvas() {
  const t = useTranslations("editor.canvas");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const selection = useEditor((state) => state.selection);
  const [dragged, setDragged] = useState<Record<string, Position>>({});

  const nodes = useMemo(() => {
    const selectedIds = new Set(selection.kind === "tables" ? selection.tableIds : []);
    return document.tables.map((table) =>
      toNode(
        table,
        dragged[table.id] ?? document.layout[table.id] ?? { x: 0, y: 0 },
        selectedIds.has(table.id),
        t("tableLabel", { name: table.name }),
      ),
    );
  }, [document, dragged, selection, t]);

  const edges = useMemo(() => {
    const names = new Map(document.tables.map(({ id, name }) => [id, name]));
    const selectedId = selection.kind === "relationship" ? selection.foreignKeyId : null;
    return document.tables
      .flatMap((child) => child.foreignKeys.map((key) => ({ child, key })))
      .map(({ child, key }, index) =>
        toEdge(
          key,
          child.id,
          laneOffset(index),
          key.id === selectedId,
          t("relationshipLabel", { parent: names.get(key.targetTableId) ?? "", child: child.name }),
        ),
      );
  }, [document, selection, t]);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<TableNodeType>) => {
      const moves = changes.getByType("position");
      const inProgress = moves.filter((move) => move.dragging && move.position);
      const finished = moves.filter((move) => !move.dragging);

      if (inProgress.length > 0) {
        setDragged((current) => ({
          ...current,
          ...Object.fromEntries(inProgress.map(({ id, position }) => [id, position as Position])),
        }));
      }
      if (finished.length > 0) {
        const positions = Object.fromEntries(
          finished.flatMap(({ id, position }) => (position ? [[id, { x: position.x, y: position.y }]] : [])),
        );
        store.getState().edit((current) => moveTables(current, positions));
        setDragged({});
      }

      const selections = changes.getByType("select");
      if (selections.length === 0) return;
      const { selection: current, select } = store.getState();
      const selectedIds = new Set(current.kind === "tables" ? current.tableIds : []);
      for (const { id, selected } of selections) {
        if (selected) selectedIds.add(id);
        else selectedIds.delete(id);
      }
      if (selectedIds.size > 0) select({ kind: "tables", tableIds: [...selectedIds] });
      else if (current.kind === "tables") select(NO_SELECTION);
    },
    [store],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<RelationshipEdgeType>) => {
      for (const { id, selected } of changes.getByType("select")) {
        const { document: current, selection: previous, select } = store.getState();
        const child = current.tables.find((table) => table.foreignKeys.some((key) => key.id === id));
        const next: Selection =
          selected && child ? { kind: "relationship", tableId: child.id, foreignKeyId: id } : NO_SELECTION;
        if (selected || (previous.kind === "relationship" && previous.foreignKeyId === id)) select(next);
      }
    },
    [store],
  );

  const onConnect = useCallback(
    ({ source, target }: Connection) =>
      store.getState().openRelationshipDialog({ parentTableId: source, childTableId: target }),
    [store],
  );

  const ariaLabelConfig = useMemo(
    () => ({
      "node.a11yDescription.default": t("tableHelp"),
      "node.a11yDescription.keyboardDisabled": t("tableHelp"),
      "node.a11yDescription.ariaLiveMessage": ({ x, y }: { x: number; y: number }) => t("moved", { x, y }),
      "edge.a11yDescription.default": t("relationshipHelp"),
      "handle.ariaLabel": t("connect"),
    }),
    [t],
  );

  return (
    <div className="relative h-full bg-canvas">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onEdgeMouseEnter={(_, edge) => store.getState().hoverRelationship(edge.id)}
        onEdgeMouseLeave={() => store.getState().hoverRelationship(null)}
        ariaLabelConfig={ariaLabelConfig}
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        elevateEdgesOnSelect={false}
        snapToGrid
        snapGrid={SNAP_GRID}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
      >
        <Background gap={GRID_SIZE} />
      </ReactFlow>
      <RevealTable />
      <CanvasControls />
      {document.tables.length === 0 && <EmptyCanvas />}
    </div>
  );
}

/** Scrolls to a table that was created or chosen outside the canvas. */
function RevealTable() {
  const request = useEditor((state) => state.revealRequest);
  const store = useEditorStore();
  const { setCenter, getZoom } = useReactFlow();

  useEffect(() => {
    if (!request) return;
    const { document } = store.getState();
    const table = findTable(document, request.tableId);
    const position = document.layout[request.tableId];
    if (!table || !position) return;
    void setCenter(position.x + TABLE_WIDTH / 2, position.y + tableHeight(table) / 2, {
      zoom: getZoom(),
      duration: REVEAL_DURATION_MS,
    });
  }, [getZoom, request, setCenter, store]);

  return null;
}

function EmptyCanvas() {
  const t = useTranslations("editor");
  const addTable = useAddTable();

  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
      <div className="pointer-events-auto max-w-xs rounded-lg border bg-card p-5">
        <p className="font-semibold">{t("empty.diagram.title")}</p>
        <p className="mt-1 mb-4 text-[13px] leading-relaxed text-pretty text-muted-foreground">
          {t("empty.diagram.description")}
        </p>
        <Button data-guide="add-table" onClick={() => addTable()}>
          <Plus aria-hidden />
          {t("addTable")}
        </Button>
      </div>
    </div>
  );
}
