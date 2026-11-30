import { Effect } from "effect";
import { useMemo, useState } from "react";
import { useAppQuery } from "../../hooks/use-app-query";
import { Geo } from "../../services/geo";
import { LoadingScreen } from "../shared/spinner";
import { ReadinessView } from "./readiness-view";

const MAX_ISSUES = 4;

const loadCollections = Effect.gen(function* () {
  const geo = yield* Geo;
  return yield* geo.readinessCollections;
});

export function ContentTab() {
  const { state } = useAppQuery(loadCollections);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (state.status === "loading") {
    return <LoadingScreen />;
  }
  if (state.status === "error") {
    return <p className="error">{state.message}</p>;
  }
  if (state.data.length === 0) {
    return <p className="hint">Add a CMS collection with a rich text field, such as a blog, to check its articles.</p>;
  }

  const collectionId = selectedId ?? state.data[0]?.id ?? "";

  return (
    <>
      <label className="stacked-field" htmlFor="readinessCollection">
        <span>Collection</span>
        <select id="readinessCollection" onChange={(event) => setSelectedId(event.target.value)} value={collectionId}>
          {state.data.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {`${collection.name} (${collection.bodyFieldName})`}
            </option>
          ))}
        </select>
      </label>
      <CollectionReadiness collectionId={collectionId} key={collectionId} />
    </>
  );
}

function CollectionReadiness({ collectionId }: { readonly collectionId: string }) {
  const load = useMemo(
    () =>
      Effect.gen(function* () {
        const geo = yield* Geo;
        return yield* geo.readinessReport(collectionId);
      }),
    [collectionId],
  );
  const { state } = useAppQuery(load);

  if (state.status === "loading") {
    return <LoadingScreen />;
  }
  if (state.status === "error") {
    return <p className="error">{state.message}</p>;
  }
  return <ReadinessView maxIssues={MAX_ISSUES} report={state.data} />;
}
