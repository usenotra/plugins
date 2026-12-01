import type { VisibilityCommand, VisibilityFetcher } from "../types/visibility";

/** Whether the fetcher is submitting exactly this command. */
export function isCommandPending(fetcher: VisibilityFetcher, command: VisibilityCommand) {
  const pending = fetcher.state !== "idle" ? fetcher.formData : undefined;
  if (!pending) {
    return false;
  }
  const fields = Object.entries(command);
  return (
    Array.from(pending.keys()).length === fields.length && fields.every(([name, value]) => pending.get(name) === value)
  );
}
