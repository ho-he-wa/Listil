import { collectItemText } from "@/Dom/collectItemText";
import { extractValidFormElements } from "@/Dom/extractValidFormElements";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { CriterionFactory } from "../domain/Criterion/CriterionFactory";

/**
 * 何でヒットしたか。将来の可視／非表示テキスト分割に備え、いまの textContent 一致は `text`。
 */
export type ItemMatchSource = "text" | "form" | "attribute" | "criterion";

export type ItemMatchResult = {
  match: boolean;
  /** 未ヒット時は undefined */
  source: ItemMatchSource | undefined;
  /**
   * ヒットに紐づく要素。
   * - criterion: findIn が返した要素
   * - form: 値が一致したコントロール
   * - attribute: 属性を持つ要素
   * - text: 項目ルート（textContent 全体一致のため）
   */
  matchedElement: HTMLElement | undefined;
  isMatchedTarget: boolean;
  isNotMatchedTarget: boolean;
};

const ATTRIBUTE_MATCH_EXTRAS = ["href", "src"] as const;

/**
 * リスト項目に対するマッチ判定（副作用なしの判定部分）。
 * form / attribute の走査は DOM を読むが、書き換えはしない。
 *
 * 正規表現のテキスト対象は setting.includeHiddenText に従う。
 * form / attribute はそれぞれの include* フラグが true のときのみ。
 * 特殊条件（criterion）はフラグ対象外。
 */
export function evaluateItemMatch(
  item: HTMLElement,
  setting: FilterSettingInterface
): ItemMatchResult {
  let match = false;
  let source: ItemMatchSource | undefined;
  let matchedElement: HTMLElement | undefined;

  const text = collectItemText(item, setting.includeHiddenText);

  if (setting.regex && text.match(setting.regex) !== null) {
    match = true;
    source = "text";
    matchedElement = item;
  }

  if (setting.criterion) {
    const criterion = new CriterionFactory().create(setting.criterion);
    const found = criterion.findIn(item) ?? undefined;
    match = !!found;
    source = match ? "criterion" : undefined;
    matchedElement = found;
  }

  if (!match && setting.regex && setting.includeFormValues) {
    const formElements = extractValidFormElements(item, true);
    for (const [, formElement] of formElements) {
      if (formElement.value?.match(setting.regex) != null) {
        match = true;
        source = "form";
        matchedElement = formElement;
        break;
      }
    }
  }

  if (!match && setting.regex && setting.includeAttributes) {
    const hit = findAttributeMatch(item, setting.regex);
    if (hit) {
      match = true;
      source = "attribute";
      matchedElement = hit;
    }
  }

  const regexOrCriterion = setting.regex || setting.criterion;
  const isMatchedTarget = regexOrCriterion
    ? setting.invertMatch
      ? !match
      : match
    : false;
  const isNotMatchedTarget = regexOrCriterion
    ? setting.invertMatch
      ? match
      : !match
    : false;

  return {
    match,
    source,
    matchedElement,
    isMatchedTarget,
    isNotMatchedTarget,
  };
}

/** extractAttributeMaps と同じ対象属性で、ヒットした要素を返す */
function findAttributeMatch(
  item: HTMLElement,
  regex: RegExp
): HTMLElement | undefined {
  const elements: Element[] = [item, ...Array.from(item.querySelectorAll("*"))];
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) {
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const isTarget =
        attr.name.startsWith("data-") ||
        (ATTRIBUTE_MATCH_EXTRAS as readonly string[]).includes(attr.name);
      if (!isTarget) {
        continue;
      }
      if (attr.value.match(regex) != null) {
        return el;
      }
    }
  }
  return undefined;
}
