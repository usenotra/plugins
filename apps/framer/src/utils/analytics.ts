const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export function percentChange(value: number, previous: number) {
  if (previous === 0) {
    return null;
  }
  return (value - previous) / previous;
}

export function countryName(code: string) {
  try {
    return countryNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function capitalize(value: string) {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;
}
