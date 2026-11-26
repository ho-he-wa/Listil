import { CriterionFactory } from "@/contexts/filtering/domain/Criterion/CriterionFactory";

export type PatternParseResult =
  | { ok: true; regex: RegExp | null; criterion: string }
  | { ok: false; regex: null; criterion: string };

/**
 * 基本／Advanced 共通のパターン入力解釈。
 * - 空: 条件なし
 * - `*` 始まり: criterion（CriterionFactory で構文検証）
 * - それ以外: 大文字小文字無視の RegExp（不正なら ok:false）
 */
export function parsePatternInput(raw: string): PatternParseResult {
  const str = raw.trim();
  if (str === "") {
    return { ok: true, regex: null, criterion: "" };
  }
  if (str.charAt(0) === "*") {
    if (new CriterionFactory().tryCreate(str) == null) {
      return { ok: false, regex: null, criterion: "" };
    }
    return { ok: true, regex: null, criterion: str };
  }
  try {
    return { ok: true, regex: new RegExp(str, "i"), criterion: "" };
  } catch {
    return { ok: false, regex: null, criterion: "" };
  }
}
