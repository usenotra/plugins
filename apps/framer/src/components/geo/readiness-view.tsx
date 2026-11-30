import type { ReadinessReport } from "../../types/readiness";
import { ScoreBadge } from "../shared/score-badge";

const MAX_ITEMS = 10;

interface ReadinessViewProps {
  readonly report: ReadinessReport;
  readonly maxIssues: number;
}

export function ReadinessView({ report, maxIssues }: ReadinessViewProps) {
  if (report.total === 0) {
    return <p className="hint">No published items in this collection yet.</p>;
  }

  return (
    <>
      <section className="panel summary">
        <ScoreBadge score={report.score} />
        <p>{`Average AI readiness across ${report.total} published items.`}</p>
      </section>

      {report.issues.length > 0 ? (
        <section className="panel">
          <h3>Fix first</h3>
          <ul className="issues">
            {report.issues.slice(0, maxIssues).map((issue) => (
              <li key={issue.id}>
                <strong>{`${issue.label} (${issue.failing} missing)`}</strong>
                <span>{issue.fix}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel">
        <h3>Lowest scores</h3>
        <ul className="items">
          {report.items.slice(0, MAX_ITEMS).map((item) => (
            <li key={item.id}>
              <span>{item.title}</span>
              <ScoreBadge score={item.score} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
