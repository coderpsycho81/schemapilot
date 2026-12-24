"use client";

import { useTranslations } from "use-intl";

/** Lets keyboard users jump past the header to the element with the id "content". */
export function SkipLink() {
  const t = useTranslations("common");

  return (
    <a
      href="#content"
      className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
    >
      {t("skipToContent")}
    </a>
  );
}
