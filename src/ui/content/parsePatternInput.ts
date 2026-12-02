import { CriterionFactory } from "@/contexts/filtering/domain/Criterion/CriterionFactory";
import { escapeAsRegexLiteral } from "./selectionToPatternInput";

export type PatternParseResult =
  | { ok: true; regex: RegExp | null; criterion: string }
  | { ok: false; regex: null; criterion: string };

/** `*` 始まり＝特殊検索（*~ / *@）。このとき正規表現オプションは判定に使われない */
export function isSpecialQueryInput(raw: string): boolean {
  return raw.trim().charAt(0) === "*";
}

export type ParsePatternOptions = {
  /** true: 正規表現。false: キーワード（メタ文字をエスケープ） */
  useRegex?: boolean;
};

/**
 * 基本／Advanced 共通のパターン入力解釈。
 * - 空: 条件なし
 * - `*` 始まり: criterion（CriterionFactory で構文検証）
 * - useRegex: 大文字小文字無視の RegExp（不正なら ok:false）
 * - それ以外: リテラル部分一致（常に ok）
 */
export function parsePatternInput(
  raw: string,
  options: ParsePatternOptions = {}
): PatternParseResult {
  const useRegex = options.useRegex ?? false;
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
  if (!useRegex) {
    return {
      ok: true,
      regex: new RegExp(escapeAsRegexLiteral(str), "i"),
      criterion: "",
    };
  }
  try {
    return { ok: true, regex: new RegExp(str, "i"), criterion: "" };
  } catch {
    return { ok: false, regex: null, criterion: "" };
  }
}

/** パターン欄に出す文字列（旧データ互換） */
export function patternInputValue(setting: {
  pattern?: string;
  criterion: string;
  regex: RegExp | null;
}): string {
  if (setting.pattern) {
    return setting.pattern;
  }
  if (setting.criterion) {
    return setting.criterion;
  }
  return setting.regex?.source ?? "";
}
