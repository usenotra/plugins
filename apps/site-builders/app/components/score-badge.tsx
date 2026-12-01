import type { ScoreBadgeProps } from "../types/components";
import { scoreTone } from "../utils/format";
import { Badge } from "./ui";

export function ScoreBadge({ score }: ScoreBadgeProps) {
  if (score === null) {
    return <Badge tone="neutral">Not run</Badge>;
  }
  return <Badge tone={scoreTone(score)}>{`${score} / 100`}</Badge>;
}
