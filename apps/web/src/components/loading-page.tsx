"use client";

import { useTranslations } from "use-intl";

export function LoadingPage() {
  const t = useTranslations("common");

  return (
    <main id="content" className="grid h-dvh place-items-center">
      <p role="status" className="text-[13px] text-muted-foreground">
        {t("loading")}
      </p>
    </main>
  );
}
