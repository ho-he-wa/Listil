import { describe, expect, it } from "vitest";
import { patternCriteriaHelpHtml } from "./patternCriteriaHelp";

describe("patternCriteriaHelpHtml", () => {
  it("basic は平易な案内と Details への誘導のみ", () => {
    const html = patternCriteriaHelpHtml("basic");
    expect(html).toContain("Search tips");
    expect(html).toContain("plain text");
    expect(html).toContain("apple|orange");
    expect(html).toContain("foo.*bar");
    expect(html).toContain("For other special search methods");
    expect(html).toContain("Details");
    expect(html).not.toContain("*@span.distance");
    expect(html).not.toContain("foo|bar");
  });

  it("Details パネルはキーワード分離と特殊条件例を含む", () => {
    const html = patternCriteriaHelpHtml("advanced");
    expect(html).toContain("Criteria syntax");
    expect(html).toContain(".*");
    expect(html).toContain("foo|bar");
    expect(html).toContain("*@span.distance");
    expect(html).toContain("*~Distance");
    expect(html).toContain("table column");
    expect(html).toContain("Dates/times");
    expect(html).toContain("2024-01-15");
    expect(html).toContain("between (lo, hi)");
  });
});
