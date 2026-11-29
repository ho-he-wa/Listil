import { describe, expect, it } from "vitest";
import { evaluateItemMatch } from "./evaluateItemMatch";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";

function setting(
  partial: Partial<FilterSettingInterface>
): FilterSettingInterface {
  return {
    regex: null,
    criterion: "",
    marker: false,
    markerColor: "listil-custom-mark",
    invertMarkerColor: "listil-custom-mark",
    highlight: false,
    grayOut: false,
    hide: false,
    invertMatch: false,
    narrow: false,
    ...partial,
  };
}

describe("evaluateItemMatch", () => {
  it("テキストが正規表現に一致する", () => {
    const item = document.createElement("li");
    item.textContent = "hello world";
    const result = evaluateItemMatch(
      item,
      "hello world",
      setting({ regex: /world/ })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("text");
    expect(result.matchedElement).toBe(item);
    expect(result.isMatchedTarget).toBe(true);
    expect(result.isNotMatchedTarget).toBe(false);
  });

  it("invertMatch で一致・非一致が反転する", () => {
    const item = document.createElement("li");
    item.textContent = "hello";
    const result = evaluateItemMatch(
      item,
      "hello",
      setting({ regex: /world/, invertMatch: true })
    );
    expect(result.match).toBe(false);
    expect(result.source).toBeUndefined();
    expect(result.matchedElement).toBeUndefined();
    expect(result.isMatchedTarget).toBe(true);
    expect(result.isNotMatchedTarget).toBe(false);
  });

  it("form の value でマッチする", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.name = "token";
    input.value = "secret-token";
    item.appendChild(input);
    const result = evaluateItemMatch(
      item,
      "visible",
      setting({ regex: /secret-token/ })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("form");
    expect(result.matchedElement).toBe(input);
  });

  it("子孫要素の属性値でマッチする", () => {
    const item = document.createElement("li");
    const child = document.createElement("span");
    child.setAttribute("data-label", "alpha");
    item.appendChild(child);
    const result = evaluateItemMatch(
      item,
      "text",
      setting({ regex: /alpha/ })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("attribute");
    expect(result.matchedElement).toBe(child);
  });

  it("ルート自身の属性値でマッチする", () => {
    const item = document.createElement("li");
    item.setAttribute("data-label", "secret");
    item.textContent = "visible";
    const result = evaluateItemMatch(
      item,
      "visible",
      setting({ regex: /secret/ })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("attribute");
    expect(result.matchedElement).toBe(item);
  });

  it("name/id のない input の値でマッチする", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.value = "secret-token";
    item.appendChild(input);
    const result = evaluateItemMatch(
      item,
      "visible",
      setting({ regex: /secret-token/ })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("form");
    expect(result.matchedElement).toBe(input);
  });

  it("特殊条件ヒットでは source が criterion になる", () => {
    const item = document.createElement("li");
    item.id = "50650001";
    item.textContent = "x";
    const result = evaluateItemMatch(
      item,
      "x",
      setting({ criterion: "*@[id] >= 50650000" })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("criterion");
    expect(result.matchedElement).toBe(item);
  });
});
