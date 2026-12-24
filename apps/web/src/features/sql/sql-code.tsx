"use client";

import { MySQL, PostgreSQL, sql, SQLDialect, SQLite } from "@codemirror/lang-sql";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { Dialect } from "@schemapilot/schema-core";
import { RESERVED_WORDS } from "@schemapilot/sql-engine";
import { useEffect, useEffectEvent, useRef } from "react";
import { findTextChange } from "./text-change";

/** Words that generated SQL uses as keywords although they are not reserved. */
const UNRESERVED_KEYWORDS =
  "action always auto_increment autoincrement cascade comment enum generated identity index pragma restrict type";
const KEYWORDS = [...RESERVED_WORDS, UNRESERVED_KEYWORDS].join(" ");

/** The default word lists would highlight ordinary column names such as `id`. */
function withKeywords(dialect: SQLDialect): SQLDialect {
  return SQLDialect.define({ ...dialect.spec, keywords: KEYWORDS });
}

const LANGUAGES: Record<Dialect, SQLDialect> = {
  postgresql: withKeywords(PostgreSQL),
  mysql: withKeywords(MySQL),
  sqlite: withKeywords(SQLite),
};

const highlighting = HighlightStyle.define([
  { tag: [tags.keyword, tags.null], color: "var(--primary)" },
  { tag: [tags.typeName, tags.standard(tags.name)], color: "var(--syntax-type)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--syntax-text)" },
  { tag: [tags.number, tags.bool], color: "var(--key)" },
  { tag: tags.comment, color: "var(--muted-foreground)", fontStyle: "italic" },
]);

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "12.5px" },
  "&.cm-focused": { outline: "2px solid var(--ring)", outlineOffset: "-2px" },
  ".cm-scroller": { fontFamily: "var(--font-plex-mono), ui-monospace, monospace", lineHeight: "1.6" },
  ".cm-gutters": { background: "transparent", border: "none", color: "var(--muted-foreground)" },
});

interface SqlCodeProps {
  value: string;
  dialect: Dialect;
  label: string;
  /** Makes the SQL editable and reports every change. */
  onChange?: (value: string) => void;
}

/** SQL with syntax highlighting. Only the visible lines are in the page. */
export default function SqlCode({ value, dialect, label, onChange }: SqlCodeProps) {
  const container = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const settings = useRef(new Compartment());
  const reportChange = useEffectEvent((next: string) => onChange?.(next));
  const isEditable = onChange !== undefined;

  useEffect(() => {
    if (!container.current) return;
    const editor = new EditorView({
      parent: container.current,
      extensions: [
        lineNumbers(),
        theme,
        syntaxHighlighting(highlighting),
        ...(isEditable
          ? [
              history(),
              keymap.of([...defaultKeymap, ...historyKeymap]),
              EditorView.updateListener.of((update) => {
                if (update.docChanged) reportChange(update.state.doc.toString());
              }),
            ]
          : [EditorState.readOnly.of(true), EditorView.editable.of(false)]),
        settings.current.of([]),
      ],
    });
    view.current = editor;
    return () => editor.destroy();
  }, [isEditable]);

  useEffect(() => {
    view.current?.dispatch({
      effects: settings.current.reconfigure([
        sql({ dialect: LANGUAGES[dialect] }),
        EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0" }),
      ]),
    });
  }, [dialect, label]);

  useEffect(() => {
    const editor = view.current;
    const change = editor && findTextChange(editor.state.doc.toString(), value);
    if (change) editor.dispatch({ changes: change });
  }, [value]);

  return <div ref={container} className="h-full min-h-0" />;
}
