import { NOTRA_DASHBOARD_URL } from "@notra-plugins/core/notra";
import { Effect, Option } from "effect";
import { useAppQuery } from "../../hooks/use-app-query";
import { Geo } from "../../services/geo";
import { formatNumber, formatPercent } from "../../utils/format";
import { LoadingScreen } from "../shared/spinner";

const MAX_SOURCES = 8;

const loadReport = Effect.gen(function* () {
  const geo = yield* Geo;
  return Option.getOrNull(yield* geo.report);
});

export function OverviewTab() {
  const { state, refresh } = useAppQuery(loadReport);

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
    return <p className="hint">Pick a Notra project under Setup to start tracking.</p>;
  }

  const { traffic, visibility } = state.data;

  return (
    <>
      <section className="panel">
        <h3>Last 30 days</h3>
        <div className="stats">
          <div className="stat">
            <span>AI crawler requests</span>
            <strong>{formatNumber(traffic.totals.crawler)}</strong>
          </div>
          <div className="stat">
            <span>Read live for answers</span>
            <strong>{formatNumber(traffic.totals.cited)}</strong>
          </div>
          <div className="stat">
            <span>AI referral requests</span>
            <strong>{formatNumber(traffic.totals.aiReferral)}</strong>
          </div>
        </div>
      </section>

      {traffic.sources.length > 0 ? (
        <section className="panel">
          <h3>Top sources</h3>
          <table>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Type</th>
                <th className="numeric" scope="col">
                  Requests
                </th>
              </tr>
            </thead>
            <tbody>
              {traffic.sources.slice(0, MAX_SOURCES).map((source) => (
                <tr key={`${source.source}-${source.agent}-${source.visitorType}`}>
                  <td>{source.agent || source.source}</td>
                  <td>{source.visitorType === "crawler" ? "Crawler" : "Referral"}</td>
                  <td className="numeric">{formatNumber(source.visits)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <p className="hint">No AI traffic yet. Publish your site with the tracker installed and check back soon.</p>
      )}

      {visibility.engines.length > 0 ? (
        <section className="panel">
          <h3>AI visibility</h3>
          <table>
            <thead>
              <tr>
                <th scope="col">Engine</th>
                <th className="numeric" scope="col">
                  Mentioned
                </th>
                <th className="numeric" scope="col">
                  Citations
                </th>
              </tr>
            </thead>
            <tbody>
              {[...visibility.engines]
                .sort((a, b) => b.mentionRate - a.mentionRate)
                .map((engine) => (
                  <tr key={engine.engine}>
                    <td>{engine.engine}</td>
                    <td className="numeric">{formatPercent(engine.mentionRate)}</td>
                    <td className="numeric">{formatNumber(engine.citations)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <p className="hint">
        Prompts, competitors, citations and content briefs live in the{" "}
        <a href={NOTRA_DASHBOARD_URL} rel="noopener noreferrer" target="_blank">
          Notra dashboard
        </a>
        .
      </p>
    </>
  );
}
