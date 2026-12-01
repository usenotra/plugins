import type { RicosNode } from "../types/wix";
import { escapeHtml } from "./html";

const TAGS: Record<string, string> = {
  PARAGRAPH: "p",
  BULLETED_LIST: "ul",
  ORDERED_LIST: "ol",
  LIST_ITEM: "li",
  BLOCKQUOTE: "blockquote",
  TABLE: "table",
  TABLE_ROW: "tr",
  TABLE_CELL: "td",
};

function nodeHtml(node: RicosNode): string {
  const inner = ricosToHtml(node.nodes ?? []);
  if (node.type === "TEXT") {
    const text = escapeHtml(node.textData?.text ?? "");
    const link = node.textData?.decorations?.find((decoration) => decoration.type === "LINK")?.linkData?.link?.url;
    return link ? `<a href="${escapeHtml(link)}">${text}</a>` : text;
  }
  if (node.type === "HEADING") {
    const level = Math.min(Math.max(node.headingData?.level ?? 2, 1), 6);
    return `<h${level}>${inner}</h${level}>`;
  }
  if (node.type === "IMAGE") {
    const alt = node.imageData?.altText?.trim();
    return alt ? `<img alt="${escapeHtml(alt)}">` : "<img>";
  }
  const tag = TAGS[node.type];
  return tag ? `<${tag}>${inner}</${tag}>` : inner;
}

/** Turns Wix rich content (Ricos) into the HTML subset the readiness checks read. */
export function ricosToHtml(nodes: ReadonlyArray<RicosNode>): string {
  return nodes.map(nodeHtml).join("");
}
