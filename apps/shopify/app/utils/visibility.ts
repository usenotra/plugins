import type { GeoPromptResultSummary } from "@notra-plugins/core/types/notra";
import type { ListGeoEnginesResult } from "@usenotra/sdk";
import { CUSTOM_PROMPT_RESULT_PREFIX } from "../constants/visibility";
import type { AnswerBadge } from "../types/visibility";

export function engineLabels(engines: ListGeoEnginesResult["engines"]) {
  const labels = new Map(engines.map(({ id, label }) => [id, label]));
  return (engine: string) => labels.get(engine) ?? engine;
}

export function answerBadge(answer: GeoPromptResultSummary, engineLabel: string): AnswerBadge {
  const rank = answer.position === null ? "mentioned" : `#${answer.position}`;
  const label = answer.mentioned ? `${engineLabel}: ${rank}` : `${engineLabel}: not mentioned`;
  return {
    engine: answer.engine,
    tone: answer.mentioned ? "success" : "critical",
    label: answer.ownedSourceCited ? `${label}, linked` : label,
  };
}

export function trackedPromptId(resultPromptId: string) {
  return resultPromptId.startsWith(CUSTOM_PROMPT_RESULT_PREFIX)
    ? resultPromptId.slice(CUSTOM_PROMPT_RESULT_PREFIX.length)
    : resultPromptId;
}
