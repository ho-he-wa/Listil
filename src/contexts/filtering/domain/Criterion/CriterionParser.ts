import type {
  CriterionAtom,
  CriterionExpr,
  ExtractSpec,
  QueryAtom,
} from "./CriterionAst";

const OP_PATTERN = String.raw`\*=|==|!=|>=|<=|=|>|<|between|in`;
const ATTR_OMIT_SELECTOR = /^\[([a-zA-Z_:][\w:-]*)\]$/;

/**
 * 特殊条件文字列を AST にパースする。
 * 受理: `*@...` / `*~...`。将来の `(...)` / AND/OR は未対応で弾く。
 */
export function parseCriterion(str: string): CriterionExpr {
  const trimmed = str.trim();
  if (!trimmed.startsWith("*")) {
    throw new Error("criterion must start with *");
  }
  const body = trimmed.slice(1).trimStart();
  if (body.startsWith("(")) {
    throw new Error("grouped expressions are not supported yet");
  }
  if (body.startsWith("~")) {
    return { type: "atom", atom: parseDispAtom(body.slice(1).trimStart()) };
  }
  if (body.startsWith("@")) {
    return { type: "atom", atom: parseQueryAtom(body.slice(1).trimStart()) };
  }
  throw new Error("not supported.");
}

function parseDispAtom(atomBody: string): CriterionAtom {
  const matches = atomBody.match(
    new RegExp(String.raw`^(\S+?)\s*(${OP_PATTERN})\s*(.+)$`)
  );
  if (!matches) {
    throw new Error("invalid hint criterion.");
  }
  const operator = matches[2].trim();
  const rhs = matches[3].trim();
  assertValidRhs(operator, rhs);
  return {
    type: "disp",
    hint: matches[1].trim(),
    operator,
    rhs,
  };
}

function parseQueryAtom(atomBody: string): QueryAtom {
  // extract を先に確定し、セレクタ内の `>` / `<`（CSS 結合子）を演算子と誤認しない
  const withExtract = atomBody.match(
    new RegExp(
      String.raw`^(.*?)\s+(text|value|attr\(([^)]+)\))\s+(${OP_PATTERN})\s+(.+)$`,
      "s"
    )
  );
  if (withExtract) {
    const selector = withExtract[1].trim();
    const operator = withExtract[4].trim();
    const rhs = withExtract[5].trim();
    if (!selector) {
      throw new Error("invalid query criterion.");
    }
    assertValidRhs(operator, rhs);
    return {
      type: "query",
      selector,
      extract: parseExtract(withExtract[2], withExtract[3]),
      operator,
      rhs,
    };
  }

  // 糖衣: @[attrName] <op> <rhs> → attr(attrName)
  const sugar = atomBody.match(
    new RegExp(String.raw`^(\[[a-zA-Z_:][\w:-]*\])\s+(${OP_PATTERN})\s+(.+)$`)
  );
  if (sugar) {
    const left = sugar[1];
    const omit = left.match(ATTR_OMIT_SELECTOR);
    const operator = sugar[2].trim();
    const rhs = sugar[3].trim();
    if (omit) {
      assertValidRhs(operator, rhs);
      return {
        type: "query",
        selector: left,
        extract: { kind: "attr", name: omit[1] },
        operator,
        rhs,
      };
    }
  }

  throw new Error("invalid query criterion: extract required");
}

function parseExtract(token: string, attrName: string | undefined): ExtractSpec {
  if (token === "text") {
    return { kind: "text" };
  }
  if (token === "value") {
    return { kind: "value" };
  }
  if (token.startsWith("attr(") && attrName) {
    return { kind: "attr", name: attrName };
  }
  throw new Error("invalid extract");
}

function assertValidRhs(operator: string, rhs: string): void {
  if (operator === "between") {
    if (!/^\(.*\)$/.test(rhs) || parseInList(rhs).length !== 2) {
      throw new Error("invalid between rhs");
    }
    return;
  }
  if (operator !== "in") {
    return;
  }
  if (!/^\(.*\)$/.test(rhs) || parseInList(rhs).length === 0) {
    throw new Error("invalid in-list rhs");
  }
}

/** `in (a, b, c)` の括弧内を候補配列にする */
export function parseInList(rhs: string): string[] {
  const wrapped = rhs.trim().match(/^\((.*)\)$/s);
  if (!wrapped) {
    return [];
  }
  return wrapped[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
