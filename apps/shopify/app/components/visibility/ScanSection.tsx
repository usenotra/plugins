import { NOTRA_REPORT_DAYS } from "@notra-ecommerce/core/policy";
import type { ScanSectionProps } from "../../types/visibility";
import { formatDate, formatNumber, formatPercent } from "../../utils/format";
import { plural } from "../../utils/plural";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function ScanSection({ scan, engines, fetcher }: ScanSectionProps) {
  return (
    <>
      <s-section heading="Scans">
        <s-stack direction="block" gap="base">
          {scan === null ? (
            <s-paragraph>No scans yet. Add a few prompts, then run your first scan.</s-paragraph>
          ) : scan.status === "running" ? (
            <s-paragraph>
              <s-badge tone="warning">Running</s-badge>{" "}
              {`Started ${formatDate(scan.startedAt)}. ${
                scan.summary.plannedChecks === null
                  ? `${plural(scan.summary.completedChecks, "answer", "answers")} collected.`
                  : `${scan.summary.completedChecks} of ${scan.summary.plannedChecks} answers collected.`
              }`}
            </s-paragraph>
          ) : scan.status === "failed" ? (
            <s-paragraph>
              <s-badge tone="critical">Failed</s-badge>{" "}
              {`The last scan, ${formatDate(scan.startedAt)}, failed: ${scan.errorMessage ?? "unknown error"}`}
            </s-paragraph>
          ) : (
            <s-paragraph>
              <s-badge tone="success">Done</s-badge>{" "}
              {`Last scan finished ${formatDate(scan.finishedAt ?? scan.startedAt)}. ${scan.summary.mentionCount} of ${scan.summary.completedChecks} answers mentioned your store.`}
            </s-paragraph>
          )}
          {scan?.status === "running" ? null : (
            <VisibilityActionButton variant="primary" command={{ intent: "run-scan" }} fetcher={fetcher}>
              Run scan now
            </VisibilityActionButton>
          )}
          <s-text color="subdued">
            A scan asks every tracked prompt on every engine your project uses, and uses AI credits from your Notra
            plan.
          </s-text>
        </s-stack>
      </s-section>

      {engines.length > 0 ? (
        <s-section heading={`By assistant, last ${NOTRA_REPORT_DAYS} days`}>
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Assistant</s-table-header>
              <s-table-header format="numeric">Answers</s-table-header>
              <s-table-header format="numeric">Mentioned you</s-table-header>
              <s-table-header format="numeric">Linked to your site</s-table-header>
              <s-table-header format="numeric">Average rank</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {engines.map((engine) => (
                <s-table-row key={engine.engine}>
                  <s-table-cell>{engine.label}</s-table-cell>
                  <s-table-cell>{formatNumber(engine.checks)}</s-table-cell>
                  <s-table-cell>{formatPercent(engine.mentionRate)}</s-table-cell>
                  <s-table-cell>{formatNumber(engine.citations)}</s-table-cell>
                  <s-table-cell>{engine.avgPosition === null ? "-" : `#${engine.avgPosition}`}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}
    </>
  );
}
