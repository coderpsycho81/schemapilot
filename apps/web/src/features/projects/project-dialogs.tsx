"use client";

import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";

interface ProjectDialogProps {
  name: string;
  onClose: () => void;
}

export function RenameProjectDialog({
  name,
  onClose,
  onRename,
}: ProjectDialogProps & { onRename: (name: string) => void }) {
  const t = useTranslations("projects");
  const common = useTranslations("common");
  const [draft, setDraft] = useState(name);
  const nextName = draft.trim();

  return (
    <Dialog open onClose={onClose} title={t("renameTitle")}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (nextName) onRename(nextName);
        }}
      >
        <Field label={t("nameLabel")}>
          {(id) => (
            <Input id={id} autoFocus value={draft} onChange={({ target }) => setDraft(target.value)} />
          )}
        </Field>
        <DialogActions>
          <Button variant="outline" onClick={onClose}>
            {common("cancel")}
          </Button>
          <Button type="submit" disabled={!nextName}>
            {t("renameAction")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function DeleteProjectDialog({
  name,
  onClose,
  onDelete,
}: ProjectDialogProps & { onDelete: () => void }) {
  const t = useTranslations("projects");
  const common = useTranslations("common");

  return (
    <Dialog open onClose={onClose} title={t("deleteTitle", { name })} description={t("deleteDescription")}>
      <DialogActions>
        <Button variant="outline" autoFocus onClick={onClose}>
          {common("cancel")}
        </Button>
        <Button variant="danger" onClick={onDelete}>
          {t("deleteAction")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
