import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

interface MessagePageProps {
  title: string;
  description: string;
  action: ReactNode;
}

export function MessagePage({ title, description, action }: MessagePageProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <title>{title}</title>
      <SiteHeader />
      <main id="content" className="grid flex-1 place-items-center p-6">
        <div className="max-w-sm">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 mb-5 text-sm text-muted-foreground">{description}</p>
          {action}
        </div>
      </main>
    </div>
  );
}
