/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildSelectorCriterion,
  buildSelectorValuesCriterion,
  collectSelectorExtractedValues,
  resolveSelectorPickFromTarget,
  startCriterionSelectorPick,
  cancelCriterionSelectorPick,
} from "./criterionSelectorPick";
import { parsePatternInput } from "./parsePatternInput";

describe("resolveSelectorPickFromTarget", () => {
  it("prefers data-* attribute sugar", () => {
    const item = document.createElement("li");
    const span = document.createElement("span");
    span.setAttribute("data-distance", "2.0km");
    span.textContent = "2.0km";
    item.appendChild(span);

    const resolved = resolveSelectorPickFromTarget(span, item);
    expect(resolved).toEqual({
      selector: "[data-distance]",
      extract: { kind: "attr", name: "data-distance" },
      useAttrSugar: true,
    });
  });

  it("uses tag.class for stable class names", () => {
    const item = document.createElement("li");
    const span = document.createElement("span");
    span.className = "distance";
    span.textContent = "2.0km";
    item.appendChild(span);

    const resolved = resolveSelectorPickFromTarget(span, item);
    expect(resolved?.selector).toBe("span.distance");
    expect(resolved?.extract).toEqual({ kind: "text" });
    expect(resolved?.useAttrSugar).toBe(false);
  });

  it("uses input[name] with value extract", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.name = "len";
    input.value = "1.5";
    item.appendChild(input);

    const resolved = resolveSelectorPickFromTarget(input, item);
    expect(resolved?.selector).toBe('input[name="len"]');
    expect(resolved?.extract).toEqual({ kind: "value" });
  });

  it("skips listil data attributes", () => {
    const item = document.createElement("li");
    const span = document.createElement("span");
    span.setAttribute("data-listil-owned", "1");
    span.className = "price";
    span.textContent = "100";
    item.appendChild(span);

    const resolved = resolveSelectorPickFromTarget(span, item);
    expect(resolved?.useAttrSugar).toBe(false);
    expect(resolved?.selector).toBe("span.price");
  });

  it("narrows shared field-val to the wage field only", () => {
    const item = document.createElement("li");
    item.className = "card";
    item.innerHTML = `
      <div class="card-body">
        <div class="field"><span class="field-label">職種</span><span class="field-val">一般事務</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">1,150円</span></div>
        <div class="field"><span class="field-label">求人数</span><span class="field-val">1名</span></div>
      </div>
    `;
    const wage = item.querySelectorAll(".field-val")[1] as HTMLElement;
    const resolved = resolveSelectorPickFromTarget(wage, item);
    expect(resolved?.useAttrSugar).toBe(false);
    expect(resolved?.selector).toContain("field-val");
    expect(item.querySelectorAll(resolved!.selector)).toHaveLength(1);
    expect(item.querySelector(resolved!.selector)).toBe(wage);
  });
});

describe("buildSelectorCriterion", () => {
  it("builds attribute sugar with placeholder when keyword is empty", () => {
    expect(
      buildSelectorCriterion(
        {
          selector: "[data-distance]",
          extract: { kind: "attr", name: "data-distance" },
          useAttrSugar: true,
        },
        ""
      )
    ).toBe("*@[data-distance] *= {keyword}");
  });

  it("builds text extract criterion", () => {
    const built = buildSelectorCriterion(
      {
        selector: "span.distance",
        extract: { kind: "text" },
        useAttrSugar: false,
      },
      "2.5km"
    );
    expect(built).toBe("*@span.distance text *= 2.5km");
    expect(parsePatternInput(built).ok).toBe(true);
  });

  it("builds narrowed child-combinator selector that still parses", () => {
    const item = document.createElement("li");
    item.innerHTML = `
      <div class="card-body">
        <div class="field"><span class="field-label">職種</span><span class="field-val">一般事務</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">1,150円</span></div>
      </div>
    `;
    const wage = item.querySelectorAll(".field-val")[1] as HTMLElement;
    const resolved = resolveSelectorPickFromTarget(wage, item)!;
    const built = buildSelectorCriterion(resolved, "1,150円");
    expect(built).toContain(">");
    expect(parsePatternInput(built).ok).toBe(true);
  });

  it("builds value extract criterion", () => {
    const built = buildSelectorCriterion(
      {
        selector: 'input[name="len"]',
        extract: { kind: "value" },
        useAttrSugar: false,
      },
      "1.5km"
    );
    expect(built).toBe('*@input[name="len"] value *= 1.5km');
    expect(parsePatternInput(built).ok).toBe(true);
  });
});

