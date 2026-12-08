import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { DispCriterion } from "@/contexts/filtering/domain/Criterion/DispCriterion";
import {
  findTableHeaderRow,
  getDirectCells,
} from "@/contexts/filtering/domain/Criterion/tableColumnResolver";
import { hintTextAtPoint as defaultResolveHint } from "./expandWordAtPoint";
import {
  cellRanges,
  clearHintPreview,
  partitionHintPreviewElements,
  showHintPreviewParts,
} from "./criterionHintPreview";
import {
  collectUniqueColumnValues,
  createUniqueValueCollector,
  type UniqueColumnValues,
  type UniqueValueCollector,
} from "./criterionHintValueMenu";
import { holdListFocus, releaseListFocus } from "./dockHost";
import { unescapeRegexLiteral } from "./selectionToPatternInput";

const PICK_ACTIVE_CLASS = "listil-criterion-hint-pick-active";
const LISTIL_CHROME_SELECTOR = ".listil-root, [data-name='listil-modal']";

/** キーワード未入力時に右辺へ入れる仮の値。利用者があとで置き換える */
export const HINT_KEYWORD_PLACEHOLDER = "{keyword}";

/**
 * `*~` のヒント指定用: 入力欄のキーワードを値にして `*~<ヒント> *= <キーワード>` を作る。
 * 演算子は部分一致（通常のキーワード検索と同じ発想）。数値比較したいときは利用者が `<=` などへ直す。
 * キーワードが空、または `*` 始まり（既存の特殊検索）のときは仮値 `{keyword}` を入れる。
 */
export function buildHintCriterion(
  hint: string,
  keyword: string,
  options: { useRegex?: boolean } = {}
): string {
  // 正規表現オン時は ✛ 等が記号をエスケープしているので、値として使う前に戻す
  const plain = options.useRegex ? unescapeRegexLiteral(keyword) : keyword;
  const trimmedKeyword = plain.trim();
  const value =
    trimmedKeyword === "" || trimmedKeyword.charAt(0) === "*"
      ? HINT_KEYWORD_PLACEHOLDER
      : trimmedKeyword;
  return `*~${hint} *= ${value}`;
}

/** 値メニューで選べる演算子（デフォルトは `in`） */
export type HintValueOperator = "in" | "=" | "*=" | ">" | "<";

/**
 * 値メニュー確定用。演算子は呼び出し側のトグル結果をそのまま使う。
 * `in` の rhs はカンマ分割のため、候補に `,` を含む値は `in` では使えない（`=` / `*=` なら可）。
 */
export function buildHintValuesCriterion(
  hint: string,
  values: string[],
  options: { useRegex?: boolean; operator?: HintValueOperator } = {}
): string {
  const operator: HintValueOperator = options.operator ?? "in";
  const normalized = values
    .map((v) => (options.useRegex ? unescapeRegexLiteral(v) : v).trim())
    .filter((v) => v.length > 0);
  if (normalized.length === 0) {
    return buildHintCriterion(hint, "", options);
  }
  if (operator === "in") {
    return `*~${hint} in (${normalized.join(", ")})`;
  }
  return `*~${hint} ${operator} ${normalized[0]}`;
}

export type TableColumnMatch = {
  headerText: string;
  /** 先頭が見出しセル、以降が値セル */
  cells: HTMLElement[];
  headerCell: HTMLElement;
  valueCells: HTMLElement[];
};

/**
 * テーブル内のセル（th / td）から、対応する列の見出しテキストと列全体のセルを解決する。
 * DispCriterion の列解決（thead 先頭 tr 優先、なければ先頭 tr の th）と合わせる。
 */
export function resolveTableColumnFromTarget(
  target: EventTarget | null,
  targetList?: HTMLElement
): TableColumnMatch | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const cell = target.closest("th, td");
  if (!(cell instanceof HTMLElement)) {
    return null;
  }
  const tr = cell.closest("tr");
  const table = tr?.closest("table");
  if (!tr || !table) {
    return null;
  }
  if (targetList && !targetList.contains(table) && targetList !== table) {
    return null;
  }

  const headerRow = findTableHeaderRow(table);
  if (!headerRow) {
    return null;
  }
  const headerCells = getDirectCells(headerRow);
  if (headerCells.length === 0) {
    return null;
  }

  const colIndex =
    tr === headerRow
      ? headerCells.indexOf(cell as HTMLTableCellElement)
      : getDirectCells(tr).indexOf(cell as HTMLTableCellElement);
  if (colIndex < 0 || colIndex >= headerCells.length) {
    return null;
  }

  const headerCell = headerCells[colIndex];
  const headerText = headerCell.textContent?.trim() ?? "";
  if (headerText === "") {
    return null;
  }

  const valueCells: HTMLElement[] = [];
  for (const row of Array.from(table.querySelectorAll("tr"))) {
    if (row === headerRow) {
      continue;
    }
    const rowCell = getDirectCells(row)[colIndex];
    if (rowCell instanceof HTMLElement) {
      valueCells.push(rowCell);
    }
  }
  return {
    headerText,
    cells: [headerCell, ...valueCells],
    headerCell,
    valueCells,
  };
}

