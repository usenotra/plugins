import { NOTRA_REPORT_DAYS } from "@notra-plugins/core/policy";
import { Effect, Option } from "effect";
import { AI_SOURCE_GROUP, ANALYTICS_LIST_LIMIT, SOURCE_GROUP_LABELS } from "../../constants/analytics";
import { useAppQuery } from "../../hooks/use-app-query";
import { Geo } from "../../services/geo";
import type { WebAnalyticsReport } from "../../types/geo";
import { capitalize, countryName, fillDailyViews } from "../../utils/analytics";
import { LoadingScreen } from "../shared/spinner";
import { BreakdownList, type BreakdownRow } from "./breakdown-list";
import { MetricTile } from "./metric-tile";
import { ViewsChart } from "./views-chart";

const loadAnalytics = Effect.gen(function* () {
  const geo = yield* Geo;
  return Option.getOrNull(yield* geo.analytics);
});

function sourceRows(report: WebAnalyticsReport): BreakdownRow[] {
  return report.breakdowns.sources.slice(0, ANALYTICS_LIST_LIMIT).map((source) => {
    const isAi = source.group === AI_SOURCE_GROUP;
    const name = source.aiProduct || source.source || SOURCE_GROUP_LABELS[source.group] || source.group;
    return {
      key: `${source.group}-${source.source}-${source.aiProduct}`,
      label: isAi ? `${name} (AI)` : name,
      value: source.visitors,
      highlight: isAi,
    };
  });
}

export function AnalyticsTab() {
  const { state, refresh } = useAppQuery(loadAnalytics);

  if (state.status === "loading") {
    return <LoadingScreen />;
  }
  if (state.status === "error") {
    return (
      <section className="panel">
        <p className="error">{state.message}</p>
        <button onClick={refresh} type="button">
          Try again
        </button>
      </section>
    );
  }
  if (!state.data) {
    return <p className="hint">Pick a Notra project under Setup to start collecting analytics.</p>;
  }

  const report = state.data;
  const { totals, points } = report.summary;
  if (!report.summary.configured) {
    return <p className="hint">Web analytics isn't available for this Notra workspace yet.</p>;
  }
  if (totals.views === 0) {
    return (
      <p className="hint">
        No page views yet. notra.js starts counting once you publish the site with the tracker installed.
      </p>
    );
  }

  const { pages, countries, devices } = report.breakdowns;

  return (
    <>
      <section className="panel">
        <h3>Last 30 days</h3>
        <div className="stats">
          <MetricTile metric={{ label: "Visitors", value: totals.visitors, previous: totals.previousVisitors }} />
          <MetricTile metric={{ label: "Page views", value: totals.views, previous: totals.previousViews }} />
          <MetricTile
            metric={{ label: "Visitors from AI", value: totals.aiVisitors, previous: totals.previousAiVisitors }}
          />
        </div>
        <ViewsChart points={fillDailyViews(points, NOTRA_REPORT_DAYS)} />
      </section>

      <BreakdownList
        rows={pages.slice(0, ANALYTICS_LIST_LIMIT).map((page) => ({
          key: `${page.host}${page.path}`,
          label: page.path,
          value: page.views,
          highlight: page.aiVisitors > 0,
        }))}
        title="Top pages"
        unit="views"
      />
      <BreakdownList rows={sourceRows(report)} title="Sources" unit="visitors" />
      <BreakdownList
        rows={countries.slice(0, ANALYTICS_LIST_LIMIT).map((country) => ({
          key: country.value,
          label: countryName(country.value),
          value: country.visitors,
        }))}
        title="Countries"
        unit="visitors"
      />
      <BreakdownList
        rows={devices.slice(0, ANALYTICS_LIST_LIMIT).map((device) => ({
          key: device.value,
          label: capitalize(device.value),
          value: device.visitors,
        }))}
        title="Devices"
        unit="visitors"
      />
    </>
  );
}
