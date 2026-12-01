/** The next patch version after the highest of `versions`, or `first` when there are none. */
export function nextPatchVersion(versions: ReadonlyArray<string>, first: string) {
  const parsed = versions
    .map((version) => version.split(".").map(Number))
    .filter((parts) => parts.length === 3 && parts.every(Number.isInteger));
  if (parsed.length === 0) {
    return first;
  }
  const [major = 1, minor = 0, patch = 0] =
    parsed.sort((a, b) => (b[0] ?? 0) - (a[0] ?? 0) || (b[1] ?? 0) - (a[1] ?? 0) || (b[2] ?? 0) - (a[2] ?? 0))[0] ?? [];
  return `${major}.${minor}.${patch + 1}`;
}
