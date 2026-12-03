import { READINESS_THRESHOLDS } from "../../constants/readiness";

function scoreTone(score: number) {
  if (score >= READINESS_THRESHOLDS.goodScore) {
    return "good";
  }
  return score >= READINESS_THRESHOLDS.okScore ? "ok" : "poor";
}

export function ScoreBadge({ score }: { readonly score: number }) {
  return <span className={`score score-${scoreTone(score)}`}>{score}</span>;
}
