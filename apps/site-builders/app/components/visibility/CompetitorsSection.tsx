import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import type { CompetitorsSectionProps, VisibilityActionResult } from "../../types/visibility";
import { formatNumber } from "../../utils/format";
import { Banner, Button, Field, Section } from "../ui";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function CompetitorsSection({ competitors, ownMentions, storeHost, fetcher }: CompetitorsSectionProps) {
  const addCompetitor = useFetcher<VisibilityActionResult>();
  const finder = useFetcher<VisibilityActionResult>();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (addCompetitor.data?.kind === "done") {
      form.current?.reset();
    }
  }, [addCompetitor.data]);

  const found = finder.data?.kind === "competitors" ? finder.data : null;
  const tracked = new Set(competitors.map((competitor) => competitor.name.toLowerCase()));
  const suggested = (found?.competitors ?? []).filter((candidate) => !tracked.has(candidate.name.toLowerCase()));

  return (
    <Section
      title="Competitors"
      description={`Notra counts how often answers from the last ${NOTRA_REPORT_DAYS} days name these brands, so you can compare them with your site.`}
    >
      {competitors.length > 0 ? (
        <table className="table">
          <thead>
            <tr>
              <th>Brand</th>
              <th>Website</th>
              <th className="numeric">Named in answers</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Your site</strong>
              </td>
              <td>{storeHost}</td>
              <td className="numeric">{formatNumber(ownMentions)}</td>
              <td />
            </tr>
            {competitors.map((competitor) => (
              <tr key={competitor.id}>
                <td>{competitor.name}</td>
                <td>{competitor.domain ?? ""}</td>
                <td className="numeric">{formatNumber(competitor.mentions)}</td>
                <td>
                  <VisibilityActionButton
                    variant="tertiary"
                    tone="critical"
                    command={{ intent: "remove-competitor", name: competitor.name }}
                    fetcher={fetcher}
                  >
                    Remove
                  </VisibilityActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {addCompetitor.data?.kind === "error" ? <Banner tone="critical">{addCompetitor.data.error}</Banner> : null}
      {addCompetitor.data?.kind === "done" ? <Banner tone="success">{addCompetitor.data.notice}</Banner> : null}
      <addCompetitor.Form method="post" ref={form}>
        <input type="hidden" name="intent" value="add-competitor" />
        <div className="grid-form">
          <Field label="Brand name" name="name" required />
          <Field label="Website (optional)" name="domain" placeholder="example.com" />
          <Button type="submit" loading={addCompetitor.state !== "idle"}>
            Add competitor
          </Button>
        </div>
      </addCompetitor.Form>
      <div className="row">
        <VisibilityActionButton command={{ intent: "suggest-competitors" }} fetcher={finder}>
          Find competitors for me
        </VisibilityActionButton>
      </div>
      {finder.data?.kind === "error" ? <Banner tone="critical">{finder.data.error}</Banner> : null}
      {found?.competitors.length === 0 ? <p>{found.notice}</p> : null}
      {suggested.length > 0 ? (
        <table className="table">
          <thead>
            <tr>
              <th>Suggested competitor</th>
              <th>Website</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {suggested.map((candidate) => (
              <tr key={candidate.name}>
                <td>
                  <div>{candidate.name}</div>
                  {candidate.description ? <div className="muted">{candidate.description}</div> : null}
                </td>
                <td>{candidate.domain ?? ""}</td>
                <td>
                  <VisibilityActionButton
                    command={{ intent: "add-competitor", name: candidate.name, domain: candidate.domain ?? "" }}
                    fetcher={fetcher}
                  >
                    Track
                  </VisibilityActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </Section>
  );
}
