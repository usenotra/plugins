import type { GeoPromptResultSummary } from "@notra-ecommerce/core/types/notra";
import type { ListGeoEnginesResult } from "@usenotra/sdk";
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
