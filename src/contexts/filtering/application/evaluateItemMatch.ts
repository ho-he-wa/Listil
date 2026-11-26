import { CriterionFactory } from "../domain/Criterion/CriterionFactory";
import { extractAttributeMaps } from "@/Dom/extractAttributeMaps";
import { extractValidFormElements } from "@/Dom/extractValidFormElements";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";

export type ItemMatchResult = {
  match: boolean;
  elementMatchedCriterion: HTMLElement | undefined;
  isMatchedTarget: boolean;
  isNotMatchedTarget: boolean;
};

/**
 * リスト項目に対するマッチ判定（副作用なしの判定部分）。
 * form / attribute の走査は DOM を読むが、書き換えはしない。
 */
export function evaluateItemMatch(
  item: HTMLElement,
  text: string,
  setting: FilterSettingInterface
): ItemMatchResult {
  let match = false;
  if (setting.regex) {
    match = text.match(setting.regex) !== null;
  }

  let elementMatchedCriterion: HTMLElement | undefined;
  if (setting.criterion) {
    const criterion = new CriterionFactory().create(setting.criterion);
    elementMatchedCriterion = criterion.findIn(item) ?? undefined;
    match = !!elementMatchedCriterion;
  }

  if (!match && setting.regex) {
    const formElements = extractValidFormElements(item, true);
    match = Array.from(formElements).some(([, formElement]) => {
      return formElement.value?.match(setting.regex!) !== null;
    });
  }

  if (!match && setting.regex) {
    const attributeMaps = extractAttributeMaps(item);
    match = attributeMaps.some((attributeMap) => {
      return Array.from(attributeMap).some(([, attribute]) => {
        return attribute.match(setting.regex!) !== null;
      });
    });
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
    elementMatchedCriterion,
    isMatchedTarget,
    isNotMatchedTarget,
  };
}
