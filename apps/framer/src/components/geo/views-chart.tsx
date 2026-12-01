import { CHART_BAR_GAP, CHART_HEIGHT } from "../../constants/analytics";
import { formatNumber } from "../../utils/format";

interface ViewsChartProps {
  readonly points: ReadonlyArray<{ readonly day: string; readonly views: number }>;
}

export function ViewsChart({ points }: ViewsChartProps) {
  if (points.length === 0) {
    return null;
  }
  const max = Math.max(1, ...points.map((point) => point.views));
  const width = 100 / points.length;
  const total = points.reduce((sum, point) => sum + point.views, 0);

  return (
    <svg
      aria-label={`Daily page views, ${formatNumber(total)} in total`}
      className="chart"
      height={CHART_HEIGHT}
      preserveAspectRatio="none"
      role="img"
      viewBox={`0 0 100 ${CHART_HEIGHT}`}
      width="100%"
    >
      {points.map((point, index) => {
        const height = Math.max(1, (point.views / max) * CHART_HEIGHT);
        return (
          <rect
            height={height}
            key={point.day}
            width={Math.max(0.5, width - CHART_BAR_GAP / 2)}
            x={index * width}
            y={CHART_HEIGHT - height}
          >
            <title>{`${point.day}: ${formatNumber(point.views)} ${point.views === 1 ? "view" : "views"}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}
