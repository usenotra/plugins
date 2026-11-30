import { NotraApiError } from "@notra-ecommerce/core/errors";
import { NOTRA_REPORT_DAYS } from "@notra-ecommerce/core/notra";
import { Effect } from "effect";
import type { NotraWorkspace } from "@notra-ecommerce/core/notra";
import type { GeoPromptResultSummary } from "@notra-ecommerce/core/types/notra";
import {
  GEO_PROMPT_MAX_LENGTH,
  GEO_PROMPT_MIN_LENGTH,
  GEO_PROMPT_RESULTS_LIMIT,
  GEO_PROMPT_RESULTS_PAGES,
} from "../constants/notra";
import { InvalidForm, ProjectNotFound } from "../errors";
import type { VisibilityIntent } from "../schemas/forms";
import { normalizeDomain } from "../utils/domain";
import { plural } from "../utils/plural";
import { workspaceForShop } from "./shop.server";

const SCAN_RUNNING_STATUS = 409;

const connectedProject = Effect.fn("Visibility.project")(function* (shop: string) {
  const { record, workspace } = yield* workspaceForShop(shop);
  if (!record.projectId) {
    return yield* new ProjectNotFound({ projectId: "none" });
  }
  return { record, workspace, projectId: record.projectId };
});

/** The latest answer per prompt and engine. The API pages them, so a project with many prompts needs several pages. */
const latestAnswers = Effect.fn("Visibility.latestAnswers")(function* (workspace: NotraWorkspace, projectId: string) {
  const results: GeoPromptResultSummary[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < GEO_PROMPT_RESULTS_PAGES; page += 1) {
    const response = yield* workspace.geo("listGeoPromptResultSummaries", (geo) =>
      geo.listGeoPromptResultSummaries({ projectId, limit: GEO_PROMPT_RESULTS_LIMIT, ...(cursor ? { cursor } : {}) }),
    );
    results.push(...response.results);
    if (response.nextCursor === null) {
      break;
    }
    cursor = Number(response.nextCursor);
  }
  return results;
});

export const loadVisibility = Effect.fn("Visibility.load")(function* (shop: string) {
  const { record, workspace, projectId } = yield* connectedProject(shop);
  const optional = <A, E, R>(effect: Effect.Effect<A, E, R>) => effect.pipe(Effect.orElseSucceed(() => null));
  return yield* Effect.all(
    {
      prompts: workspace.geo("listGeoPrompts", (geo) => geo.listGeoPrompts({ projectId })),
      competitors: workspace.geo("listGeoCompetitors", (geo) => geo.listGeoCompetitors({ projectId })),
      suggestions: optional(
        workspace.geo("listGeoPromptSuggestions", (geo) => geo.listGeoPromptSuggestions({ projectId })),
      ),
      scans: optional(workspace.geo("listGeoScans", (geo) => geo.listGeoScans({ projectId, limit: 1 }))),
      overview: optional(workspace.getVisibilityOverview(projectId)),
      results: optional(latestAnswers(workspace, projectId)),
      share: optional(
        workspace.geo("getGeoVisibilityCompetitorShare", (geo) =>
          geo.getGeoVisibilityCompetitorShare({ projectId, days: NOTRA_REPORT_DAYS }),
        ),
      ),
      engines: optional(workspace.geo("listGeoEngines", (geo) => geo.listGeoEngines({ projectId }))),
      projectId: Effect.succeed(projectId),
      storeHost: Effect.succeed(record.primaryHost ?? shop),
    },
    { concurrency: "unbounded" },
  );
});

const promptRows = (text: string) =>
  Effect.gen(function* () {
    const rows = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (rows.length === 0) {
      return yield* new InvalidForm({ message: "Type a question shoppers ask an AI assistant." });
    }
    const invalid = rows.find((row) => row.length < GEO_PROMPT_MIN_LENGTH || row.length > GEO_PROMPT_MAX_LENGTH);
    if (invalid) {
      return yield* new InvalidForm({
        message: `Each prompt needs ${GEO_PROMPT_MIN_LENGTH} to ${GEO_PROMPT_MAX_LENGTH} characters. Check "${invalid.slice(0, 60)}".`,
      });
    }
    return rows.map((prompt) => ({ prompt }));
  });

export const handleVisibilityIntent = Effect.fn("Visibility.handleIntent")(function* (
  shop: string,
  intent: typeof VisibilityIntent.Type,
) {
  const { record, workspace, projectId } = yield* connectedProject(shop);
  switch (intent.intent) {
    case "add-prompts": {
      const rows = yield* promptRows(intent.prompts);
      const result = yield* workspace.geo("importGeoPrompts", (geo) =>
        geo.importGeoPrompts({ projectId, body: { rows } }),
      );
      const skipped = result.skipped > 0 ? ` ${result.skipped} already tracked.` : "";
      return {
        notice: `Added ${plural(result.imported, "prompt", "prompts")}.${skipped} Run a scan to see the answers.`,
      };
    }
    case "set-prompt": {
      const enabled = intent.enabled === "true";
      yield* workspace.geo("updateGeoPrompt", (geo) =>
        geo.updateGeoPrompt({ projectId, promptId: intent.promptId, body: { enabled } }),
      );
      return { notice: enabled ? "Prompt is tracked again." : "Prompt paused. Scans skip it until you resume it." };
    }
    case "delete-prompt": {
      yield* workspace.geo("deleteGeoPrompt", (geo) => geo.deleteGeoPrompt({ projectId, promptId: intent.promptId }));
      return { notice: "Prompt removed." };
    }
    case "accept-suggestion": {
      yield* workspace.geo("acceptGeoPromptSuggestion", (geo) =>
        geo.acceptGeoPromptSuggestion({ projectId, suggestionId: intent.suggestionId }),
      );
      return { notice: "Suggestion added to your prompts." };
    }
    case "dismiss-suggestion": {
      yield* workspace.geo("dismissGeoPromptSuggestion", (geo) =>
        geo.dismissGeoPromptSuggestion({ projectId, suggestionId: intent.suggestionId }),
      );
      return { notice: "Suggestion dismissed." };
    }
    case "run-scan": {
      yield* workspace
        .geo("createGeoScan", (geo) => geo.createGeoScan({ projectId }))
        .pipe(
          Effect.catchIf(
            (error) => error instanceof NotraApiError && error.status === SCAN_RUNNING_STATUS,
            () =>
              Effect.fail(
                new InvalidForm({ message: "A scan is already running. Its answers show up here as they arrive." }),
              ),
          ),
        );
      return { notice: "Scan started. Answers arrive over the next few minutes." };
    }
    case "add-competitor": {
      const name = intent.name.trim();
      yield* workspace.geo("upsertGeoCompetitor", (geo) =>
        geo.upsertGeoCompetitor({ projectId, body: { name, domain: normalizeDomain(intent.domain ?? "") } }),
      );
      return { notice: `Tracking ${name} in AI answers.` };
    }
    case "remove-competitor": {
      yield* workspace.geo("deleteGeoCompetitor", (geo) => geo.deleteGeoCompetitor({ projectId, name: intent.name }));
      return { notice: `Stopped tracking ${intent.name}.` };
    }
    case "suggest-competitors": {
      const domain = record.primaryHost ?? shop;
      const result = yield* workspace.geo("suggestGeoCompetitors", (geo) =>
        geo.suggestGeoCompetitors({ projectId, domain }),
      );
      return {
        notice:
          result.competitors.length > 0
            ? "Here are competitors Notra found for your store."
            : "Notra found no competitors for your store. Add them by name instead.",
        competitorSuggestions: result.competitors,
      };
    }
  }
});
