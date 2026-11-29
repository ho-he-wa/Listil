/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { evaluateItemMatch } from "./evaluateItemMatch";

function setting(
  partial: Partial<FilterSettingInterface>
): FilterSettingInterface {
  return {
    ...defaultSetting,
    marker: false,
    ...partial,
  };
}

describe("evaluateItemMatch", () => {
  it("テキストが正規表現に一致する", () => {
    const item = document.createElement("li");
    item.textContent = "hello world";
    document.body.appendChild(item);
    const result = evaluateItemMatch(item, setting({ regex: /world/ }));
    expect(result.match).toBe(true);
    expect(result.source).toBe("text");
    expect(result.matchedElement).toBe(item);
    expect(result.isMatchedTarget).toBe(true);
    expect(result.isNotMatchedTarget).toBe(false);
    item.remove();
  });

  it("invertMatch で一致・非一致が反転する", () => {
    const item = document.createElement("li");
    item.textContent = "hello";
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /world/, invertMatch: true })
    );
    expect(result.match).toBe(false);
    expect(result.source).toBeUndefined();
    expect(result.matchedElement).toBeUndefined();
    expect(result.isMatchedTarget).toBe(true);
    expect(result.isNotMatchedTarget).toBe(false);
    item.remove();
  });

  it("既定では非表示テキストにマッチしない", () => {
    const item = document.createElement("li");
    item.innerHTML = `<span>visible</span><span style="display:none">secret</span>`;
    document.body.appendChild(item);
    const result = evaluateItemMatch(item, setting({ regex: /secret/ }));
    expect(result.match).toBe(false);
    item.remove();
  });

  it("includeHiddenText で非表示テキストにもマッチする", () => {
    const item = document.createElement("li");
    item.innerHTML = `<span>visible</span><span style="display:none">secret</span>`;
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /secret/, includeHiddenText: true })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("text");
    item.remove();
  });

  it("既定では form value にマッチしない", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.name = "token";
    input.value = "secret-token";
    item.appendChild(input);
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /secret-token/ })
    );
    expect(result.match).toBe(false);
    item.remove();
  });

  it("includeFormValues で form の value にマッチする", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.name = "token";
    input.value = "secret-token";
    item.appendChild(input);
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /secret-token/, includeFormValues: true })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("form");
    expect(result.matchedElement).toBe(input);
    item.remove();
  });

  it("既定では属性値にマッチしない", () => {
    const item = document.createElement("li");
    const child = document.createElement("span");
    child.setAttribute("data-label", "alpha");
    item.appendChild(child);
    document.body.appendChild(item);
    const result = evaluateItemMatch(item, setting({ regex: /alpha/ }));
    expect(result.match).toBe(false);
    item.remove();
  });

  it("includeAttributes で子孫要素の属性値にマッチする", () => {
    const item = document.createElement("li");
    const child = document.createElement("span");
    child.setAttribute("data-label", "alpha");
    item.appendChild(child);
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /alpha/, includeAttributes: true })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("attribute");
    expect(result.matchedElement).toBe(child);
    item.remove();
  });

  it("includeAttributes でルート自身の属性値にマッチする", () => {
    const item = document.createElement("li");
    item.setAttribute("data-label", "secret");
    item.textContent = "visible";
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /secret/, includeAttributes: true })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("attribute");
    expect(result.matchedElement).toBe(item);
    item.remove();
  });

  it("includeFormValues で name/id のない input の値にマッチする", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.value = "secret-token";
    item.appendChild(input);
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ regex: /secret-token/, includeFormValues: true })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("form");
    expect(result.matchedElement).toBe(input);
    item.remove();
  });

  it("特殊条件ヒットでは source が criterion になる（includes 不要）", () => {
    const item = document.createElement("li");
    item.id = "50650001";
    item.textContent = "x";
    document.body.appendChild(item);
    const result = evaluateItemMatch(
      item,
      setting({ criterion: "*@[id] >= 50650000" })
    );
    expect(result.match).toBe(true);
    expect(result.source).toBe("criterion");
    expect(result.matchedElement).toBe(item);
    item.remove();
  });
});
