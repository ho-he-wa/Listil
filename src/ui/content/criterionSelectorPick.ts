import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import {
  cellRanges,
  clearHintPreview,
  showHintPreview,
} from "./criterionHintPreview";
import {
  HINT_KEYWORD_PLACEHOLDER,
  type HintValueOperator,
} from "./criterionHintPick";
import {
  createUniqueValueCollector,
  type UniqueColumnValues,
  type UniqueValueCollector,
} from "./criterionHintValueMenu";
import { holdListFocus, releaseListFocus } from "./dockHost";
import { unescapeRegexLiteral } from "./selectionToPatternInput";

const PICK_ACTIVE_CLASS = "listil-criterion-selector-pick-active";
const LISTIL_CHROME_SELECTOR = ".listil-root, [data-name='listil-modal']";

export type SelectorExtract =
  | { kind: "text" }
  | { kind: "value" }
  | { kind: "attr"; name: string };

export type ResolvedSelectorPick = {
  /** 項目ルート配下で使う CSS セレクタ（糖衣時は未使用） */
  selector: string;
  extract: SelectorExtract;
  /** true なら *@ [attr] 糖衣 */
  useAttrSugar: boolean;
};

/**
 * クリック要素から *@ 用のセレクタ／extract を推定する。
 * 項目内で繰り返し使えそうな data-*・name・安定クラスを優先する。
 */
export function resolveSelectorPickFromTarget(
  target: EventTarget | null,
  itemRoot: HTMLElement
): ResolvedSelectorPick | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (!itemRoot.contains(target) && itemRoot !== target) {
    return null;
  }

  let el: Element | null = target;
  while (el && el !== itemRoot.parentElement) {
    const resolved = resolveFromElement(el, itemRoot);
    if (resolved) {
      return resolved;
    }
    if (el === itemRoot) {
      break;
    }
    el = el.parentElement;
  }
  return null;
}

function resolveFromElement(
  el: Element,
  itemRoot: HTMLElement
): ResolvedSelectorPick | null {
  if (!(el instanceof HTMLElement)) {
    return null;
  }

  // フォーム: name があれば value 抽出
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    const name = el.getAttribute("name");
    if (name) {
      const tag = el.tagName.toLowerCase();
      return {
        selector: `${tag}[name=${cssString(name)}]`,
        extract: { kind: "value" },
        useAttrSugar: false,
      };
    }
  }

  // data-*（Listil / フレームワークっぽいものを除く）
  for (const attr of Array.from(el.attributes)) {
    if (!attr.name.startsWith("data-")) {
      continue;
    }
    if (!isUsableDataAttr(attr.name)) {
      continue;
    }
    return {
      selector: `[${attr.name}]`,
      extract: { kind: "attr", name: attr.name },
      useAttrSugar: true,
    };
  }

  // 安定そうな class + タグ（項目内で複数当たるときは親の位置で絞る）
  const classes = Array.from(el.classList).filter(isStableClassName);
  if (classes.length > 0) {
    const tag = el.tagName.toLowerCase();
    const classSel = classes
      .slice(0, 2)
      .map((c) => `.${cssEscape(c)}`)
      .join("");
    const base = `${tag}${classSel}`;
    const selector = narrowSelectorInItem(itemRoot, el, base);
    if (selector) {
      return {
        selector,
        extract: { kind: "text" },
        useAttrSugar: false,
      };
    }
  }

  // 最後の手段: タグのみ（項目内で一意、または位置で絞れるとき）
  if (el !== itemRoot) {
    const tag = el.tagName.toLowerCase();
    if (["span", "p", "a", "time", "strong", "em", "b", "i"].includes(tag)) {
      const selector = narrowSelectorInItem(itemRoot, el, tag);
      if (selector) {
        return {
          selector,
          extract: { kind: "text" },
          useAttrSugar: false,
        };
      }
    }
  }

  return null;
}

function isUsableDataAttr(name: string): boolean {
  if (name.startsWith("data-listil")) {
    return false;
  }
  if (name === "data-pseudotype" || name === "data-list-setting-id") {
    return false;
  }
  // Vue/React 系の内部属性
  if (/^data-v-/.test(name) || name === "data-reactid") {
    return false;
  }
  return true;
}

function isStableClassName(name: string): boolean {
  if (!name || name.startsWith("listil-")) {
    return false;
  }
  if (name.length < 3 || name.length > 48) {
    return false;
  }
  // CSS Modules / emotion っぽいハッシュ（数字を含み区切りが多い）
  if (/^[A-Za-z][\w-]*\d{4,}[\w-]*$/.test(name)) {
    return false;
  }
  if (/^css-/i.test(name) || /^sc-/i.test(name) || /^jsx-/i.test(name)) {
    return false;
  }
  return true;
}

/**
 * 項目内で base が一意ならそのまま。複数ヒットなら親方向に :nth-child を足して絞る。
 * 例: span.field-val → div.field:nth-child(2) > span.field-val
 */
