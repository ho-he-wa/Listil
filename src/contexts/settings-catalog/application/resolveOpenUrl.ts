/**
 * カタログの「開く」用。ワイルドカードを含む／不正なパターンは開けない。
 */
export function resolveOpenUrl(urlPattern: string): string | null {
  const trimmed = urlPattern.trim();
  if (!trimmed || /[*?]/.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}
