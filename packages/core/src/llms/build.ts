import type { LlmsTxtInput } from "../types/llms";

/** Escapes text for a Markdown link label, so brackets in a product title don't end the link early. */
export function markdownLabel(value: string) {
  return line(value).replace(/[\\[\]]/g, (char) => `\\${char}`);
}

function line(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function buildLlmsTxt(input: LlmsTxtInput) {
  const parts = [`# ${line(input.title)}`];
  if (input.summary) {
    parts.push(`> ${line(input.summary)}`);
  }
  if (input.details) {
    parts.push(input.details.trim());
  }
  for (const section of input.sections) {
    if (section.links.length === 0) {
      continue;
    }
    const links = section.links.map((link) => {
      const description = link.description ? `: ${line(link.description).slice(0, 200)}` : "";
      return `- [${markdownLabel(link.title)}](${link.url})${description}`;
    });
    parts.push(`## ${section.title}\n\n${links.join("\n")}`);
  }
  return `${parts.join("\n\n")}\n`;
}
