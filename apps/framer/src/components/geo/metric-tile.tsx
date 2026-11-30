import type { MetricChange } from "../../types/geo";
import { percentChange } from "../../utils/analytics";
import { formatNumber, formatSignedPercent } from "../../utils/format";

export function MetricTile({ metric }: { readonly metric: MetricChange }) {
  const change = percentChange(metric.value, metric.previous);
  const tone = change === null || change === 0 ? "flat" : change > 0 ? "up" : "down";
  return (
    <div className="stat">
      <span>{metric.label}</span>
      <strong>{formatNumber(metric.value)}</strong>
      {change === null ? null : <em className={`change change-${tone}`}>{formatSignedPercent(change)}</em>}
    </div>
  );
}
