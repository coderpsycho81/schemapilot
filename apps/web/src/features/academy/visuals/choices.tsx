"use client";

import { Button } from "@/components/ui/button";

interface ChoicesProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  nameOf: (option: T) => string;
  onChange: (option: T) => void;
}

export function Choices<T extends string>({ label, options, value, nameOf, onChange }: ChoicesProps<T>) {
  return (
    <div role="group" aria-label={label} className="mb-3 flex flex-wrap gap-1.5">
      {options.map((option) => (
        <Button
          key={option}
          variant="outline"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="h-7 px-2 text-xs aria-pressed:border-primary aria-pressed:bg-primary/12"
        >
          {nameOf(option)}
        </Button>
      ))}
    </div>
  );
}