export type CriterionHintPickSession = {
  cancel: () => void;
};

/**
 * ヒントピック結果。
 * - word: 値候補なし（スキャフォールド）
 * - tableColumn / fieldValues: 値メニュー用（見出し＋抽出した候補）
 */
export type HintPickResult =
  | { kind: "word"; text: string }
  | {
      kind: "tableColumn" | "fieldValues";
      headerText: string;
      collected: UniqueColumnValues;
      clientX: number;
      clientY: number;
    };

/**
 * カード／dl など、ヒントに対応する値の候補を全項目から集める。
 * ラベルと値が分離できる欄が1つもなければ null（呼び出し側は語として扱う）。
 */
export function collectHintFieldValues(
  hint: string,
  targetList: HTMLElement,
  collector: UniqueValueCollector = createUniqueValueCollector()
): UniqueColumnValues | null {
  const trimmed = hint.trim();
  if (trimmed === "") {
    return null;
  }
  const criterion = DispCriterion.fromAtom(trimmed, "*=", "");
  let splittable = false;
  for (const item of ListFilter.findListItems(targetList)) {
    const { labels, values } = partitionHintPreviewElements(
      criterion.findHintPreviewElements(item)
    );
    if (labels.length === 0 || values.length === 0) {
      if (!collector.withinBudget()) {
        break;
      }
      continue;
    }
    splittable = true;
    if (!values.every((el) => collector.add(el.textContent ?? ""))) {
      break;
    }
  }
  return splittable ? collector.result() : null;
}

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
 * `*~` ヒントピック: 次にクリックした語／テーブル列／カード欄を onPicked に渡す。
 * 通常の ✛ ピック（範囲選択）とは別のモード。Esc で解除。同時に有効なのは1つ。
 */
export function startCriterionHintPick(options: {
  onPicked: (result: HintPickResult) => void;
  onCancel?: () => void;
  /** クリック位置からヒント文字列を得る（既定は要素の文字列） */
  resolveHint?: (clientX: number, clientY: number) => string | null;
  targetList?: HTMLElement;
}): CriterionHintPickSession {
  active?.cancel();

  const resolveHint = options.resolveHint ?? defaultResolveHint;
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

  let lastPreviewHint: string | null = null;

  // ホバー中に、クリックすると取り込まれる範囲（全項目の該当要素）を色付けする
  const onMouseMove = (e: MouseEvent) => {
    if (!armed || finished) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      lastPreviewHint = null;
      clearHintPreview();
      return;
    }
    const tableCol = resolveTableColumnFromTarget(e.target, targetList);
    if (tableCol) {
      lastPreviewHint = null;
      showHintPreviewParts(
        cellRanges([tableCol.headerCell]),
        cellRanges(tableCol.valueCells)
      );
      return;
    }
    if (
      !targetList ||
      !(e.target instanceof Node) ||
      !targetList.contains(e.target)
    ) {
      lastPreviewHint = null;
      clearHintPreview();
      return;
    }
    const hint = resolveHint(e.clientX, e.clientY)?.trim() ?? "";
    if (!hint) {
      lastPreviewHint = null;
      clearHintPreview();
      return;
    }
    if (hint === lastPreviewHint) {
      return;
    }
    lastPreviewHint = hint;
    const criterion = DispCriterion.fromAtom(hint, "*=", "");
    const items = ListFilter.findListItems(targetList);
    const elements = items.flatMap((item) =>
      criterion.findHintPreviewElements(item)
    );
    const { labels, values } = partitionHintPreviewElements(elements);
    showHintPreviewParts(cellRanges(labels), cellRanges(values));
  };

  const onMouseUp = (e: MouseEvent) => {
    if (!armed || finished) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      return;
    }
    if (
      targetList &&
      e.target instanceof Node &&
      !targetList.contains(e.target)
    ) {
      cancel();
      return;
    }
    const tableCol = resolveTableColumnFromTarget(e.target, targetList);
    if (tableCol) {
      cleanup();
      options.onPicked({
        kind: "tableColumn",
        headerText: tableCol.headerText,
        collected: collectUniqueColumnValues(tableCol.valueCells),
        clientX: e.clientX,
        clientY: e.clientY,
      });
      return;
    }
    const word = resolveHint(e.clientX, e.clientY);
    if (word == null || word.trim() === "") {
      return;
    }
    const hint = word.trim();
    cleanup();
    if (
      targetList &&
      e.target instanceof Node &&
      targetList.contains(e.target)
    ) {
      const collected = collectHintFieldValues(hint, targetList);
      if (collected) {
        options.onPicked({
          kind: "fieldValues",
          headerText: hint,
          collected,
          clientX: e.clientX,
          clientY: e.clientY,
        });
        return;
      }
    }
    options.onPicked({ kind: "word", text: hint });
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
  // 起動クリックの mouseup では拾わない
  window.setTimeout(() => {
    armed = true;
  }, 0);

  const session = { cancel };
  active = { cancel };
  return session;
}

export function cancelCriterionHintPick(): void {
  active?.cancel();
}

export function isCriterionHintPickActive(): boolean {
  return active != null;
}
