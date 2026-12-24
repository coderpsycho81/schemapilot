"use client";

import { useTranslations } from "use-intl";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export function StorageErrorPage() {
  const t = useTranslations();

  return (
    <MessagePage
      title={t("errors.unexpected.title")}
      description={t("projects.storageError")}
      action={<Button onClick={() => window.location.reload()}>{t("errors.unexpected.action")}</Button>}
    />
  );
}
