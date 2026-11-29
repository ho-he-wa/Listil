const SKIP_TAGS = new Set([
  "script",
  "style",
  "template",
  "noscript",
]);

/**
 * リスト項目から正規表現マッチ用のテキストを集める。
 * @param includeHidden true なら textContent 相当。false なら非表示配下を除く
 */
export function collectItemText(
  root: HTMLElement,
  includeHidden: boolean
): string {
  if (includeHidden) {
    return root.textContent ?? "";
  }

  const parts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (
      parent &&
      !SKIP_TAGS.has(parent.tagName.toLowerCase()) &&
      !isHiddenWithin(parent, root)
    ) {
      parts.push(node.nodeValue ?? "");
    }
    node = walker.nextNode();
  }
  return parts.join("");
}

/** root 配下で、自身または祖先が非表示なら true */
function isHiddenWithin(el: HTMLElement, root: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur) {
    if (isElementHidden(cur)) {
      return true;
    }
    if (cur === root) {
      break;
    }
    cur = cur.parentElement;
  }
  return false;
}

function isElementHidden(el: HTMLElement): boolean {
  if (el.hidden || el.hasAttribute("hidden")) {
    return true;
  }
  if (el.getAttribute("aria-hidden") === "true") {
    return true;
  }
  // jsdom / 未接続でも inline style を見る
  if (el.style.display === "none" || el.style.visibility === "hidden") {
    return true;
  }
  if (el.isConnected) {
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") {
      return true;
    }
  }
  return false;
}
