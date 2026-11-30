import type { ScoreBadgeProps } from "../types/components";
import { scoreTone } from "../utils/format";

export function ScoreBadge({ score }: ScoreBadgeProps) {
  if (score === null) {
    return <s-badge tone="neutral">Not run</s-badge>;
  }
  return <s-badge tone={scoreTone(score)}>{`${score} / 100`}</s-badge>;
}
