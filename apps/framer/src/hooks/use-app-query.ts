import { useCallback, useEffect, useState } from "react";
import type { Effect } from "effect";
import { type AppServices, runApp } from "../runtime";
import { errorMessage } from "../utils/error-message";

type QueryState<A> =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "success"; readonly data: A };

export function useAppQuery<A, E>(effect: Effect.Effect<A, E, AppServices>) {
  const [state, setState] = useState<QueryState<A>>({ status: "loading" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    runApp(effect, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: "success", data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ status: "error", message: errorMessage(error) });
        }
      });
    return () => controller.abort();
  }, [effect, version]);

  const refresh = useCallback(() => {
    setState({ status: "loading" });
    setVersion((current) => current + 1);
  }, []);

  return { state, refresh };
}
