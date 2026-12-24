"use client";

import { useTranslations } from "use-intl";
import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errors.unexpected");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage
      title={t("title")}
      description={t("description")}
      action={<Button onClick={reset}>{t("action")}</Button>}
    />
  );
}
