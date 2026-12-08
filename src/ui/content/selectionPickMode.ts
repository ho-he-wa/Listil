import { holdListFocus, releaseListFocus } from "./dockHost";
import { expandWordAtPoint as defaultExpandWordAtPoint } from "./expandWordAtPoint";
import { readTrimmedSelection } from "./selectionToPatternInput";

const PICK_ACTIVE_CLASS = "listil-selection-pick-active";
const LISTIL_CHROME_SELECTOR = ".listil-root, [data-name='listil-modal']";

export type SelectionPickSession = {
  cancel: () => void;
};

type ActivePick = {
  cancel: () => void;
  armButton: HTMLElement | null;
};

let active: ActivePick | null = null;

function selectionTouchesListilChrome(
  getSelection: () => Selection | null
): boolean {
  const sel = getSelection();
  if (!sel || sel.rangeCount === 0) {
    return false;
  }
  const node = sel.anchorNode;
  if (!node) {
    return false;
  }
  const el =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as Element)
      : node.parentElement;
  return Boolean(el?.closest(LISTIL_CHROME_SELECTOR));
}

function eventTouchesListilChrome(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest(LISTIL_CHROME_SELECTOR))
  );
}

/**
 * スポイト pick モード: 範囲選択を取り込む。
 * enableClickWord 時のみ、空選択ならクリック位置の語も取り込む。
 * Esc／cancel で解除。同時に有効なセッションは1つ。
 */
export function startSelectionPickMode(options: {
  onPicked: (text: string) => void;
  onCancel?: () => void;
  armButton?: HTMLElement | null;
  /** 取り込み先リスト（ピック中の枠強調用） */
  targetList?: HTMLElement;
  /** 既定 false。true のときだけクリック単語パスを使う */
  enableClickWord?: boolean;
  getSelection?: () => Selection | null;
  expandWordAtPoint?: (
    clientX: number,
    clientY: number
  ) => string | null;
}): SelectionPickSession {
  cancelSelectionPickMode();

  const getSelection = options.getSelection ?? (() => window.getSelection());
  const expandWord =
    options.expandWordAtPoint ?? defaultExpandWordAtPoint;
  const enableClickWord = options.enableClickWord === true;
  const targetList = options.targetList;
  let armed = false;
  let finished = false;
  let releaseClickBlock: number | null = null;

  // リンクの URL ドラッグを止め、文字列選択できるようにする
  const onDragStart = (e: DragEvent) => {
    if (!armed && !finished) {
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      return;
    }
    e.preventDefault();
  };

  // mouseup のあとに来る click（選択した <a> の遷移）を抑止する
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
    document.removeEventListener("mouseup", onMouseUp, true);
    document.removeEventListener("dragstart", onDragStart, true);
    document.removeEventListener("keydown", onKeyDown, true);
    if (targetList) {
      releaseListFocus(targetList);
    }
    if (releaseClickBlock != null) {
      window.clearTimeout(releaseClickBlock);
    }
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

  const onMouseUp = (e: MouseEvent) => {
    if (!armed || finished) {
      return;
    }
    if (options.armButton && !options.armButton.isConnected) {
      cancel();
      return;
    }
    if (eventTouchesListilChrome(e.target)) {
      return;
    }
    if (selectionTouchesListilChrome(getSelection)) {
      return;
    }

    const selected = readTrimmedSelection(getSelection);
    if (selected != null) {
      cleanup();
      options.onPicked(selected);
      return;
    }

    if (enableClickWord) {
      const word = expandWord(e.clientX, e.clientY);
      if (word != null && word.trim() !== "") {
        cleanup();
        options.onPicked(word.trim());
        return;
      }
    }

    // 範囲も語も無いリスト外クリックは解除（リスト内の空クリックは継続）
    if (
      targetList &&
      e.target instanceof Node &&
      !targetList.contains(e.target)
    ) {
      cancel();
    }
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
  document.addEventListener("mouseup", onMouseUp, true);
  document.addEventListener("dragstart", onDragStart, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);
  // 起動クリックの mouseup では拾わない
  window.setTimeout(() => {
    armed = true;
  }, 0);

  const session = { cancel };
  active = { cancel, armButton: options.armButton ?? null };
  return session;
}

export function cancelSelectionPickMode(): void {
  active?.cancel();
}

export function isSelectionPickModeActive(): boolean {
  return active != null;
}
