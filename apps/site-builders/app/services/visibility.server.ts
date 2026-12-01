import { NotraApiError } from "@notra-plugins/core/errors";
import type { NotraWorkspace } from "@notra-plugins/core/notra";
import {
  GEO_ANSWER_PAGE_LIMIT,
  GEO_ANSWER_PAGE_SIZE,
  GEO_PROMPT_MAX_LENGTH,
  GEO_PROMPT_MIN_LENGTH,
  NOTRA_REPORT_DAYS,
} from "@notra-plugins/core/policy";
import type { GeoPromptResultSummary } from "@notra-plugins/core/types/notra";
import { Effect, Option, Schema } from "effect";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { SCAN_RUNNING_STATUS } from "../constants/visibility";
import { InvalidForm, ProjectNotFound } from "../errors";
import { AnswerCursor } from "../schemas/visibility";
import type {
  AnswerBadge,
  VisibilityActionResult,
  VisibilityCommand,
  VisibilityPage,
  VisibilityReport,
} from "../types/visibility";
import { normalizeDomain } from "../utils/domain";
import { errorMessage } from "../utils/error-message";
import { plural } from "../utils/plural";
import { answerBadge, engineLabels } from "../utils/visibility";
import type { SiteRecord } from "../types/site";
import { workspaceForSite } from "./sites.server";

const connectedProject = Effect.fn("Visibility.project")(function* (site: SiteRecord) {
  const workspace = yield* workspaceForSite(site);
  if (!site.projectId) {
    return yield* new ProjectNotFound({ projectId: "none" });
  }
  return { workspace, projectId: site.projectId };
});

const siteHost = (site: SiteRecord) => site.hosts[0] ?? site.name;

const latestAnswers = Effect.fn("Visibility.latestAnswers")(function* (workspace: NotraWorkspace, projectId: string) {
  const results: GeoPromptResultSummary[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < GEO_ANSWER_PAGE_LIMIT; page += 1) {
    const response = yield* workspace
      .geo("listGeoPromptResultSummaries", { projectId, limit: GEO_ANSWER_PAGE_SIZE, cursor })
      .pipe(Effect.orElseSucceed(() => null));
    if (!response) {
      break;
    }
    results.push(...response.results);
    if (response.nextCursor === null) {
      return { results, complete: true };
    }

    const next = Schema.decodeUnknownOption(AnswerCursor)(response.nextCursor);
    if (Option.isNone(next) || next.value <= (cursor ?? 0)) {
      break;
    }
    cursor = next.value;
  }
  return { results, complete: false };
});

const loadReport = Effect.fn("Visibility.report")(function* (site: SiteRecord) {
  const { workspace, projectId } = yield* connectedProject(site);
  const optional = <A, E, R>(effect: Effect.Effect<A, E, R>) => effect.pipe(Effect.orElseSucceed(() => null));
  const report = yield* Effect.all(
    {
      prompts: workspace.geo("listGeoPrompts", { projectId }),
      competitors: workspace.geo("listGeoCompetitors", { projectId }),
      suggestions: optional(workspace.geo("listGeoPromptSuggestions", { projectId })),
      scans: optional(workspace.geo("listGeoScans", { projectId, limit: 1 })),
      overview: optional(workspace.geo("getGeoVisibilityOverview", { projectId, days: NOTRA_REPORT_DAYS })),
      answers: latestAnswers(workspace, projectId),
      share: optional(workspace.geo("getGeoVisibilityCompetitorShare", { projectId, days: NOTRA_REPORT_DAYS })),
      engines: optional(workspace.geo("listGeoEngines", { projectId })),
    },
    { concurrency: "unbounded" },
  );

  const label = engineLabels(report.engines?.engines ?? []);
  const answers = new Map<string, AnswerBadge[]>();
  for (const answer of report.answers.results) {
    const badge = answerBadge(answer, label(answer.engine));
    const badges = answers.get(answer.promptId);
    if (badges) {
      badges.push(badge);
    } else {
      answers.set(answer.promptId, [badge]);
    }
  }

  const mentions = new Map((report.share?.points ?? []).map((point) => [point.brand.toLowerCase(), point.mentions]));
  const engines = (report.overview?.engines ?? []).map((engine) => ({ ...engine, label: label(engine.engine) }));
  const projectQuery = `?project=${encodeURIComponent(projectId)}`;
  const geoUrl = `${NOTRA_APP_URL}/${encodeURIComponent(report.prompts.organization.slug)}/geo`;

  return {
    scan: report.scans?.scans[0] ?? null,
    engines,
    ownMentions: engines.reduce((sum, engine) => sum + engine.mentions, 0),
    storeHost: siteHost(site),
    prompts: report.prompts.prompts.map(({ id, prompt, enabled, source }) => ({
      id,
      prompt,
      enabled,
      auto: source === "auto",
      answers: answers.get(id) ?? [],
    })),
    answersComplete: report.answers.complete,
    suggestions: (report.suggestions?.suggestions ?? []).map(({ id, prompt, keywords }) => ({
      id,
      prompt,
      searchClicks: keywords.reduce((sum, keyword) => sum + keyword.clicks, 0),
    })),
    competitors: report.competitors.competitors.map(({ id, name, domain }) => ({
      id,
      name,
      domain,
      mentions: mentions.get(name.toLowerCase()) ?? 0,
    })),
    links: {
      prompts: `${geoUrl}/prompts${projectQuery}`,
      gaps: `${geoUrl}/gaps${projectQuery}`,
      geo: `${geoUrl}${projectQuery}`,
    },
  } satisfies VisibilityReport;
});

