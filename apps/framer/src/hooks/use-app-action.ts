import { framer } from "framer-plugin";
import { useCallback, useState } from "react";
import type { Effect } from "effect";
import { type AppServices, runApp } from "../runtime";
import { errorMessage } from "../utils/error-message";

export function useAppAction() {
  const [busy, setBusy] = useState(false);

  const run = useCallback(async <A, E>(effect: Effect.Effect<A, E, AppServices>) => {
    setBusy(true);
    try {
      return { ok: true as const, value: await runApp(effect) };
    } catch (error) {
      framer.notify(errorMessage(error), { variant: "error" });
      return { ok: false as const };
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, run };
}
