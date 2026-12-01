import { Effect } from "effect";
import type { SiteRecord } from "../types/site";
import { upsertSite } from "./sites.server";
import { refreshWebflowSite } from "./webflow-content.server";

/** The site with its current Webflow URL and domains, which change on launch or publish. Wix sites refresh whenever the dashboard opens. Falls back to the stored row if Webflow can't be reached. */
export const currentSite = Effect.fn("Sites.current")(function* (site: SiteRecord) {
  if (site.platform !== "webflow") {
    return site;
  }
  return yield* refreshWebflowSite(site).pipe(
    Effect.flatMap((info) => upsertSite("webflow", site.externalId, info, null)),
    Effect.orElseSucceed(() => site),
  );
});
