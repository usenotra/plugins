import { framer } from "framer-plugin";
import { useLayoutEffect, useState } from "react";
import { UI_SIZES } from "../../constants/plugin";
import { useAppQuery } from "../../hooks/use-app-query";
import { loadGeoState } from "../../programs/load-geo-state";
import { ConnectForm } from "../shared/connect-form";
import { LoadingScreen } from "../shared/spinner";
import { AnalyticsTab } from "./analytics-tab";
import { ContentTab } from "./content-tab";
import { OverviewTab } from "./overview-tab";
import { SetupTab } from "./setup-tab";

const TABS = [
  { id: "analytics", label: "Analytics" },
  { id: "overview", label: "AI traffic" },
  { id: "content", label: "Content" },
  { id: "setup", label: "Setup" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function GeoApp() {
  const { state, refresh } = useAppQuery(loadGeoState);
  const [tab, setTab] = useState<TabId>("analytics");
  const connected = state.status === "success" && state.data.connected;

  useLayoutEffect(() => {
    const size = connected ? UI_SIZES.geo : UI_SIZES.setup;
    framer.showUI({ ...size, resizable: connected, minWidth: connected ? size.width : undefined });
  }, [connected]);

  if (state.status === "loading") {
    return <LoadingScreen />;
  }
  if (state.status === "error") {
    return (
      <main className="setup">
        <p className="error">{state.message}</p>
        <button onClick={refresh} type="button">
          Try again
        </button>
      </main>
    );
  }
  if (!state.data.connected) {
    return (
      <ConnectForm
        description="See how AI crawlers and assistants find your site, and get your content ready for them."
        onConnected={refresh}
      />
    );
  }

  const needsTracking = tab === "analytics" || tab === "overview";
  const activeTab = needsTracking && !state.data.config ? "setup" : tab;

  return (
    <main className="framer-hide-scrollbar geo">
      <nav aria-label="Sections" className="tabs" role="tablist">
        {TABS.map((item) => (
          <button
            aria-selected={activeTab === item.id}
            className={activeTab === item.id ? "tab active" : "tab"}
            key={item.id}
            onClick={() => setTab(item.id)}
            role="tab"
            type="button"
          >
            {item.label}
          </button>
        ))}
      </nav>
      {activeTab === "analytics" ? <AnalyticsTab /> : null}
      {activeTab === "overview" ? <OverviewTab /> : null}
      {activeTab === "content" ? <ContentTab /> : null}
      {activeTab === "setup" ? (
        <SetupTab
          config={state.data.config}
          hosts={state.data.hosts}
          onChanged={refresh}
          organizationName={state.data.organizationName}
        />
      ) : null}
    </main>
  );
}
