export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en").format(value);
}

export function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function scoreTone(score: number): "success" | "warning" | "critical" {
  if (score >= 80) {
    return "success";
  }
  if (score >= 50) {
    return "warning";
  }
  return "critical";
}

export function asSentence(text: string) {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}
