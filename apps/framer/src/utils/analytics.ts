import { UNKNOWN_LABEL } from "../constants/analytics";
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export function percentChange(value: number, previous: number) {
  if (previous === 0) {
    return null;
  }
  return (value - previous) / previous;
}

export function countryName(code: string) {
  if (!code.trim()) {
    return UNKNOWN_LABEL;
  }
  try {
    return countryNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function capitalize(value: string) {
  return value.trim() ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : UNKNOWN_LABEL;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DAY_LENGTH = 10;

interface DailyViews {
  readonly day: string;
  readonly views: number;
}

/** Returns one point per day for the last `days` days up to `end`, with zero views for days the API left out. */
export function fillDailyViews(points: ReadonlyArray<DailyViews>, days: number, end: Date = new Date()): DailyViews[] {
  const views = new Map(points.map((point) => [point.day.slice(0, ISO_DAY_LENGTH), point.views]));
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(endDay - (days - 1 - index) * DAY_MS).toISOString().slice(0, ISO_DAY_LENGTH);
    return { day, views: views.get(day) ?? 0 };
  });
}
