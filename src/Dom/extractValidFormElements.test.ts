/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { extractValidFormElements } from "./extractValidFormElements";

describe("extractValidFormElements", () => {
  it("name/id のない input も値マッチ用に含める", () => {
    const li = document.createElement("li");
    const input = document.createElement("input");
    input.value = "secret";
    li.appendChild(input);
    const map = extractValidFormElements(li, true);
    expect([...map.values()].some((el) => el.value === "secret")).toBe(true);
  });

  it("ルート自身がフォーム要素なら含める", () => {
    const input = document.createElement("input");
    input.name = "price";
    input.value = "10";
    const map = extractValidFormElements(input, true);
    expect(map.get("price")?.value).toBe("10");
  });
});
