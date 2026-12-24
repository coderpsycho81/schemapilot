"use client";

import { buildProposal, type SchemaDocument, type SchemaProposal } from "@schemapilot/schema-core";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { useEditorStore } from "@/features/editor/editor-context";
import { useAddDesign } from "@/features/editor/use-add-design";
import { requestProposal } from "./assistant-client";
import { MAX_DESCRIPTION_LENGTH, MIN_DESCRIPTION_LENGTH, type AssistantError } from "./contract";
import { ProposalReview } from "./proposal-review";

type Step =
  | { name: "describe"; error: AssistantError | null }
  | { name: "waiting" }
  | { name: "review"; proposal: SchemaProposal; design: SchemaDocument };

interface AssistantDialogProps {
  onClose: () => void;
  /** Runs after the proposal has been added to the design. */
  onApplied?: (() => void) | undefined;
}

/** Turns a description into a proposal, which changes the design only after it is accepted. */
export function AssistantDialog({ onClose, onApplied }: AssistantDialogProps) {
  const t = useTranslations("assistant");
  const locale = useLocale();
  const store = useEditorStore();
  const addDesign = useAddDesign();
  const [description, setDescription] = useState("");
  const [step, setStep] = useState<Step>({ name: "describe", error: null });
  const request = useRef<AbortController | null>(null);
  const length = description.trim().length;

  useEffect(() => () => request.current?.abort(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const controller = new AbortController();
    request.current = controller;
    setStep({ name: "waiting" });
    const result = await requestProposal(description.trim(), locale, controller.signal);
    if (controller.signal.aborted) return;
    if ("error" in result) {
      setStep({ name: "describe", error: result.error });
      return;
    }
    const takenNames = store.getState().document.tables.map((table) => table.name);
    const { proposal } = result;
    setStep({ name: "review", proposal, design: buildProposal(proposal, takenNames) });
  }

  function cancelRequest() {
    request.current?.abort();
    setStep({ name: "describe", error: null });
  }

  function apply(design: SchemaDocument) {
    addDesign(design);
    onClose();
    onApplied?.();
  }

  if (step.name === "review") {
    return (
      <Dialog open wide onClose={onClose} title={t("reviewTitle")} description={t("reviewHint")}>
        <ProposalReview proposal={step.proposal} design={step.design} />
        <DialogActions>
          <Button variant="outline" onClick={() => setStep({ name: "describe", error: null })}>
            {t("changeDescription")}
          </Button>
          <Button onClick={() => apply(step.design)}>{t("apply")}</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const isWaiting = step.name === "waiting";
  return (
    <Dialog open wide onClose={onClose} title={t("title")} description={t("description")}>
      <form onSubmit={(event) => void submit(event)}>
        <Field label={t("label")} hint={t("privacy")}>
          {(id) => (
            <Textarea
              id={id}
              rows={6}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder={t("placeholder")}
              value={description}
              readOnly={isWaiting}
              onChange={({ target }) => setDescription(target.value)}
            />
          )}
        </Field>
        <div role="status" className="mt-3 text-[13px] empty:hidden">
          {isWaiting && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
              {t("waiting")}
            </p>
          )}
          {step.name === "describe" && step.error && (
            <p className="text-danger">{t(`errors.${step.error}`)}</p>
          )}
        </div>
        <DialogActions>
          {isWaiting ? (
            <Button type="button" variant="outline" onClick={cancelRequest}>
              {t("cancel")}
            </Button>
          ) : (
            <Button type="submit" disabled={length < MIN_DESCRIPTION_LENGTH}>
              {t("submit")}
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}