function narrowSelectorInItem(
  itemRoot: HTMLElement,
  el: HTMLElement,
  base: string
): string | null {
  let matches: Element[];
  try {
    if (!el.matches(base)) {
      return null;
    }
    matches = Array.from(itemRoot.querySelectorAll(base));
  } catch {
    return null;
  }
  if (!matches.includes(el)) {
    return null;
  }
  if (matches.length === 1) {
    return base;
  }

  const parts: string[] = [];
  let current: HTMLElement | null = el;
  while (current && current !== itemRoot) {
    const parentEl: HTMLElement | null = current.parentElement;
    if (!parentEl) {
      return null;
    }
    const simple = simpleElementSelector(current);
    const index = Array.from(parentEl.children).indexOf(current) + 1;
    if (index < 1) {
      return null;
    }
    const sameKind = Array.from(parentEl.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.matches(simple)
    );
    parts.unshift(
      sameKind.length > 1 ? `${simple}:nth-child(${index})` : simple
    );
    if (parentEl === itemRoot) {
      break;
    }
    current = parentEl;
  }

  const path = parts.join(" > ");
  try {
    const hit = Array.from(itemRoot.querySelectorAll(path));
    if (hit.length === 1 && hit[0] === el) {
      return path;
    }
  } catch {
    return null;
  }
  return null;
}

function simpleElementSelector(el: HTMLElement): string {
  const tag = el.tagName.toLowerCase();
  const classes = Array.from(el.classList)
    .filter(isStableClassName)
    .slice(0, 2)
    .map((c) => `.${cssEscape(c)}`);
  return `${tag}${classes.join("")}`;
}

function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function cssString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** *@ 条件の左辺（セレクタ＋ extract／糖衣） */
export function selectorCriterionLeftHand(
  resolved: ResolvedSelectorPick
): string {
  if (resolved.useAttrSugar && resolved.extract.kind === "attr") {
    return `*@[${resolved.extract.name}]`;
  }
  if (resolved.extract.kind === "value") {
    return `*@${resolved.selector} value`;
  }
  if (resolved.extract.kind === "attr") {
    return `*@${resolved.selector} attr(${resolved.extract.name})`;
  }
  return `*@${resolved.selector} text`;
}

/**
 * 解決結果とキーワードから *@ 条件文字列を作る（スキャフォールド用、演算子は *=）。
 */
export function buildSelectorCriterion(
  resolved: ResolvedSelectorPick,
  keyword: string,
  options: { useRegex?: boolean } = {}
): string {
  const plain = options.useRegex ? unescapeRegexLiteral(keyword) : keyword;
  const trimmedKeyword = plain.trim();
  const value =
    trimmedKeyword === "" || trimmedKeyword.charAt(0) === "*"
      ? HINT_KEYWORD_PLACEHOLDER
      : trimmedKeyword;
  return `${selectorCriterionLeftHand(resolved)} *= ${value}`;
}

/**
 * 値メニュー確定用。演算子はトグル結果をそのまま使う。
 */
export function buildSelectorValuesCriterion(
  resolved: ResolvedSelectorPick,
  values: string[],
  options: { useRegex?: boolean; operator?: HintValueOperator } = {}
): string {
  const operator: HintValueOperator = options.operator ?? "in";
  const normalized = values
    .map((v) => (options.useRegex ? unescapeRegexLiteral(v) : v).trim())
    .filter((v) => v.length > 0);
  if (normalized.length === 0) {
    return buildSelectorCriterion(resolved, "", options);
  }
  const left = selectorCriterionLeftHand(resolved);
  if (operator === "in") {
    return `${left} in (${normalized.join(", ")})`;
  }
  return `${left} ${operator} ${normalized[0]}`;
}

/**
 * 全項目のセレクタ一致要素から extract 値をユニーク収集する。
 * 上限超過・時間切れの時点で走査をやめる。
 */
export function collectSelectorExtractedValues(
  targetList: HTMLElement,
  resolved: ResolvedSelectorPick,
  collector: UniqueValueCollector = createUniqueValueCollector()
): UniqueColumnValues {
  const selector =
    resolved.useAttrSugar && resolved.extract.kind === "attr"
      ? `[${resolved.extract.name}]`
      : resolved.selector;
  for (const item of ListFilter.findListItems(targetList)) {
    let matched: HTMLElement[];
    try {
      matched = [
        ...(item.matches(selector) ? [item] : []),
        ...Array.from(item.querySelectorAll<HTMLElement>(selector)),
      ];
    } catch {
      break;
    }
    if (matched.length === 0) {
      if (!collector.withinBudget()) {
        break;
      }
      continue;
    }
    const keepGoing = matched.every((el) =>
      collector.add(extractSelectorValue(el, resolved.extract) ?? "")
    );
    if (!keepGoing) {
      break;
    }
  }
  return collector.result();
}

