import { NOTRA_REPORT_DAYS } from "@notra-ecommerce/core/policy";
import { REPORT_DAY_OPTIONS, REPORT_DAYS_PARAM } from "../constants/shopify";

export const reportDays = (url: string) => {
  const days = Number(new URL(url).searchParams.get(REPORT_DAYS_PARAM));
  return REPORT_DAY_OPTIONS.includes(days) ? days : NOTRA_REPORT_DAYS;
};
