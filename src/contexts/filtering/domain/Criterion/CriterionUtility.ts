import { Logger } from "@/shared/infrastructure/logging/Logger";
import { parseInList } from "./CriterionParser";
import { NumberWithUnit } from "./NumberWithUnit";

export class CriterionUtility {
  public match(a: string, operator: string, b: string): boolean {
    Logger.debug(`CriterionUtility('${a}', '${operator}', '${b}')`);
    if (operator === "in") {
      const candidates = parseInList(b);
      return candidates.some((item) => this.match(a, "=", item));
    }
    if (operator === "*=") {
      return a.includes(b);
    }
    if (operator === "=" || operator === "==") {
      const numeric = this.matchNumeric(a, operator, b);
      if (numeric !== null) {
        return numeric;
      }
      return a === b;
    }
    if (operator === "!=") {
      const numeric = this.matchNumeric(a, operator, b);
      if (numeric !== null) {
        return numeric;
      }
      return a !== b;
    }
    const numeric = this.matchNumeric(a, operator, b);
    return numeric ?? false;
  }

  /**
   * 数値比較。どちらかが数値化できない、または次元不一致なら null。
   */
  private matchNumeric(
    a: string,
    operator: string,
    b: string
  ): boolean | null {
    const wkA = NumberWithUnit.of(a);
    const wkB = NumberWithUnit.of(b);
    if (!wkA || !wkB) {
      return null;
    }
    if (
      wkA.dimension !== "unknown" &&
      wkB.dimension !== "unknown" &&
      wkA.dimension !== wkB.dimension
    ) {
      return false;
    }
    const left = this.comparableValue(wkA, wkB);
    const right = this.comparableValue(wkB, wkA);
    switch (operator) {
      case "=":
      case "==":
        return left == right;
      case "!=":
        return left != right;
      case ">":
        return left > right;
      case ">=":
        return left >= right;
      case "<":
        return left < right;
      case "<=":
        return left <= right;
      default:
        return null;
    }
  }

  /**
   * 同じ既知次元どうし、または count と単位なし数値は基準換算して比較。
   * それ以外で未知が混ざる場合は生数値。
   */
  private comparableValue(
    self: NumberWithUnit,
    other: NumberWithUnit
  ): number {
    const bothKnownSame =
      self.dimension !== "unknown" &&
      other.dimension !== "unknown" &&
      self.dimension === other.dimension;
    if (bothKnownSame) {
      return self.toBase();
    }
    if (self.dimension === "count" && other.dimension === "unknown") {
      return self.toBase();
    }
    if (self.dimension === "unknown" && other.dimension === "count") {
      return self.value;
    }
    return self.value;
  }
}
