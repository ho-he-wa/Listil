import { Logger } from "@/shared/infrastructure/logging/Logger";
import { NumberWithUnit } from "./NumberWithUnit";

export class CriterionUtility {
  public match(a: string, operator: string, b: string): boolean {
    Logger.debug(`CriterionUtility('${a}', '${operator}', '${b}')`);
    const wkA = NumberWithUnit.of(a);
    const wkB = NumberWithUnit.of(b);
    if (!wkA || !wkB) {
      return false;
    }
    // 両方既知かつ次元が違う → 比較しない（g vs GB など）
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
        console.warn(`Unsupported operator: ${operator}`);
        return false;
    }
  }

  /**
   * 両辺とも同じ既知次元なら基準単位へ換算。どちらか未知なら生数値。
   */
  private comparableValue(
    self: NumberWithUnit,
    other: NumberWithUnit
  ): number {
    const bothKnownSame =
      self.dimension !== "unknown" &&
      other.dimension !== "unknown" &&
      self.dimension === other.dimension;
    return bothKnownSame ? self.toBase() : self.value;
  }
}
