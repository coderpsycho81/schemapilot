import type { Dialect } from "@schemapilot/schema-core";
import type { DialectAdapter } from "./dialect";
import { mysql } from "./mysql";
import { postgresql } from "./postgresql";
import { sqlite } from "./sqlite";

export const ADAPTERS: Record<Dialect, DialectAdapter> = { postgresql, mysql, sqlite };
