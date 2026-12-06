import type { HintValueOperator } from "./criterionHintPick";

/** 値メニューに出すユニーク値の上限。超過時はメニューを出さずスキャフォールドする */
export const HINT_VALUE_MENU_CAP = 30;

/** listbox として見せる行数の上限（多い分はネイティブスクロール） */
export const HINT_VALUE_SELECT_VISIBLE_ROWS = 10;

/** トグルに並べる演算子（左がデフォルト） */
export const HINT_VALUE_OPERATORS: readonly HintValueOperator[] = [
  "in",
  "=",
  "*=",
  ">",
  "<",
];

const MENU_CLASS = "listil-criterion-hint-value-menu";
const OPS_CLASS = "listil-criterion-hint-value-menu-ops";
const OP_CLASS = "listil-criterion-hint-value-menu-op";
const ACTIONS_CLASS = "listil-criterion-hint-value-menu-actions";
const OK_CLASS = "listil-criterion-hint-value-menu-ok";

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
 * ポインタ付近に演算子トグル + `<select>` + OK を出す。
 * デフォルト演算子は `in`（複数可）。`=` / `*=` / `>` / `<` は1件のみ。
 * OK で確定、Esc / 外側クリックでキャンセル。未選択の OK は無効。
 */
export function openHintValueMenu(options: {
  values: string[];
  clientX: number;
  clientY: number;
  onConfirm: (values: string[], operator: HintValueOperator) => void;
  onCancel: () => void;
}): HintValueMenuSession {
  let closed = false;
  let operator: HintValueOperator = "in";

  const panel = document.createElement("div");
  panel.className = MENU_CLASS;
  panel.setAttribute("data-dandd-ignore", "on");

  const ops = document.createElement("div");
  ops.className = OPS_CLASS;
  ops.setAttribute("role", "radiogroup");
  ops.setAttribute("aria-label", "Operator");

  const opButtons = new Map<HintValueOperator, HTMLButtonElement>();
  for (const op of HINT_VALUE_OPERATORS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = OP_CLASS;
    btn.textContent = op;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", op === operator ? "true" : "false");
    if (op === operator) {
      btn.classList.add("is-active");
    }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setOperator(op);
    });
    opButtons.set(op, btn);
    ops.appendChild(btn);
  }

  const select = document.createElement("select");
  select.multiple = true;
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

  const actions = document.createElement("div");
  actions.className = ACTIONS_CLASS;
  const okBtn = document.createElement("button");
  okBtn.type = "button";
  okBtn.className = OK_CLASS;
  okBtn.textContent = "OK";
  okBtn.disabled = true;
  actions.appendChild(okBtn);

  panel.appendChild(ops);
  panel.appendChild(select);
  panel.appendChild(actions);
  document.body.appendChild(panel);
  placeMenu(panel, options.clientX, options.clientY);
  select.focus();

  const selectedValues = (): string[] =>
    Array.from(select.selectedOptions).map((o) => o.value);

  const syncOk = () => {
    okBtn.disabled = selectedValues().length === 0;
  };

  const allowMultiple = () => operator === "in";

  const keepFirstSelectionOnly = () => {
    const selected = Array.from(select.selectedOptions);
    if (selected.length <= 1) {
      return;
    }
    for (let i = 1; i < selected.length; i++) {
      selected[i].selected = false;
    }
  };

  const setOperator = (next: HintValueOperator) => {
    operator = next;
    for (const [op, btn] of opButtons) {
      const active = op === operator;
      btn.setAttribute("aria-checked", active ? "true" : "false");
      btn.classList.toggle("is-active", active);
    }
    const multi = allowMultiple();
    // multiple を外す前に絞る（外した瞬間 UA が末尾1件だけ残すことがある）
    if (!multi) {
      keepFirstSelectionOnly();
    }
    select.multiple = multi;
    // multiple 切替で size が効かなくなる UA があるため再設定
    select.size = Math.min(
      Math.max(options.values.length, 2),
      HINT_VALUE_SELECT_VISIBLE_ROWS
    );
    syncOk();
  };

  select.addEventListener("change", () => {
    if (!allowMultiple()) {
      keepFirstSelectionOnly();
    }
    syncOk();
  });

  const confirm = () => {
    const values = selectedValues();
    if (values.length === 0) {
      return;
    }
    const confirmed = allowMultiple() ? values : values.slice(0, 1);
    finish(() => options.onConfirm(confirmed, operator));
  };

  okBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    confirm();
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      finish(() => options.onCancel());
      return;
    }
    if (e.key === "Enter" && !okBtn.disabled) {
      e.preventDefault();
      e.stopPropagation();
      confirm();
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!(e.target instanceof Node)) {
      return;
    }
    if (panel.contains(e.target)) {
      return;
    }
    finish(() => options.onCancel());
  };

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
    panel.remove();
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
