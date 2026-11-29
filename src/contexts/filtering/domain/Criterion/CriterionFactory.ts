import { Logger } from "@/shared/infrastructure/logging/Logger";
import { CriterionInterface } from "./CriterionInterface";
import { parseCriterion } from "./CriterionParser";
import { DispCriterion } from "./DispCriterion";
import { QueryCriterion } from "./QueryCriterion";

/**
 * 特殊条件
 */
export class CriterionFactory {
  public constructor() {}

  public create(str: string): CriterionInterface {
    Logger.debug(`CriterionFactory.create('${str}')`);
    const expr = parseCriterion(str);
    if (expr.type !== "atom") {
      throw new Error("not supported.");
    }
    const atom = expr.atom;
    if (atom.type === "disp") {
      return DispCriterion.fromAtom(atom.hint, atom.operator, atom.rhs);
    }
    return new QueryCriterion(atom);
  }

  /** 特殊条件文字列を検証する。不正なら null */
  public tryCreate(str: string): CriterionInterface | null {
    try {
      return this.create(str);
    } catch {
      return null;
    }
  }
}
