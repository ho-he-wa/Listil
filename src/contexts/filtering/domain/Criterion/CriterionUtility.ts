import { Logger } from "@/shared/infrastructure/logging/Logger";
import { parseInList } from "./CriterionParser";
import { NumberWithUnit } from "./NumberWithUnit";
import { TemporalValue } from "./TemporalValue";

export class CriterionUtility {
  public match(a: string, operator: string, b: string): boolean {
    Logger.debug(`CriterionUtility('${a}', '${operator}', '${b}')`);
    if (operator === "in") {
      const candidates = parseInList(b);
      return candidates.some((item) => this.match(a, "=", item));
    }
    if (operator === "between") {
      const bounds = parseInList(b);
      if (bounds.length !== 2) {
        return false;
      }
      return this.match(a, ">=", bounds[0]) && this.match(a, "<=", bounds[1]);
    }
    if (operator === "*=") {
      return a.includes(b);
    }
    if (operator === "=" || operator === "==") {
      const temporal = this.matchTemporal(a, operator, b);
      if (temporal !== null) {
        return temporal;
      }
      const numeric = this.matchNumeric(a, operator, b);
      if (numeric !== null) {
        return numeric;
      }
      return a === b;
    }
    if (operator === "!=") {
      const temporal = this.matchTemporal(a, operator, b);
      if (temporal !== null) {
        return temporal;
      }
      const numeric = this.matchNumeric(a, operator, b);
      if (numeric !== null) {
        return numeric;
      }
      return a !== b;
    }
    const temporal = this.matchTemporal(a, operator, b);
    if (temporal !== null) {
      return temporal;
    }
    const numeric = this.matchNumeric(a, operator, b);
    return numeric ?? false;
  }

  /**
   * 日付・時刻・日時の比較。両辺とも時間軸で、同じ kind なら比較結果。
   * 種類違い・片側のみ時間軸は false（年だけ拾う数値比較へ落とさない）。
   * 両辺とも時間軸でなければ null（数値へ委譲）。
   */
  private matchTemporal(
    a: string,
    operator: string,
    b: string
  ): boolean | null {
    const left = TemporalValue.of(a);
    const right = TemporalValue.of(b);
    if (!left && !right) {
      return null;
    }
    if (!left || !right || left.kind !== right.kind) {
      return false;
    }
    return this.compareRanks(left.rank, operator, right.rank);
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
    return this.compareRanks(left, operator, right);
  }

  private compareRanks(
    left: number,
    operator: string,
    right: number
  ): boolean | null {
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
