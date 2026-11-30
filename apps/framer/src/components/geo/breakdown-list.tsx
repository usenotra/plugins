import { formatNumber } from "../../utils/format";

export interface BreakdownRow {
  readonly key: string;
  readonly label: string;
  readonly value: number;
  readonly highlight?: boolean;
}

interface BreakdownListProps {
  readonly title: string;
  readonly unit: string;
  readonly rows: readonly BreakdownRow[];
}

export function BreakdownList({ title, unit, rows }: BreakdownListProps) {
  if (rows.length === 0) {
    return null;
  }
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="panel">
      <h3>{title}</h3>
      <ul className="breakdown">
        {rows.map((row) => (
          <li key={row.key}>
            <span className="breakdown-bar" style={{ width: `${(row.value / max) * 100}%` }} />
            <span className={row.highlight ? "breakdown-label ai" : "breakdown-label"}>{row.label}</span>
            <span className="breakdown-value" title={`${formatNumber(row.value)} ${unit}`}>
              {formatNumber(row.value)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
