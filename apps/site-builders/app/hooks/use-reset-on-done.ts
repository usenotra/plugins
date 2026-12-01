import { useEffect, useRef } from "react";
import type { VisibilityFetcher } from "../types/visibility";

/** Clears a form after the fetcher finishes the form's own intent, not after the section's other actions. */
export function useResetOnDone(fetcher: VisibilityFetcher, intent: string) {
  const form = useRef<HTMLFormElement>(null);
  const lastIntent = useRef<FormDataEntryValue | null>(null);

  useEffect(() => {
    if (fetcher.formData) {
      lastIntent.current = fetcher.formData.get("intent");
    }
  }, [fetcher.formData]);

  useEffect(() => {
    if (fetcher.data?.kind === "done" && lastIntent.current === intent) {
      form.current?.reset();
    }
  }, [fetcher.data, intent]);

  return form;
}
