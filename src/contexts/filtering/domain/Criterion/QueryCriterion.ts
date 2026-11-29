import type { ExtractSpec, QueryAtom } from "./CriterionAst";
import { CriterionInterface } from "./CriterionInterface";
import { CriterionUtility } from "./CriterionUtility";

/**
 * 汎用クエリ条件: CSS セレクタで要素を選び、text/value/attr を比較する。
 */
export class QueryCriterion implements CriterionInterface {
  public readonly selector: string;
  public readonly extract: ExtractSpec;
  public readonly operator: string;
  public readonly value: string;
  private readonly util = new CriterionUtility();

  public constructor(atom: QueryAtom) {
    this.selector = atom.selector;
    this.extract = atom.extract;
    this.operator = atom.operator;
    this.value = atom.rhs;
  }

  public existsIn(element: HTMLElement): boolean {
    return !!this.findIn(element);
  }

  public findIn(element: HTMLElement): HTMLElement | undefined {
    const candidates: HTMLElement[] = [];
    try {
      if (element.matches(this.selector)) {
        candidates.push(element);
      }
    } catch {
      return undefined;
    }
    for (const el of Array.from(element.querySelectorAll(this.selector))) {
      if (el instanceof HTMLElement) {
        candidates.push(el);
      }
    }
    return candidates.find((el) => {
      const extracted = this.extractValue(el);
      return extracted != null && this.matchValue(extracted);
    });
  }

  public matchValue(target: string): boolean {
    return this.util.match(target, this.operator, this.value);
  }

  private extractValue(el: HTMLElement): string | undefined {
    switch (this.extract.kind) {
      case "text":
        return el.textContent ?? "";
      case "value": {
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement
        ) {
          return el.value;
        }
        return el.getAttribute("value") ?? undefined;
      }
      case "attr": {
        const v = el.getAttribute(this.extract.name);
        return v ?? undefined;
      }
    }
  }
}