export const loadVisibility = (site: SiteRecord) =>
  loadReport(site).pipe(
    Effect.map((report): VisibilityPage => ({ report, error: null })),
    Effect.catchTags({
      NotConnected: () => Effect.succeed({ report: null, error: null }),
      ProjectNotFound: () => Effect.succeed({ report: null, error: null }),
    }),
    Effect.catch((error) => Effect.succeed({ report: null, error: errorMessage(error) })),
  );

const promptRows = (text: string) =>
  Effect.gen(function* () {
    const rows = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (rows.length === 0) {
      return yield* new InvalidForm({ message: "Type a question people ask an AI assistant." });
    }
    const invalid = rows.find((row) => row.length < GEO_PROMPT_MIN_LENGTH || row.length > GEO_PROMPT_MAX_LENGTH);
    if (invalid) {
      return yield* new InvalidForm({
        message: `Each prompt needs ${GEO_PROMPT_MIN_LENGTH} to ${GEO_PROMPT_MAX_LENGTH} characters. Check "${invalid.slice(0, 60)}".`,
      });
    }
    return rows.map((prompt) => ({ prompt }));
  });

const done = (notice: string): VisibilityActionResult => ({ kind: "done", notice });

export const handleVisibilityIntent = Effect.fn("Visibility.handleIntent")(function* (
  site: SiteRecord,
  intent: VisibilityCommand,
) {
  const { workspace, projectId } = yield* connectedProject(site);
  switch (intent.intent) {
    case "add-prompts": {
      const rows = yield* promptRows(intent.prompts);
      const result = yield* workspace.geo("importGeoPrompts", { projectId, body: { rows } });
      const skipped = result.skipped > 0 ? ` ${result.skipped} already tracked.` : "";
      return done(`Added ${plural(result.imported, "prompt", "prompts")}.${skipped} Run a scan to see the answers.`);
    }
    case "set-prompt": {
      const enabled = intent.enabled === "true";
      yield* workspace.geo("updateGeoPrompt", { projectId, promptId: intent.promptId, body: { enabled } });
      return done(enabled ? "Prompt is tracked again." : "Prompt paused. Scans skip it until you resume it.");
    }
    case "delete-prompt": {
      yield* workspace.geo("deleteGeoPrompt", { projectId, promptId: intent.promptId });
      return done("Prompt removed.");
    }
    case "accept-suggestion": {
      yield* workspace.geo("acceptGeoPromptSuggestion", { projectId, suggestionId: intent.suggestionId });
      return done("Suggestion added to your prompts.");
    }
    case "dismiss-suggestion": {
      yield* workspace.geo("dismissGeoPromptSuggestion", { projectId, suggestionId: intent.suggestionId });
      return done("Suggestion dismissed.");
    }
    case "run-scan": {
      yield* workspace.geo("createGeoScan", { projectId }).pipe(
        Effect.catchIf(
          (error) => error instanceof NotraApiError && error.status === SCAN_RUNNING_STATUS,
          () =>
            Effect.fail(
              new InvalidForm({ message: "A scan is already running. Its answers show up here as they arrive." }),
            ),
        ),
      );
      return done("Scan started. Answers arrive over the next few minutes.");
    }
    case "add-competitor": {
      const name = intent.name.trim();
      yield* workspace.geo("upsertGeoCompetitor", {
        projectId,
        body: { name, domain: normalizeDomain(intent.domain ?? "") },
      });
      return done(`Tracking ${name} in AI answers.`);
    }
    case "remove-competitor": {
      yield* workspace.geo("deleteGeoCompetitor", { projectId, name: intent.name });
      return done(`Stopped tracking ${intent.name}.`);
    }
    case "suggest-competitors": {
      const domain = siteHost(site);
      const result = yield* workspace.geo("suggestGeoCompetitors", { projectId, domain });
      return {
        kind: "competitors",
        notice:
          result.competitors.length > 0
            ? "Here are competitors Notra found for your site."
            : "Notra found no competitors for your site. Add them by name instead.",
        competitors: result.competitors,
      } satisfies VisibilityActionResult;
    }
  }
});
