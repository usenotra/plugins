import type { ReadinessViewProps } from "../types/components";
import { formatDate } from "../utils/format";
import { ScoreBadge } from "./score-badge";

export function ReadinessView({ report, createdAt, itemLabel, emptyMessage }: ReadinessViewProps) {
  if (report.total === 0) {
    return (
      <s-section>
        <s-paragraph>{emptyMessage}</s-paragraph>
      </s-section>
    );
  }

  return (
    <>
      <s-section heading="Summary">
        <s-stack direction="inline" gap="base" alignItems="center">
          <ScoreBadge score={report.score} />
          <s-text>{`${report.total} ${itemLabel} checked`}</s-text>
          {createdAt ? <s-text color="subdued">{`Last run ${formatDate(createdAt)}`}</s-text> : null}
        </s-stack>
      </s-section>

      {report.issues.length > 0 ? (
        <s-section heading="Fix these first">
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Check</s-table-header>
              <s-table-header format="numeric">{`Failing ${itemLabel}`}</s-table-header>
              <s-table-header>How to fix it</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {report.issues.map((issue) => (
                <s-table-row key={issue.id}>
                  <s-table-cell>{issue.label}</s-table-cell>
                  <s-table-cell>{issue.failing}</s-table-cell>
                  <s-table-cell>{issue.fix}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      ) : null}

      <s-section heading={`Lowest scoring ${itemLabel}`}>
        <s-table>
          <s-table-header-row>
            <s-table-header listSlot="primary">Title</s-table-header>
            <s-table-header>Score</s-table-header>
            <s-table-header>Missing</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {report.items.slice(0, 50).map((item) => (
              <s-table-row key={item.id}>
                <s-table-cell>
                  <s-link href={item.adminUrl} target="_top">
                    {item.title}
                  </s-link>
                </s-table-cell>
                <s-table-cell>
                  <ScoreBadge score={item.score} />
                </s-table-cell>
                <s-table-cell>
                  {item.checks
                    .filter((check) => !check.passed)
                    .map((check) => check.label)
                    .join(", ") || "Nothing"}
                </s-table-cell>
              </s-table-row>
            ))}
          </s-table-body>
        </s-table>
      </s-section>
    </>
  );
}
