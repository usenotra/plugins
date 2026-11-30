import type { AnswerBadge } from "../types/components";

interface AnswerSummary {
  mentioned: boolean;
  position: number | null;
  ownedSourceCited: boolean;
}

export function answerBadge(answer: AnswerSummary, engineLabel: string): AnswerBadge {
  const rank = answer.position === null ? "mentioned" : `#${answer.position}`;
  const label = answer.mentioned ? `${engineLabel}: ${rank}` : `${engineLabel}: not mentioned`;
  return {
    tone: answer.mentioned ? "success" : "critical",
    label: answer.ownedSourceCited ? `${label}, linked` : label,
  };
}
