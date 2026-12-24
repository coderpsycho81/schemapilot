"use client";

import Link from "next/link";
import { useTranslations } from "use-intl";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("errors.notFound");

  return (
    <MessagePage
      title={t("title")}
      description={t("description")}
      action={
        <Button asChild>
          <Link href="/">{t("action")}</Link>
        </Button>
      }
    />
  );
}
