"use client";

import { useState } from "react";
import { routeEnd, routeLine, type RoutePoint } from "@/features/editor/canvas/route-path";
import { cn } from "@/lib/utils";

const TABLE_WIDTH = 210;
const HEADER_HEIGHT = 32;
const ROW_HEIGHT = 28;

interface PreviewColumn {
  name: string;
  type: string;
  isKey?: boolean;
}

interface PreviewTable {
  x: number;
  y: number;
  columns: PreviewColumn[];
}

const TABLES = {
  order_items: {
    x: 0,
    y: 0,
    columns: [
      { name: "order_id", type: "bigint", isKey: true },
      { name: "product_id", type: "bigint", isKey: true },
      { name: "quantity", type: "integer" },
    ],
  },
  orders: {
    x: 300,
    y: 82,
    columns: [
      { name: "id", type: "bigint", isKey: true },
      { name: "customer_id", type: "bigint" },
      { name: "status", type: "varchar" },
      { name: "placed_at", type: "timestamp" },
    ],
  },
  customers: {
    x: 24,
    y: 212,
    columns: [
      { name: "id", type: "bigint", isKey: true },
      { name: "email", type: "varchar" },
      { name: "created_at", type: "timestamp" },
    ],
  },
} satisfies Record<string, PreviewTable>;

type TableName = keyof typeof TABLES;

interface Route {
  id: string;
  left: { table: TableName; column: string };
  right: { table: TableName; column: string };
  manySide: "left" | "right";
}

const ROUTES: Route[] = [
  {
    id: "order-items",
    left: { table: "order_items", column: "order_id" },
    right: { table: "orders", column: "id" },
    manySide: "left",
  },
  {
    id: "customer-orders",
    left: { table: "customers", column: "id" },
    right: { table: "orders", column: "customer_id" },
    manySide: "right",
  },
];

function rowCenter(tableName: TableName, columnName: string): number {
  const table: PreviewTable = TABLES[tableName];
  const index = table.columns.findIndex((column) => column.name === columnName);
  return table.y + HEADER_HEIGHT + ROW_HEIGHT * (index + 0.5);
}

function routePath({ left, right, manySide }: Route): string {
  const start: RoutePoint = {
    x: TABLES[left.table].x + TABLE_WIDTH,
    y: rowCenter(left.table, left.column),
    side: "right",
  };
  const end: RoutePoint = { x: TABLES[right.table].x, y: rowCenter(right.table, right.column), side: "left" };
  return [
    routeLine(start, end).path,
    routeEnd(start, manySide === "left" ? "many" : "one"),
    routeEnd(end, manySide === "right" ? "many" : "one"),
  ].join("");
}

function isEndpoint(route: Route, table: TableName, column: string): boolean {
  return [route.left, route.right].some((end) => end.table === table && end.column === column);
}

export function SchemaPreview({ label }: { label: string }) {
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  const activeRoute = ROUTES.find((route) => route.id === activeRouteId);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="-1 -1 512 330"
      className="w-full font-mono text-[12px]"
      onPointerLeave={() => setActiveRouteId(null)}
    >
      {(Object.keys(TABLES) as TableName[]).map((name) => {
        const table: PreviewTable = TABLES[name];
        const height = HEADER_HEIGHT + ROW_HEIGHT * table.columns.length;
        return (
          <g key={name} transform={`translate(${table.x} ${table.y})`}>
            <rect width={TABLE_WIDTH} height={height} rx="8" className="fill-card stroke-border" />
            <path d={`M0 ${HEADER_HEIGHT}H${TABLE_WIDTH}`} className="stroke-border" />
            <text x="12" y="21" className="fill-foreground font-medium">
              {name}
            </text>
            {table.columns.map((column, index) => {
              const route = ROUTES.find((candidate) => isEndpoint(candidate, name, column.name));
              const isActive = activeRoute !== undefined && isEndpoint(activeRoute, name, column.name);
              return (
                <g
                  key={column.name}
                  transform={`translate(0 ${HEADER_HEIGHT + ROW_HEIGHT * index})`}
                  onPointerEnter={() => setActiveRouteId(route?.id ?? null)}
                  className={cn("transition-opacity", activeRoute && !isActive && "opacity-45")}
                >
                  <rect
                    x="1"
                    width={TABLE_WIDTH - 2}
                    height={ROW_HEIGHT - 1}
                    className={cn("transition-colors", isActive ? "fill-accent" : "fill-transparent")}
                  />
                  {column.isKey && <circle cx="15" cy="14" r="3" className="fill-key" />}
                  <text x="26" y="18" className="fill-foreground">
                    {column.name}
                  </text>
                  <text x={TABLE_WIDTH - 12} y="18" textAnchor="end" className="fill-muted-foreground">
                    {column.type}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
      {ROUTES.map((route) => {
        const path = routePath(route);
        const isActive = route.id === activeRouteId;
        return (
          <g key={route.id} fill="none" onPointerEnter={() => setActiveRouteId(route.id)}>
            <path d={path} stroke="transparent" strokeWidth="16" />
            <path
              d={path}
              strokeWidth={isActive ? 2 : 1.5}
              className={cn("transition-colors", isActive ? "stroke-primary" : "stroke-route")}
            />
          </g>
        );
      })}
    </svg>
  );
}
