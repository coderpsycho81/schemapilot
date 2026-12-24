"use client";

import { CircleHelp } from "lucide-react";
import { Popover } from "radix-ui";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/i18n/messages";
import { cn } from "@/lib/utils";
import { useEditorMode } from "./editor-mode";

type Term = keyof Messages["terms"];

/** Explains a database term in beginner mode, and stays out of the way in advanced mode. */
export function Explain({ term, className }: { term: Term; className?: string }) {
  const t = useTranslations("terms");
  const editor = useTranslations("mode");
  const { mode } = useEditorMode();
  if (mode === "advanced") return null;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={editor("explain", { term: t(`${term}.name`) })}
          className={cn("size-6 text-route pointer-coarse:size-9", className)}
        >
          <CircleHelp aria-hidden />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          collisionPadding={12}
          sideOffset={4}
          aria-label={t(`${term}.name`)}
          className="z-50 max-w-72 animate-popover rounded-lg border bg-popover p-3 text-[13px] leading-relaxed text-popover-foreground shadow-lg"
        >
          <p className="font-semibold">{t(`${term}.name`)}</p>
          <p className="mt-1 text-pretty">{t(`${term}.body`)}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
