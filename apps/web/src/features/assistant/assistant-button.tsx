"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useAssistantAvailable } from "./assistant-client";
import { AssistantDialog } from "./assistant-dialog";

/** Opens the assistant. Nothing is shown when no assistant is set up. */
export function AssistantButton({ onApplied }: { onApplied?: (() => void) | undefined }) {
  const t = useTranslations("assistant");
  const isAvailable = useAssistantAvailable();
  const [isOpen, setIsOpen] = useState(false);
  if (!isAvailable) return null;

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <Sparkles aria-hidden />
        {t("open")}
      </Button>
      {isOpen && <AssistantDialog onClose={() => setIsOpen(false)} onApplied={onApplied} />}
    </>
  );
}
