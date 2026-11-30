import { readTrimmedSelection } from "./selectionToPatternInput";

const PICK_ACTIVE_CLASS = "listil-selection-pick-active";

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
  return Boolean(
    el?.closest(".listil-root, [data-name='listil-modal']")
  );
}

/**
 * スポイト pick モード: 起動後にページ上で範囲選択すると onPicked。
 * Esc／cancel で解除。同時に有効なセッションは1つ。
 */
export function startSelectionPickMode(options: {
  onPicked: (text: string) => void;
  onCancel?: () => void;
  armButton?: HTMLElement | null;
  getSelection?: () => Selection | null;
}): SelectionPickSession {
  cancelSelectionPickMode();

  const getSelection = options.getSelection ?? (() => window.getSelection());
  let armed = false;
  let finished = false;

  const cleanup = () => {
    if (finished) {
      return;
    }
    finished = true;
    document.documentElement.classList.remove(PICK_ACTIVE_CLASS);
    document.removeEventListener("mouseup", onMouseUp, true);
    document.removeEventListener("keydown", onKeyDown, true);
    if (active?.cancel === cancel) {
      active = null;
    }
  };

  const cancel = () => {
    cleanup();
    options.onCancel?.();
  };

  const onMouseUp = () => {
    if (!armed || finished) {
      return;
    }
    if (options.armButton && !options.armButton.isConnected) {
      cancel();
      return;
    }
    if (selectionTouchesListilChrome(getSelection)) {
      return;
    }
    const text = readTrimmedSelection(getSelection);
    if (text == null) {
      return;
    }
    cleanup();
    options.onPicked(text);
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
  document.addEventListener("mouseup", onMouseUp, true);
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
