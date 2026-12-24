import type { ReactNode } from "react";

interface InspectorSectionProps {
  title: string;
  help?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

export function InspectorSection({ title, help, action, children }: InspectorSectionProps) {
  return (
    <section className="border-t px-3 py-3">
      <div className="mb-1 flex min-h-8 items-center justify-between">
        <div className="flex min-w-0 items-center gap-1">
          <h3 className="truncate text-[13px] font-semibold">{title}</h3>
          {help}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