function extractSelectorValue(
  el: HTMLElement,
  extract: SelectorExtract
): string | undefined {
  switch (extract.kind) {
    case "text":
      return el.textContent ?? "";
    case "value": {
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement
      ) {
        return el.value;
      }
      return el.getAttribute("value") ?? undefined;
    }
    case "attr":
      return el.getAttribute(extract.name) ?? undefined;
  }
}

export type SelectorPickResult = {
  resolved: ResolvedSelectorPick;
  collected: UniqueColumnValues;
  clientX: number;
  clientY: number;
};

function findContainingItem(
  target: Element,
  targetList: HTMLElement
): HTMLElement | null {
  const items = ListFilter.findListItems(targetList);
  for (const item of items) {
    if (item === target || item.contains(target)) {
      return item;
    }
  }
  return null;
}

function previewElementsForSelector(
  targetList: HTMLElement,
  selector: string
): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const item of ListFilter.findListItems(targetList)) {
    try {
      if (item.matches(selector)) {
        out.push(item);
      }
      for (const el of Array.from(item.querySelectorAll(selector))) {
        if (el instanceof HTMLElement) {
          out.push(el);
        }
      }
    } catch {
      // 不正セレクタは無視
    }
  }
  return out;
}

export type CriterionSelectorPickSession = {
  cancel: () => void;
};

type ActivePick = {
  cancel: () => void;
};

let active: ActivePick | null = null;

function eventTouchesListilChrome(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest(LISTIL_CHROME_SELECTOR))
  );
}

/**
 * *@ セレクタピック: 次にクリックした要素から解決結果＋抽出値を onPicked に渡す。
 * *~ ヒントピックとは別モード。Esc で解除。
 */
export function startCriterionSelectorPick(options: {
  onPicked: (result: SelectorPickResult) => void;
  onCancel?: () => void;
  targetList?: HTMLElement;
}): CriterionSelectorPickSession {
  active?.cancel();

  const targetList = options.targetList;
  let armed = false;
  let finished = false;
  let releaseClickBlock: number | null = null;

  // mouseup のあとに来る click（<a> 遷移や onclick）を抑止する
  const onClick = (e: MouseEvent) => {
    if (!armed && !finished) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const cleanup = () => {
    if (finished) {
      return;
    }
    finished = true;
    document.documentElement.classList.remove(PICK_ACTIVE_CLASS);
    clearHintPreview();
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("mouseup", onMouseUp, true);
    document.removeEventListener("keydown", onKeyDown, true);
    if (targetList) {
      releaseListFocus(targetList);
    }
    if (releaseClickBlock != null) {
      window.clearTimeout(releaseClickBlock);
    }
    // mouseup と同ジェスチャの click を食ってから外す（setTimeout(0) は click の後）
    releaseClickBlock = window.setTimeout(() => {
      document.removeEventListener("click", onClick, true);
      releaseClickBlock = null;
    }, 0);
    if (active?.cancel === cancel) {
      active = null;
    }
  };

  const cancel = () => {
    cleanup();
    options.onCancel?.();
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!armed || finished || !targetList) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      clearHintPreview();
      return;
    }
    if (!(e.target instanceof Element) || !targetList.contains(e.target)) {
      clearHintPreview();
      return;
    }
    const item = findContainingItem(e.target, targetList);
    if (!item) {
      clearHintPreview();
      return;
    }
    const resolved = resolveSelectorPickFromTarget(e.target, item);
    if (!resolved) {
      clearHintPreview();
      return;
    }
    const selector =
      resolved.useAttrSugar && resolved.extract.kind === "attr"
        ? `[${resolved.extract.name}]`
        : resolved.selector;
    showHintPreview(cellRanges(previewElementsForSelector(targetList, selector)));
  };

  const onMouseUp = (e: MouseEvent) => {
    if (!armed || finished || !targetList) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      return;
    }
    if (!(e.target instanceof Element) || !targetList.contains(e.target)) {
      cancel();
      return;
    }
    const item = findContainingItem(e.target, targetList);
    if (!item) {
      cancel();
      return;
    }
    const resolved = resolveSelectorPickFromTarget(e.target, item);
    if (!resolved) {
      return;
    }
    const collected = collectSelectorExtractedValues(targetList, resolved);
    cleanup();
    options.onPicked({
      resolved,
      collected,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    cancel();
  };

  document.documentElement.classList.add(PICK_ACTIVE_CLASS);
  if (targetList) {
    holdListFocus(targetList);
  }
  document.addEventListener("mousemove", onMouseMove, true);
  document.addEventListener("mouseup", onMouseUp, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.setTimeout(() => {
    armed = true;
  }, 0);

  const session = { cancel };
  active = { cancel };
  return session;
}

export function cancelCriterionSelectorPick(): void {
  active?.cancel();
}

export function isCriterionSelectorPickActive(): boolean {
  return active != null;
}
