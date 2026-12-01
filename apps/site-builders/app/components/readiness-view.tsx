import type { ReadinessViewProps } from "../types/components";
import { formatDate } from "../utils/format";
import { ScoreBadge } from "./score-badge";
import { Section } from "./ui";

export function ReadinessView({ report, createdAt, itemLabel, emptyMessage }: ReadinessViewProps) {
  if (report.total === 0) {
    return (
      <Section>
        <p>{emptyMessage}</p>
      </Section>
    );
  }

  return (
    <>
      <Section title="Summary">
        <div className="row">
          <ScoreBadge score={report.score} />
          <span>{`${report.total} ${itemLabel} checked`}</span>
          {createdAt ? <span className="muted">{`Last run ${formatDate(createdAt)}`}</span> : null}
        </div>
      </Section>

      {report.issues.length > 0 ? (
        <Section title="Fix these first">
          <table className="table">
            <thead>
              <tr>
                <th>Check</th>
                <th className="numeric">{`Failing ${itemLabel}`}</th>
                <th>How to fix it</th>
              </tr>
            </thead>
            <tbody>
              {report.issues.map((issue) => (
                <tr key={issue.id}>
                  <td>{issue.label}</td>
                  <td className="numeric">{issue.failing}</td>
                  <td>{issue.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}

      <Section title={`Lowest scoring ${itemLabel}`}>
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Score</th>
              <th>Missing</th>
            </tr>
          </thead>
          <tbody>
            {report.items.slice(0, 50).map((item) => (
              <tr key={item.id}>
                <td>
                  <a href={item.adminUrl} target="_blank" rel="noreferrer">
                    {item.title}
                  </a>
                  {item.url ? (
                    <div>
                      <a className="muted" href={item.url} target="_blank" rel="noreferrer">
                        View live
                      </a>
                    </div>
                  ) : null}
                </td>
                <td>
                  <ScoreBadge score={item.score} />
                </td>
                <td>
                  {item.checks
                    .filter((check) => !check.passed)
                    .map((check) => check.label)
                    .join(", ") || "Nothing"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}
