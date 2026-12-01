import { NOTRA_REPORT_DAYS } from "@notra-ecommerce/core/policy";
import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import type { CompetitorsSectionProps, VisibilityActionResult } from "../../types/visibility";
import { formatNumber } from "../../utils/format";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function CompetitorsSection({ competitors, ownMentions, storeHost, fetcher }: CompetitorsSectionProps) {
  const addCompetitor = useFetcher<VisibilityActionResult>();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (addCompetitor.data?.kind === "done") {
      form.current?.reset();
    }
  }, [addCompetitor.data]);

  const finder = useFetcher<VisibilityActionResult>();
  const found = finder.data?.kind === "competitors" ? finder.data : null;
  const tracked = new Set(competitors.map((competitor) => competitor.name.toLowerCase()));
  const suggestedCompetitors = (found?.competitors ?? []).filter(
    (candidate) => !tracked.has(candidate.name.toLowerCase()),
  );

  return (
    <s-section heading="Competitors">
      <s-stack direction="block" gap="base">
        <s-paragraph>
          {`Notra counts how often answers from the last ${NOTRA_REPORT_DAYS} days name these brands, so you can compare them with your store.`}
        </s-paragraph>
        {competitors.length > 0 ? (
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Brand</s-table-header>
              <s-table-header>Website</s-table-header>
              <s-table-header format="numeric">Named in answers</s-table-header>
              <s-table-header />
            </s-table-header-row>
            <s-table-body>
              <s-table-row>
                <s-table-cell>
                  <s-text type="strong">Your store</s-text>
                </s-table-cell>
                <s-table-cell>{storeHost}</s-table-cell>
                <s-table-cell>{formatNumber(ownMentions)}</s-table-cell>
                <s-table-cell />
              </s-table-row>
              {competitors.map((competitor) => (
                <s-table-row key={competitor.id}>
                  <s-table-cell>{competitor.name}</s-table-cell>
                  <s-table-cell>{competitor.domain ?? ""}</s-table-cell>
                  <s-table-cell>{formatNumber(competitor.mentions)}</s-table-cell>
                  <s-table-cell>
                    <VisibilityActionButton
                      variant="tertiary"
                      tone="critical"
                      command={{ intent: "remove-competitor", name: competitor.name }}
                      fetcher={fetcher}
                    >
                      Remove
                    </VisibilityActionButton>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        ) : null}
        {addCompetitor.data?.kind === "error" ? <s-banner tone="critical">{addCompetitor.data.error}</s-banner> : null}
        {addCompetitor.data?.kind === "done" ? <s-banner tone="success">{addCompetitor.data.notice}</s-banner> : null}
        <addCompetitor.Form method="post" ref={form}>
          <input type="hidden" name="intent" value="add-competitor" />
          <s-grid gridTemplateColumns="1fr 1fr auto" gap="base" alignItems="end">
            <s-text-field label="Brand name" name="name" required />
            <s-text-field label="Website (optional)" name="domain" placeholder="example.com" />
            <s-button type="submit" {...(addCompetitor.state !== "idle" ? { loading: true } : {})}>
              Add competitor
            </s-button>
          </s-grid>
        </addCompetitor.Form>
        <s-stack direction="inline">
          <VisibilityActionButton command={{ intent: "suggest-competitors" }} fetcher={finder}>
            Find competitors for me
          </VisibilityActionButton>
        </s-stack>
        {finder.data?.kind === "error" ? <s-banner tone="critical">{finder.data.error}</s-banner> : null}
        {found?.competitors.length === 0 ? <s-paragraph>{found.notice}</s-paragraph> : null}
        {suggestedCompetitors.length > 0 ? (
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Suggested competitor</s-table-header>
              <s-table-header>Website</s-table-header>
              <s-table-header />
            </s-table-header-row>
            <s-table-body>
              {suggestedCompetitors.map((candidate) => (
                <s-table-row key={candidate.name}>
                  <s-table-cell>
                    <s-stack direction="block">
                      <s-text>{candidate.name}</s-text>
                      {candidate.description ? <s-text color="subdued">{candidate.description}</s-text> : null}
                    </s-stack>
                  </s-table-cell>
                  <s-table-cell>{candidate.domain ?? ""}</s-table-cell>
                  <s-table-cell>
                    <VisibilityActionButton
                      command={{
                        intent: "add-competitor",
                        name: candidate.name,
                        domain: candidate.domain ?? "",
                      }}
                      fetcher={fetcher}
                    >
                      Track
                    </VisibilityActionButton>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        ) : null}
      </s-stack>
    </s-section>
  );
}
