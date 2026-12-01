import { describe, expect, test } from "bun:test";
import { articleChecks, productChecks, productReport } from "./readiness";

const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

describe("articleChecks", () => {
  test("passes a complete article and tells own links from outside sources", () => {
    const html =
      `<p>${words(40)}</p><h2>How does it work?</h2><p>${words(300)}</p><h2>Steps</h2><ul><li>a</li></ul>` +
      `<h3>More</h3><p>${words(300)}</p><a href="/pricing">pricing</a> <a href="https://www.example.com/x">own</a> <a href="https://study.org">study</a>`;
    const checks = articleChecks(
      { id: "1", title: "t", url: null, adminUrl: "", html, excerpt: "e", hasAuthor: true, coverAlt: "alt" },
      ["example.com"],
    );
    expect(checks.filter((check) => !check.passed).map((check) => check.id)).toEqual([]);
  });

  test("counts a question heading that has bold text or a link inside", () => {
    const html = '<h2>What is <strong>Webflow</strong>?</h2><h3>Is it <a href="/x">free</a> ?</h3><h2>Plain</h2>';
    const checks = articleChecks({ id: "1", title: "t", url: null, adminUrl: "", html }, []);
    expect(checks.find((check) => check.id === "question-headings")?.passed).toBe(true);
  });

  test("leaves out checks the platform has no data for", () => {
    const checks = articleChecks({ id: "1", title: "t", url: null, adminUrl: "", html: "<p>x</p>" }, []);
    expect(checks.map((check) => check.id)).not.toContain("author");
    expect(checks.map((check) => check.id)).not.toContain("image-alt");
    expect(checks.find((check) => check.id === "sources")?.passed).toBe(false);
  });
});

describe("productChecks", () => {
  test("fails missing alt text and skips unknown brand and identifier", () => {
    const checks = productChecks({
      id: "p",
      title: "p",
      url: null,
      adminUrl: "",
      descriptionHtml: `<p>${words(120)}</p><ul><li>a</li><li>b</li><li>c</li></ul>`,
      imageAlts: ["front", null],
      published: true,
    });
    expect(checks.find((check) => check.id === "image-alt")?.passed).toBe(false);
    expect(checks.map((check) => check.id)).not.toContain("brand");
    expect(checks.map((check) => check.id)).not.toContain("gtin");
  });

  test("sorts the lowest scores first and counts failing items per check", () => {
    const base = { url: null, adminUrl: "", imageAlts: ["a", "b"], published: true };
    const report = productReport([
      {
        ...base,
        id: "good",
        title: "good",
        descriptionHtml: `<p>${words(120)}</p><ul><li>a</li><li>b</li><li>c</li></ul>`,
      },
      { ...base, id: "thin", title: "thin", descriptionHtml: "<p>short</p>" },
    ]);
    expect(report.items.map((item) => item.id)).toEqual(["thin", "good"]);
    expect(report.issues.find((issue) => issue.id === "description-length")?.failing).toBe(1);
  });
});
