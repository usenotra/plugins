import { useSearchParams } from "react-router";
import { REPORT_DAY_OPTIONS, REPORT_DAYS_PARAM } from "../constants/shopify";
import type { ReportDaysPickerProps } from "../types/components";

export function ReportDaysPicker({ days }: ReportDaysPickerProps) {
  const [, setSearchParams] = useSearchParams();

  return (
    <s-select
      label="Period"
      labelAccessibilityVisibility="exclusive"
      value={String(days)}
      onChange={(event) => {
        const value = event.currentTarget.value;
        setSearchParams((params) => {
          params.set(REPORT_DAYS_PARAM, value);
          return params;
        });
      }}
    >
      {REPORT_DAY_OPTIONS.map((option) => (
        <s-option key={option} value={String(option)}>
          {`Last ${option} days`}
        </s-option>
      ))}
    </s-select>
  );
}
