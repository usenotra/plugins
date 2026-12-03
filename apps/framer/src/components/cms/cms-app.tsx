import { framer, type ManagedCollection } from "framer-plugin";
import { useLayoutEffect, useMemo } from "react";
import { UI_SIZES } from "../../constants/plugin";
import { useAppQuery } from "../../hooks/use-app-query";
import { loadCmsState } from "../../programs/load-cms-state";
import { ConnectForm } from "../shared/connect-form";
import { LoadingScreen } from "../shared/spinner";
import { FieldMapping } from "./field-mapping";

export function CmsApp({ collection }: { readonly collection: ManagedCollection }) {
  const load = useMemo(() => loadCmsState(collection), [collection]);
  const { state, refresh } = useAppQuery(load);
  const connected = state.status === "success" && state.data.connected;

  useLayoutEffect(() => {
    const size = connected ? UI_SIZES.mapping : UI_SIZES.setup;
    framer.showUI({
      ...size,
      minWidth: connected ? size.width : undefined,
      minHeight: connected ? size.height : undefined,
      resizable: connected,
    });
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
    return <ConnectForm description="Import blog posts and changelogs from Notra." onConnected={refresh} />;
  }
  return (
    <FieldMapping
      collection={collection}
      existingFields={state.data.existingFields}
      organizationName={state.data.organizationName}
      settings={state.data.settings}
    />
  );
}
