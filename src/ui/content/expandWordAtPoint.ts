/** 語ランに含める文字（空白・一般句読点は含めない） */
export function isWordChar(ch: string): boolean {
  return /\p{L}|\p{N}|\p{M}/u.test(ch);
}

export type ExpandedWord = {
  start: number;
  end: number;
  text: string;
};

/**
 * テキスト内 offset 位置の「語」を展開する。
 * Segmenter(word, ja) → 失敗時は Unicode 語文字の連続ラン。
 */
export function expandWordInText(
  text: string,
  offset: number,
  createSegmenter: () => Intl.Segmenter | null = defaultWordSegmenter
): ExpandedWord | null {
  if (text.length === 0) {
    return null;
  }
  const index =
    offset >= text.length && offset > 0
      ? offset - 1
      : offset;
  if (index < 0 || index >= text.length) {
    return null;
  }

  try {
    const segmenter = createSegmenter();
    if (segmenter) {
      for (const seg of segmenter.segment(text)) {
        const start = seg.index;
        const end = start + seg.segment.length;
        if (index < start || index >= end) {
          continue;
        }
        if (seg.isWordLike) {
          const trimmed = seg.segment.trim();
          if (trimmed !== "") {
            return { start, end, text: trimmed };
          }
        }
        break;
      }
    }
  } catch {
    // fall through to run
  }

  if (!isWordChar(text[index]!)) {
    return null;
  }
  let start = index;
  let end = index + 1;
  while (start > 0 && isWordChar(text[start - 1]!)) {
    start -= 1;
  }
  while (end < text.length && isWordChar(text[end]!)) {
    end += 1;
  }
  const word = text.slice(start, end);
  return word === "" ? null : { start, end, text: word };
}

function defaultWordSegmenter(): Intl.Segmenter | null {
  try {
    if (typeof Intl === "undefined" || !("Segmenter" in Intl)) {
      return null;
    }
    return new Intl.Segmenter("ja", { granularity: "word" });
  } catch {
    return null;
  }
}

export function caretRangeFromPoint(
  doc: Document,
  clientX: number,
  clientY: number
): Range | null {
  const anyDoc = doc as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (
      x: number,
      y: number
    ) => { offsetNode: Node; offset: number } | null;
  };
  if (typeof anyDoc.caretRangeFromPoint === "function") {
    return anyDoc.caretRangeFromPoint(clientX, clientY);
  }
  if (typeof anyDoc.caretPositionFromPoint === "function") {
    const pos = anyDoc.caretPositionFromPoint(clientX, clientY);
    if (!pos) {
      return null;
    }
    const range = doc.createRange();
    range.setStart(pos.offsetNode, pos.offset);
    range.collapse(true);
    return range;
  }
  return null;
}

/** ヒントにする要素の文字列の上限（これより長ければ文字種の連続で切る） */
export const HINT_TEXT_MAX_LENGTH = 30;

/** 親がこれらのタグなら、要素全体ではなくクリック位置の語を使う */
const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "dd",
  "div",
  "dl",
  "dt",
  "fieldset",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "section",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);

/**
 * `*~` ヒント用: クリック位置の要素の文字列を返す（語分割しない）。
 * 直近の親がインライン要素で文字列が短ければ、その全文（例: 「事業所名」）。
 * ブロック要素や長い場合は、クリック位置を含む文字種の連続（Segmenter は使わない）。
 */
export function hintTextAtPoint(
  clientX: number,
  clientY: number,
  doc: Document = document
): string | null {
  const range = caretRangeFromPoint(doc, clientX, clientY);
  if (!range) {
    return null;
  }
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) {
    return null;
  }
  const parent = node.parentElement;
  if (parent && !BLOCK_TAGS.has(parent.tagName.toLowerCase())) {
    const whole = parent.textContent?.trim() ?? "";
    if (whole !== "" && whole.length <= HINT_TEXT_MAX_LENGTH) {
      return whole;
    }
  }
  const expanded = expandWordInText(
    node.textContent ?? "",
    range.startOffset,
    () => null
  );
  return expanded?.text ?? null;
}

/**
 * `*~` ヒントのプレビュー用: hintTextAtPoint と同じ規則で、ヒントになる範囲を Range で返す。
 */
export function hintRangeAtPoint(
  clientX: number,
  clientY: number,
  doc: Document = document
): Range | null {
  const caret = caretRangeFromPoint(doc, clientX, clientY);
  if (!caret) {
    return null;
  }
  const node = caret.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) {
    return null;
  }
  const parent = node.parentElement;
  if (parent && !BLOCK_TAGS.has(parent.tagName.toLowerCase())) {
    const whole = parent.textContent?.trim() ?? "";
    if (whole !== "" && whole.length <= HINT_TEXT_MAX_LENGTH) {
      const range = doc.createRange();
      range.selectNodeContents(parent);
      return range;
    }
  }
  const expanded = expandWordInText(
    node.textContent ?? "",
    caret.startOffset,
    () => null
  );
  if (!expanded) {
    return null;
  }
  const range = doc.createRange();
  range.setStart(node, expanded.start);
  range.setEnd(node, expanded.end);
  return range;
}

/**
 * 画面座標のクリック位置から語を取り、可能なら Selection も合わせる。
 */
export function expandWordAtPoint(
  clientX: number,
  clientY: number,
  doc: Document = document
): string | null {
  const range = caretRangeFromPoint(doc, clientX, clientY);
  if (!range) {
    return null;
  }
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) {
    return null;
  }
  const text = node.textContent ?? "";
  const expanded = expandWordInText(text, range.startOffset);
  if (!expanded) {
    return null;
  }

  try {
    const sel = doc.defaultView?.getSelection();
    if (sel) {
      const highlight = doc.createRange();
      highlight.setStart(node, expanded.start);
      highlight.setEnd(node, expanded.end);
      sel.removeAllRanges();
      sel.addRange(highlight);
    }
  } catch {
    // Selection 反映はベストエフォート
  }

  return expanded.text;
}
