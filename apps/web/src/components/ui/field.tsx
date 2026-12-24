"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const CONTROL_CLASSES =
  "h-8 w-full min-w-0 rounded-md border bg-background px-2 text-[13px] transition-colors hover:border-route focus-visible:-outline-offset-1 disabled:opacity-60 aria-invalid:border-danger pointer-coarse:h-11 pointer-coarse:text-base";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input autoComplete="off" spellCheck={false} className={cn(CONTROL_CLASSES, className)} {...props} />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      autoComplete="off"
      spellCheck={false}
      className={cn(CONTROL_CLASSES, "h-auto resize-y py-1.5 pointer-coarse:h-auto", className)}
      {...props}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(CONTROL_CLASSES, "cursor-pointer px-1.5", className)} {...props} />;
}

export function Field({
  label,
  hint,
  help,
  children,
}: {
  label: string;
  hint?: string;
  /** Shown beside the label, such as an explanation. */
  help?: ReactNode;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex min-h-5 items-center gap-1">
        <label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </label>
        {help}
      </div>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Checkbox({
  label,
  help,
  ...props
}: { label: string; help?: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="flex items-center gap-1">
      <label className="flex min-h-7 cursor-pointer items-center gap-2 text-[13px] has-disabled:cursor-default has-disabled:text-muted-foreground pointer-coarse:min-h-11">
        <input type="checkbox" className="size-4 shrink-0 accent-primary" {...props} />
        {label}
      </label>
      {help}
    </div>
  );
}

interface NumberInputProps extends Omit<ComponentProps<"input">, "value" | "onChange" | "type"> {
  value: number;
  min: number;
  max: number;
  onValueChange: (value: number) => void;
}

/** Reports only whole numbers within range, and shows the last valid value again on blur. */
export function NumberInput({ value, min, max, onValueChange, onBlur, ...props }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isValid = (text: string) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;

  return (
    <Input
      inputMode="numeric"
      value={draft ?? value}
      aria-invalid={draft !== null && !isValid(draft)}
      onChange={({ target }) => {
        setDraft(target.value);
        if (isValid(target.value)) onValueChange(Number(target.value));
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
      {...props}
    />
  );
}
