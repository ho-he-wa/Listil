/**
 * 文字列を正規表現入力向けのリテラルにする。
 * useRegex ON のとき pick／クリップボード貼り付けがこれを使う。
 */
export function escapeAsRegexLiteral(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** escapeAsRegexLiteral の逆。エスケープされた記号を元の文字に戻す */
export function unescapeRegexLiteral(text: string): string {
  return text.replace(/\\([.*+?^${}()|[\]\\])/g, "$1");
}

/** ページ上の選択テキスト（前後空白除去）。空なら null */
export function readTrimmedSelection(
  getSelection: () => Selection | null = () => window.getSelection()
): string | null {
  const text = getSelection()?.toString().trim() ?? "";
  return text === "" ? null : text;
}

/** クリップボード文字列（前後空白除去）。空・失敗なら null */
export async function readTrimmedClipboardText(
  readText: () => Promise<string> = () => navigator.clipboard.readText()
): Promise<string | null> {
  try {
    const text = (await readText()).trim();
    return text === "" ? null : text;
  } catch {
    return null;
  }
}
