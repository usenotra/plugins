import { describe, expect, test } from "bun:test";
import { ricosToHtml } from "./ricos";

const text = (value: string, url?: string) => ({
  type: "TEXT",
  textData: { text: value, decorations: url ? [{ type: "LINK", linkData: { link: { url } } }] : [] },
});

describe("ricosToHtml", () => {
  test("turns headings, lists, links and images into the HTML the readiness checks read", () => {
    const html = ricosToHtml([
      { type: "HEADING", headingData: { level: 2 }, nodes: [text("Why?")] },
      { type: "BULLETED_LIST", nodes: [{ type: "LIST_ITEM", nodes: [{ type: "PARAGRAPH", nodes: [text("One")] }] }] },
      { type: "PARAGRAPH", nodes: [text("See "), text("this", "https://example.com/a?b=1&c=2")] },
      { type: "IMAGE", imageData: { altText: 'A "quoted" alt' } },
      { type: "IMAGE", imageData: {} },
    ]);
    expect(html).toBe(
      '<h2>Why?</h2><ul><li><p>One</p></li></ul><p>See <a href="https://example.com/a?b=1&amp;c=2">this</a></p><img alt="A &quot;quoted&quot; alt"><img>',
    );
  });

  test("escapes text and keeps the content of unknown nodes", () => {
    expect(ricosToHtml([{ type: "COLLAPSIBLE_LIST", nodes: [text("<script>")] }])).toBe("&lt;script&gt;");
  });
});
