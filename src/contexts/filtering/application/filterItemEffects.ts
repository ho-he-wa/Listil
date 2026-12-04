import { addCssClass } from "@/Dom/addCssClass";
import { querySelectorAllWithDepth } from "@/Dom/querySelectorAllWithDepth";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import type { MarkerFactory } from "../domain/Marking/MarkerFactory";

const MARKER_CLASSES = [
  "listil-criterion-matched",
  "listil-critorion-matched",
  "listil-custom-mark",
  "listil-custom-mark-red",
  "listil-custom-mark-yellow",
  "listil-custom-mark-green",
  "listil-custom-mark-cyan",
  "listil-custom-mark-blue",
  "listil-custom-mark-purple",
] as const;

/**
 * 項目に付与されたフィルタ効果（高さ制限・グレーアウト・非表示）を解除する。
 */
export function resetItemEffects(item: HTMLElement): void {
  if (
    item.classList.contains("listil-narrow") &&
    item.tagName.toLowerCase() === "tr"
  ) {
    // (tr > td > *)なので最大2階層
    querySelectorAllWithDepth(item, ".listil-td-inner", 2).forEach(
      (tdInner) => {
        const parent = tdInner.parentNode;
        if (!parent) {
          return;
        }
        while (tdInner.firstChild) {
          parent.insertBefore(tdInner.firstChild, tdInner);
        }
        parent.removeChild(tdInner);
      }
    );
  }
  item.classList.remove("listil-grayout", "listil-hide", "listil-narrow");
  delete item.dataset.listilFiltered;
}

/**
 * 項目に高さ制限（narrow）を適用する。tr の場合は各 td 内をラッパーで包む。
 */
export function applyNarrowEffect(item: HTMLElement): void {
  if (item.classList.contains("listil-narrow")) {
    return;
  }
  addCssClass(item, "listil-narrow");
  if (item.tagName.toLowerCase() !== "tr") {
    return;
  }
  Array.from(item.children).forEach((trChild) => {
    if (
      trChild.tagName.toLowerCase() !== "td" ||
      trChild.classList.contains("listil-td-inner")
    ) {
      return;
    }
    const tdInner = document.createElement("div");
    tdInner.className = "listil-td-inner";
    while (trChild.firstChild) {
      tdInner.appendChild(trChild.firstChild);
    }
    trChild.appendChild(tdInner);
  });
}

/**
 * テキストマーカーを適用する。
 */
export function applyTextMarkers(
  createMarker: MarkerFactory,
  element: HTMLElement,
  setting: FilterSettingInterface,
  className: string = "listil-custom-mark"
): void {
  addCssClass(element, "listil-has-marker");
  const instance = createMarker(element, {
    crossNode: false,
    proven: false,
  });
  if (setting.regex) {
    instance.markRegExp(setting.regex, { className });
  }
}

/**
 * テキストマーカーおよび特殊条件マーカーのクラスを解除する。
 */
export function removeTextMarkers(
  createMarker: MarkerFactory,
  element: HTMLElement
): void {
  // listSettingId の有無に関わらず解除する（apply 側は id なしでも付けうる）
  const instance = createMarker(element, {
    crossNode: false,
    proven: false,
  });
  instance.unmark();
  element.classList.remove("listil-has-marker");

  // 特殊条件のマーカー用（ルート自身にも付くことがある: *@ [id] が tr 自身など）
  const markerClassTargets: Element[] = [
    element,
    ...Array.from(
      element.querySelectorAll(
        ".listil-criterion-matched, .listil-critorion-matched, [class*='listil-custom-mark']"
      )
    ),
  ];
  for (const el of markerClassTargets) {
    el.classList.remove(...MARKER_CLASSES);
  }
}

export function applyHighlightEffect(element: HTMLElement): void {
  addCssClass(element, "listil-highlight-item");
}

export function removeHighlightEffect(element: HTMLElement): void {
  element.classList.remove("listil-highlight-item");
}
