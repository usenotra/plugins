/** Escapes text for a Markdown link label, so brackets in a product title don't end the link early. */
export function markdownLabel(value: string) {
  return value
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\[\]]/g, "\\$&");
}
