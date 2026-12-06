/** CSS Highlight API（Marker の文字色分け）が使えるか */
export function supportsCssHighlightApi(): boolean {
  return (
    typeof CSS !== "undefined" &&
    "highlights" in CSS &&
    typeof Highlight !== "undefined"
  );
}

export const MARKER_TITLE_SUPPORTED =
  "Mark matching text or matched elements";

export const MARKER_TITLE_UNSUPPORTED =
  "Text Marker needs CSS Highlight API (not available in this browser)";