describe("buildSelectorValuesCriterion", () => {
  const textResolved = {
    selector: "span.distance",
    extract: { kind: "text" as const },
    useAttrSugar: false,
  };

  it("デフォルト in で複数値", () => {
    const built = buildSelectorValuesCriterion(textResolved, [
      "2.0km",
      "1.5km",
    ]);
    expect(built).toBe("*@span.distance text in (2.0km, 1.5km)");
    expect(parsePatternInput(built).ok).toBe(true);
  });

  it("*= / > は先頭1件", () => {
    expect(
      buildSelectorValuesCriterion(textResolved, ["2.0km", "3.0km"], {
        operator: "*=",
      })
    ).toBe("*@span.distance text *= 2.0km");
    expect(
      buildSelectorValuesCriterion(textResolved, ["2.0km"], { operator: ">" })
    ).toBe("*@span.distance text > 2.0km");
  });

  it("糖衣 attr の in", () => {
    const built = buildSelectorValuesCriterion(
      {
        selector: "[data-kind]",
        extract: { kind: "attr", name: "data-kind" },
        useAttrSugar: true,
      },
      ["food", "drink"]
    );
    expect(built).toBe("*@[data-kind] in (food, drink)");
    expect(parsePatternInput(built).ok).toBe(true);
  });
});

describe("collectSelectorExtractedValues", () => {
  it("text 抽出のユニーク値を辞書順で返す", () => {
    const list = document.createElement("ul");
    list.innerHTML = `
      <li><span class="distance">2.0km</span></li>
      <li><span class="distance">1.5km</span></li>
      <li><span class="distance">2.0km</span></li>
    `;
    document.body.appendChild(list);
    const got = collectSelectorExtractedValues(list, {
      selector: "span.distance",
      extract: { kind: "text" },
      useAttrSugar: false,
    });
    expect(got.status).toBe("ok");
    expect(got.values).toEqual(["1.5km", "2.0km"]);
    list.remove();
  });

  it("attr 糖衣の値を集める", () => {
    const list = document.createElement("ul");
    list.innerHTML = `
      <li><span data-kind="food">A</span></li>
      <li><span data-kind="drink">B</span></li>
    `;
    document.body.appendChild(list);
    const got = collectSelectorExtractedValues(list, {
      selector: "[data-kind]",
      extract: { kind: "attr", name: "data-kind" },
      useAttrSugar: true,
    });
    expect(got.status).toBe("ok");
    expect(got.values).toEqual(["drink", "food"]);
    list.remove();
  });
});

describe("startCriterionSelectorPick", () => {
  afterEach(() => {
    cancelCriterionSelectorPick();
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("ピック結果に resolved と collected を載せる", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    list.innerHTML = `
      <li><span class="distance">2.0km</span></li>
      <li><span class="distance">1.5km</span></li>
    `;
    document.body.appendChild(list);
    const onPicked = vi.fn();
    startCriterionSelectorPick({
      targetList: list,
      onPicked,
    });
    vi.runAllTimers();
    list.querySelector("span")!.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 8, clientY: 9 })
    );
    expect(onPicked).toHaveBeenCalledTimes(1);
    const result = onPicked.mock.calls[0][0];
    expect(result.resolved.selector).toBe("span.distance");
    expect(result.collected.status).toBe("ok");
    expect(result.collected.values).toEqual(["1.5km", "2.0km"]);
    expect(result.clientX).toBe(8);
    expect(result.clientY).toBe(9);
  });

  it("リスト外クリックはピックを解除する", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    list.innerHTML = `<li><span class="distance">2.0km</span></li>`;
    const outside = document.createElement("p");
    document.body.append(list, outside);
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startCriterionSelectorPick({
      targetList: list,
      onPicked,
      onCancel,
    });
    vi.advanceTimersByTime(0);
    outside.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPicked).not.toHaveBeenCalled();
    list.remove();
    outside.remove();
  });

  it("ピック後の click を抑止してリンク遷移を防ぐ", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    list.innerHTML = `
      <li><a class="distance" href="https://example.com/a">2.0km</a></li>
      <li><a class="distance" href="https://example.com/b">1.5km</a></li>
    `;
    document.body.appendChild(list);
    const onPicked = vi.fn();
    startCriterionSelectorPick({
      targetList: list,
      onPicked,
    });
    vi.advanceTimersByTime(0);
    const link = list.querySelector("a")!;
    link.dispatchEvent(
      new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true,
        clientX: 8,
        clientY: 9,
      })
    );
    expect(onPicked).toHaveBeenCalledTimes(1);
    const click = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      clientX: 8,
      clientY: 9,
    });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
});
