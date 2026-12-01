/** Turns what a merchant types, such as `https://www.example.com/en`, into `example.com`. */
export function normalizeDomain(input: string) {
  const value = input.trim().toLowerCase();
  if (!value) {
    return null;
  }
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}
