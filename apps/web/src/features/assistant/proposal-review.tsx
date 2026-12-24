import type { SchemaDocument, SchemaProposal } from "@schemapilot/schema-core";
import { useTranslations } from "use-intl";
import { DesignTables } from "@/features/editor/design-tables";

interface ProposalReviewProps {
  proposal: SchemaProposal;
  /** The tables exactly as they would be added. */
  design: SchemaDocument;
}

export function ProposalReview({ proposal, design }: ProposalReviewProps) {
  const t = useTranslations("assistant");

  return (
    <div className="grid gap-4 text-[13px] leading-relaxed">
      <p className="text-pretty">{proposal.summary}</p>
      {proposal.decisions.length > 0 && (
        <section>
          <h3 className="font-semibold">{t("decisions")}</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-pretty text-muted-foreground">
            {proposal.decisions.map((decision, index) => (
              <li key={index}>{decision}</li>
            ))}
          </ul>
        </section>
      )}
      <DesignTables design={design} />
    </div>
  );
}
