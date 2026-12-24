import { useTranslations } from "use-intl";

const PROFILES = [
  { name: "GitHub", url: "https://github.com/coderpsycho81" },
  { name: "LinkedIn", url: "https://www.linkedin.com/in/abd%C3%BClkerimboztepe/" },
];

export function SiteFooter() {
  const t = useTranslations("footer");

  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-5 py-3 text-sm text-muted-foreground sm:px-8">
      <p>
        {t.rich("presentedBy", {
          author: (name) => <strong className="font-semibold text-foreground">{name}</strong>,
        })}
      </p>
      <nav aria-label={t("profilesLabel")} className="flex gap-5">
        {PROFILES.map(({ name, url }) => (
          <a
            key={name}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm py-1 underline-offset-4 transition-colors hover:text-foreground hover:underline pointer-coarse:py-2.5"
          >
            {name}
          </a>
        ))}
      </nav>
    </footer>
  );
}
