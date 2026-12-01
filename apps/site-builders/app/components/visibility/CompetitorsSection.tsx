import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import { useFetcher } from "react-router";
import { useResetOnDone } from "../../hooks/use-reset-on-done";
import type { CompetitorsSectionProps, VisibilityActionResult } from "../../types/visibility";
import { formatNumber } from "../../utils/format";
import { Banner, Button, Field, Section } from "../ui";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function CompetitorsSection({ competitors, ownMentions, storeHost }: CompetitorsSectionProps) {
  const fetcher = useFetcher<VisibilityActionResult>();
  const finder = useFetcher<VisibilityActionResult>();
  const form = useResetOnDone(fetcher, "add-competitor");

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
      {fetcher.data?.kind === "error" ? <Banner tone="critical">{fetcher.data.error}</Banner> : null}
      {fetcher.data?.kind === "done" ? <Banner tone="success">{fetcher.data.notice}</Banner> : null}
      <fetcher.Form method="post" ref={form}>
        <input type="hidden" name="intent" value="add-competitor" />
        <div className="grid-form">
          <Field label="Brand name" name="name" required />
          <Field label="Website (optional)" name="domain" placeholder="example.com" />
          <Button type="submit" loading={fetcher.state !== "idle"}>
            Add competitor
          </Button>
        </div>
      </fetcher.Form>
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
