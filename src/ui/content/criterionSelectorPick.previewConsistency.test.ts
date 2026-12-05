/**
 * @vitest-environment jsdom
 *
 * Selector *@ プレビューが使うセレクタ候補と、組み立てた *@ 条件の
 * QueryCriterion.findIn が同じ要素を見るか検証する。
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "@/contexts/filtering/domain/Criterion/CriterionFactory";
import { QueryCriterion } from "@/contexts/filtering/domain/Criterion/QueryCriterion";
import {
  buildSelectorCriterion,
  resolveSelectorPickFromTarget,
  type ResolvedSelectorPick,
} from "./criterionSelectorPick";

const factory = new CriterionFactory();

/** previewElementsForSelector と同じ候補収集（モジュール非公開のため複製） */
function previewCandidates(item: HTMLElement, selector: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  try {
    if (item.matches(selector)) {
      out.push(item);
    }
    for (const el of Array.from(item.querySelectorAll(selector))) {
      if (el instanceof HTMLElement) {
        out.push(el);
      }
    }
  } catch {
    // ignore
  }
  return out;
}

function previewSelectorFromResolved(resolved: ResolvedSelectorPick): string {
  return resolved.useAttrSugar && resolved.extract.kind === "attr"
    ? `[${resolved.extract.name}]`
    : resolved.selector;
}

function assertPreviewSelectorMatchesParsed(
  resolved: ResolvedSelectorPick,
  keyword: string
): QueryCriterion {
  const built = buildSelectorCriterion(resolved, keyword);
  const criterion = factory.create(built);
  expect(criterion).toBeInstanceOf(QueryCriterion);
  const q = criterion as QueryCriterion;
  const previewSel = previewSelectorFromResolved(resolved);
  expect(q.selector).toBe(previewSel);
  expect(q.extract).toEqual(resolved.extract);
  return q;
}

describe("Selector *@ preview vs QueryCriterion consistency", () => {
  it("data-* sugar: preview selector equals parsed QueryCriterion.selector", () => {
    const item = document.createElement("li");
    const span = document.createElement("span");
    span.setAttribute("data-distance", "2.0km");
    span.textContent = "2.0km";
    item.appendChild(span);

    const resolved = resolveSelectorPickFromTarget(span, item)!;
    const q = assertPreviewSelectorMatchesParsed(resolved, "2.0km");
    expect(previewCandidates(item, q.selector)).toEqual([span]);
    expect(q.findIn(item)).toBe(span);
  });

  it("narrowed field-val: preview hits only wage cells across items", () => {
    const list = document.createElement("ul");
    list.innerHTML = `
      <li class="card">
        <div class="card-body">
          <div class="field"><span class="field-label">職種</span><span class="field-val">一般事務</span></div>
          <div class="field"><span class="field-label">賃金</span><span class="field-val">1,150円</span></div>
          <div class="field"><span class="field-label">求人数</span><span class="field-val">1名</span></div>
        </div>
      </li>
      <li class="card">
        <div class="card-body">
          <div class="field"><span class="field-label">職種</span><span class="field-val">営業</span></div>
          <div class="field"><span class="field-label">賃金</span><span class="field-val">2,000円</span></div>
          <div class="field"><span class="field-label">求人数</span><span class="field-val">3名</span></div>
        </div>
      </li>
    `;
    const items = Array.from(list.querySelectorAll("li"));
    const wage0 = items[0].querySelectorAll(".field-val")[1] as HTMLElement;
    const wage1 = items[1].querySelectorAll(".field-val")[1] as HTMLElement;

    const resolved = resolveSelectorPickFromTarget(wage0, items[0])!;
    const q = assertPreviewSelectorMatchesParsed(resolved, "1,150円");

    const previewHits = items.flatMap((it) =>
      previewCandidates(it, previewSelectorFromResolved(resolved))
    );
    expect(previewHits).toEqual([wage0, wage1]);

    // 実検索はキーワードで絞る（プレビューはセレクタ候補のみ）
    expect(q.findIn(items[0])).toBe(wage0);
    expect(q.findIn(items[1])).toBeUndefined();

    // キーワードを変えると別項目がヒット
    const q2 = factory.create(
      buildSelectorCriterion(resolved, "2,000円")
    ) as QueryCriterion;
    expect(q2.findIn(items[0])).toBeUndefined();
    expect(q2.findIn(items[1])).toBe(wage1);
  });

  it("input[name] value: preview candidates are the same elements findIn searches", () => {
    const item = document.createElement("li");
    const input = document.createElement("input");
    input.name = "len";
    input.value = "1.5";
    item.appendChild(input);

    const resolved = resolveSelectorPickFromTarget(input, item)!;
    const q = assertPreviewSelectorMatchesParsed(resolved, "1.5");
    expect(previewCandidates(item, q.selector)).toEqual([input]);
    expect(q.findIn(item)).toBe(input);
  });

  it("placeholder keyword still parses; findIn may not match real values", () => {
    const item = document.createElement("li");
    const span = document.createElement("span");
    span.className = "price";
    span.textContent = "100";
    item.appendChild(span);

    const resolved = resolveSelectorPickFromTarget(span, item)!;
    const q = assertPreviewSelectorMatchesParsed(resolved, "");
    expect(previewCandidates(item, q.selector)).toEqual([span]);
    // {keyword} は実テキストと一致しない
    expect(q.findIn(item)).toBeUndefined();
  });

  it("non-sugar attr extract keeps selector aligned with preview", () => {
    // resolve は data-* を糖衣にするので、明示構築で attr(...) 経路を確認
    const resolved: ResolvedSelectorPick = {
      selector: "span.tag",
      extract: { kind: "attr", name: "data-kind" },
      useAttrSugar: false,
    };
    const item = document.createElement("li");
    item.innerHTML =
      '<span class="tag" data-kind="food">Food</span><span class="tag" data-kind="drink">Drink</span>';
    const food = item.querySelector("span") as HTMLElement;

    const q = assertPreviewSelectorMatchesParsed(resolved, "food");
    expect(previewCandidates(item, q.selector)).toHaveLength(2);
    expect(q.findIn(item)).toBe(food);
  });
});
