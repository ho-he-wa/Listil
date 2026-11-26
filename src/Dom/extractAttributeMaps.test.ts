/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { extractAttributeMaps } from "./extractAttributeMaps";

describe("extractAttributeMaps", () => {
  it("ルート要素自身の data-* を含める", () => {
    const li = document.createElement("li");
    li.setAttribute("data-label", "secret");
    li.textContent = "text";
    const maps = extractAttributeMaps(li);
    expect(maps.some((m) => m.get("data-label") === "secret")).toBe(true);
  });
});
