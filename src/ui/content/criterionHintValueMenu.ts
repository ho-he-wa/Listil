/** 値メニューに出すユニーク値の上限。超過時はメニューを出さずスキャフォールドする */
export const HINT_VALUE_MENU_CAP = 30;

/** listbox として見せる行数の上限（多い分はネイティブスクロール） */
export const HINT_VALUE_SELECT_VISIBLE_ROWS = 10;

const MENU_CLASS = "listil-criterion-hint-value-menu";

export type UniqueColumnValues = {
  values: string[];
  /** ユニーク数が cap を超えた（メニュー非表示用） */
  overCap: boolean;
};

/**
 * 列の値セルから、空でないユニーク文字列を辞書順で集める。
 * overCap のときは values は空（呼び出し側はスキャフォールドへ）。
 */
export function collectUniqueColumnValues(
  valueCells: HTMLElement[],
  cap: number = HINT_VALUE_MENU_CAP
): UniqueColumnValues {
  const seen = new Set<string>();
  for (const cell of valueCells) {
    const text = cell.textContent?.trim() ?? "";
    if (text !== "") {
      seen.add(text);
    }
  }
  if (seen.size === 0) {
    return { values: [], overCap: false };
  }
  if (seen.size > cap) {
    return { values: [], overCap: true };
  }
  return { values: [...seen].sort((a, b) => a.localeCompare(b)), overCap: false };
}

export type HintValueMenuSession = {
  /** Esc / 外側と同じく onCancel を呼ぶ */
  close: () => void;
  /** コールバックなしで外す（dispose 用） */
  dispose: () => void;
};

/**
 * ポインタ付近にネイティブ `<select>`（listbox）を出す。
 * 選択 / Esc / 外側クリックで閉じる。複数選択は未対応（将来 `multiple` + `in`）。
 */
export function openHintValueMenu(options: {
  values: string[];
  clientX: number;
  clientY: number;
  onSelect: (value: string) => void;
  onCancel: () => void;
}): HintValueMenuSession {
  let closed = false;

  const select = document.createElement("select");
  select.className = MENU_CLASS;
  select.setAttribute("data-dandd-ignore", "on");
  select.setAttribute("aria-label", "Column values");
  select.size = Math.min(
    Math.max(options.values.length, 2),
    HINT_VALUE_SELECT_VISIBLE_ROWS
  );

  for (const value of options.values) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = value;
    select.appendChild(opt);
  }
  // 開いた直後は未選択（change で確定するため）
  select.selectedIndex = -1;

  select.addEventListener("change", () => {
    const value = select.value;
    if (value === "") {
      return;
    }
    finish(() => options.onSelect(value));
  });

  document.body.appendChild(select);
  placeMenu(select, options.clientX, options.clientY);
  select.focus();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    finish(() => options.onCancel());
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!(e.target instanceof Node)) {
      return;
    }
    if (select.contains(e.target) || e.target === select) {
      return;
    }
    finish(() => options.onCancel());
  };

  // 開いた直後のクリックで閉じないよう次フレームから外側検知
  const bindOutside = window.setTimeout(() => {
    document.addEventListener("pointerdown", onPointerDown, true);
  }, 0);
  document.addEventListener("keydown", onKeyDown, true);

  const finish = (action: (() => void) | undefined) => {
    if (closed) {
      return;
    }
    closed = true;
    window.clearTimeout(bindOutside);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("keydown", onKeyDown, true);
    select.remove();
    action?.();
  };

  return {
    close: () => finish(() => options.onCancel()),
    dispose: () => finish(undefined),
  };
}

function placeMenu(menu: HTMLElement, clientX: number, clientY: number): void {
  const pad = 8;
  menu.style.left = `${clientX}px`;
  menu.style.top = `${clientY}px`;
  requestAnimationFrame(() => {
    const rect = menu.getBoundingClientRect();
    let left = clientX;
    let top = clientY + 4;
    if (left + rect.width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - rect.width - pad);
    }
    if (top + rect.height > window.innerHeight - pad) {
      top = Math.max(pad, clientY - rect.height - 4);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  });
}
