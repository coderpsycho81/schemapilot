import type { SchemaDocument } from "@schemapilot/schema-core";
import { useEffect, useState } from "react";
import { useEditor } from "./editor-context";

/** Short enough to feel immediate, and longer than the gap between two keystrokes. */
const SETTLE_DELAY_MS = 150;

/** The design after a pause in editing, for views that are costly to update on every keystroke. */
export function useSettledDocument(): SchemaDocument {
  const document = useEditor((state) => state.document);
  const [settled, setSettled] = useState(document);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(document), SETTLE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [document]);

  return settled;
}
