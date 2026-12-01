import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import type { ScanSectionProps } from "../../types/visibility";
import { formatDate, formatNumber, formatPercent } from "../../utils/format";
import { plural } from "../../utils/plural";
import { Badge, Section } from "../ui";

export function ScanSection({ scan, engines }: ScanSectionProps) {
  return (
    <>
      <Section title="Latest scan">
        {scan === null ? (
          <p>No scans yet. Add a few prompts, then run your first scan from the top of the page.</p>
        ) : scan.status === "running" ? (
          <p>
            <Badge tone="warning">Running</Badge>{" "}
            {`Started ${formatDate(scan.startedAt)}. ${
              scan.summary.plannedChecks === null
                ? `${plural(scan.summary.completedChecks, "answer", "answers")} collected.`
                : `${scan.summary.completedChecks} of ${scan.summary.plannedChecks} answers collected.`
            } This page updates on its own.`}
          </p>
        ) : scan.status === "failed" ? (
          <p>
            <Badge tone="critical">Failed</Badge>{" "}
            {`The last scan, ${formatDate(scan.startedAt)}, failed: ${scan.errorMessage ?? "unknown error"}`}
          </p>
        ) : (
          <p>
            <Badge tone="success">Done</Badge>{" "}
            {`Last scan finished ${formatDate(scan.finishedAt ?? scan.startedAt)}. ${scan.summary.mentionCount} of ${scan.summary.completedChecks} answers mentioned your site.`}
          </p>
        )}
        <p className="muted">
          A scan asks every tracked prompt on every engine your project uses, and uses AI credits from your Notra plan.
        </p>
      </Section>

      {engines.length > 0 ? (
        <Section title={`By assistant, last ${NOTRA_REPORT_DAYS} days`}>
          <table className="table">
            <thead>
              <tr>
                <th>Assistant</th>
                <th className="numeric">Answers</th>
                <th className="numeric">Mentioned you</th>
                <th className="numeric">Linked to your site</th>
                <th className="numeric">Average rank</th>
              </tr>
            </thead>
            <tbody>
              {engines.map((engine) => (
                <tr key={engine.engine}>
                  <td>{engine.label}</td>
                  <td className="numeric">{formatNumber(engine.checks)}</td>
                  <td className="numeric">{formatPercent(engine.mentionRate)}</td>
                  <td className="numeric">{formatNumber(engine.citations)}</td>
                  <td className="numeric">{engine.avgPosition === null ? "-" : `#${engine.avgPosition}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}
    </>
  );
}
