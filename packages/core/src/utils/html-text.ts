const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

export function decodeEntities(value: string) {
  return value.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);
}

export function stripHtml(html: string) {
  return decodeEntities(
    html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export function wordCount(text: string) {
  const words = text.trim().split(/\s+/);
  return words[0] === "" ? 0 : words.length;
}

export function countTags(html: string, tag: string) {
  return (html.match(new RegExp(`<${tag}[\\s>]`, "gi")) ?? []).length;
}

export function htmlToMarkdown(html: string) {
  return decodeEntities(
    html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(
        /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi,
        (_, level: string, text: string) =>
          `\n\n${"#".repeat(Number(level) + 1)} ${text.replace(/<[^>]+>/g, "").trim()}\n\n`,
      )
      .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, text: string) => `\n- ${text.replace(/<[^>]+>/g, "").trim()}`)
      .replace(
        /<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
        (_, href: string, text: string) => `[${text.replace(/<[^>]+>/g, "").trim()}](${href})`,
      )
      .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
      .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "_$2_")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|ul|ol|table|tr)>/gi, "\n\n")
      .replace(/<\/t[dh]>/gi, " | ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}
