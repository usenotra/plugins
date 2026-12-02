const ATTRIBUTE_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  '"': "&quot;",
  "'": "&#39;",
  "<": "&lt;",
  ">": "&gt;",
};
const ATTRIBUTE_ESCAPE_PATTERN = /[&"'<>]/g;

const escapeAttribute = (value: string) =>
  value.replace(ATTRIBUTE_ESCAPE_PATTERN, (character) => ATTRIBUTE_ESCAPES[character] ?? character);

export interface TrackerScript {
  readonly webKey: string;
  /** The script URL from Notra's ingest setup, which always serves the current build. */
  readonly src: string;
  readonly api: string;
}

/** The notra.js tag built only from what Notra's API returned, so no script version is baked into the plugin. */
export function trackerScriptTag({ webKey, src, api }: TrackerScript) {
  return `<script defer src="${escapeAttribute(src)}" data-key="${escapeAttribute(webKey)}" data-api="${escapeAttribute(api)}"></script>`;
}
