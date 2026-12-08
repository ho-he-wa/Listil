import type { HintValueOperator } from "./criterionHintPick";

/** 値メニューに出すユニーク値の上限。超過時は先頭まで残して注意を出す */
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

const HINT_VALUE_OPERATOR_TITLES: Record<HintValueOperator, string> = {
  in: "Match any selected value",
  "=": "Equals (compares numbers and dates as values)",
  "*=": "Contains",
  ">": "Greater than",
  "<": "Less than",
};

const MENU_CLASS = "listil-criterion-hint-value-menu";
const OPS_CLASS = "listil-criterion-hint-value-menu-ops";
const OP_CLASS = "listil-criterion-hint-value-menu-op";
const MENU_NOTICE_CLASS = "listil-criterion-hint-value-menu-notice";
const OTHER_CLASS = "listil-criterion-hint-value-menu-other";
const OTHER_INPUT_CLASS = "listil-criterion-hint-value-menu-other-input";
const ACTIONS_CLASS = "listil-criterion-hint-value-menu-actions";
const OK_CLASS = "listil-criterion-hint-value-menu-ok";

/** 候補抽出にかける時間の上限。超えたら一覧は出さない（不完全な一覧は見せない） */
export const HINT_VALUE_COLLECT_BUDGET_MS = 100;

/**
 * 候補抽出の結果。
 * - ok: values にユニーク値
 * - overCap: 上限までの values を残し、走査は打ち切り（メニューは出して下に注意）
 * - empty / timedOut: values 空。呼び出し側は一覧なし＋ Other 自由入力のメニューへ
 */
export type HintValueCollectStatus = "ok" | "empty" | "overCap" | "timedOut";

/**
 * Other 欄の文字列を確定値にする。
 * `in` はカンマ区切りで複数。空なら空配列。
 */
export function parseHintValueOtherInput(
  raw: string,
  allowMultiple: boolean
): string[] {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return [];
  }
  if (!allowMultiple) {
    return [trimmed];
  }
  return trimmed
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

export type UniqueColumnValues = {
  values: string[];
  status: HintValueCollectStatus;
};

export type UniqueValueCollector = {
  /** false を返したら走査をやめる（上限超過・時間切れ） */
  add: (text: string) => boolean;
  /** 値を足さないループ周回での時間確認。false なら走査をやめる */
  withinBudget: () => boolean;
  result: () => UniqueColumnValues;
};

/**
 * 空でないユニーク文字列を集める。上限超過・時間切れで打ち切る。
 */
export function createUniqueValueCollector(
  options: { cap?: number; budgetMs?: number; now?: () => number } = {}
): UniqueValueCollector {
  const cap = options.cap ?? HINT_VALUE_MENU_CAP;
  const now = options.now ?? (() => performance.now());
  const deadline = now() + (options.budgetMs ?? HINT_VALUE_COLLECT_BUDGET_MS);
  const seen = new Set<string>();
  let stopped: "overCap" | "timedOut" | null = null;

  const withinBudget = () => {
    if (stopped) {
      return false;
    }
    if (now() > deadline) {
      stopped = "timedOut";
      return false;
    }
    return true;
  };

  return {
    add: (raw) => {
      if (stopped) {
        return false;
      }
      const text = raw.trim();
      if (text !== "" && !seen.has(text)) {
        if (seen.size >= cap) {
          stopped = "overCap";
          return false;
        }
        seen.add(text);
      }
      return withinBudget();
    },
    withinBudget,
    result: () => {
      if (stopped === "timedOut") {
        return { values: [], status: "timedOut" };
      }
      if (seen.size === 0) {
        return { values: [], status: "empty" };
      }
      return {
        values: [...seen].sort((a, b) => a.localeCompare(b)),
        status: stopped === "overCap" ? "overCap" : "ok",
      };
    },
  };
}

/** 列の値セルから、空でないユニーク文字列を辞書順で集める */
export function collectUniqueColumnValues(
  valueCells: HTMLElement[],
  cap: number = HINT_VALUE_MENU_CAP
): UniqueColumnValues {
  const collector = createUniqueValueCollector({ cap });
  for (const cell of valueCells) {
    if (!collector.add(cell.textContent ?? "")) {
      break;
    }
  }
  return collector.result();
}

/** メニュー内（一覧の下）または条件欄向けの注意文（ok なら null） */
export function hintValueNoticeMessage(
  status: HintValueCollectStatus
): string | null {
  switch (status) {
    case "ok":
      return null;
    case "empty":
      return "値を取り出せなかったため、一覧は出しません。Other に入力できます。";
    case "overCap":
      return `候補が${HINT_VALUE_MENU_CAP}件を超えるため、先頭${HINT_VALUE_MENU_CAP}件のみ表示しています。`;
    case "timedOut":
      return "候補の抽出に時間がかかったため、一覧は出しません。Other に入力できます。";
  }
}

export type HintValueMenuSession = {
  /** Esc / 外側と同じく onCancel を呼ぶ */
  close: () => void;
  /** コールバックなしで外す（dispose 用） */
  dispose: () => void;
};

/**
 * ポインタ付近に演算子トグル + （任意）`<select>` + Other 自由入力 + OK を出す。
 * デフォルト演算子は `in`（複数可）。`=` / `*=` / `>` / `<` は1件のみ。
 * Other に文字があれば一覧選択より優先（`in` はカンマ区切り）。
 * OK で確定、Esc / 外側クリックでキャンセル。値なしの OK は無効。
 */
export function openHintValueMenu(options: {
  values: string[];
  clientX: number;
  clientY: number;
  /** 一覧の下に出す注意（例: 候補過多で先頭のみ） */
  notice?: string | null;
  onConfirm: (values: string[], operator: HintValueOperator) => void;
  onCancel: () => void;
}): HintValueMenuSession {
  let closed = false;
  let operator: HintValueOperator = "in";
  const hasList = options.values.length > 0;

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
    const tip = HINT_VALUE_OPERATOR_TITLES[op];
    // fixed メニュー上では UA の title がほぼ出ないので data-tooltip + CSS で出す
    btn.setAttribute("title", tip);
    btn.setAttribute("data-tooltip", tip);
    btn.setAttribute("aria-label", `${op}: ${tip}`);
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

  let select: HTMLSelectElement | null = null;
  if (hasList) {
    select = document.createElement("select");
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
  }

  const otherRow = document.createElement("label");
  otherRow.className = OTHER_CLASS;
  const otherInput = document.createElement("input");
  otherInput.type = "text";
  otherInput.className = OTHER_INPUT_CLASS;
  otherInput.setAttribute("aria-label", "Other value");
  otherInput.placeholder = "Other…";
  otherRow.append(otherInput);

  const actions = document.createElement("div");
  actions.className = ACTIONS_CLASS;
  const okBtn = document.createElement("button");
  okBtn.type = "button";
  okBtn.className = OK_CLASS;
  okBtn.textContent = "OK";
  okBtn.disabled = true;
  actions.append(otherRow, okBtn);

  panel.appendChild(ops);
  if (select) {
    panel.appendChild(select);
  }
  if (options.notice) {
    const noticeEl = document.createElement("div");
    noticeEl.className = MENU_NOTICE_CLASS;
    noticeEl.setAttribute("role", "status");
    noticeEl.textContent = options.notice;
    panel.appendChild(noticeEl);
  }
  panel.appendChild(actions);
  document.body.appendChild(panel);
  placeMenu(panel, options.clientX, options.clientY);
  if (select) {
    select.focus();
  } else {
    otherInput.focus();
  }

  const allowMultiple = () => operator === "in";

  const selectedFromList = (): string[] =>
    select
      ? Array.from(select.selectedOptions).map((o) => o.value)
      : [];

  const resolvedValues = (): string[] => {
    const fromOther = parseHintValueOtherInput(
      otherInput.value,
      allowMultiple()
    );
    if (fromOther.length > 0) {
      return fromOther;
    }
    const fromList = selectedFromList();
    return allowMultiple() ? fromList : fromList.slice(0, 1);
  };

  const syncOk = () => {
    okBtn.disabled = resolvedValues().length === 0;
  };

  const keepFirstSelectionOnly = () => {
    if (!select) {
      return;
    }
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
    if (select) {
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
    }
    syncOk();
  };

  select?.addEventListener("change", () => {
    if (!allowMultiple()) {
      keepFirstSelectionOnly();
    }
    syncOk();
  });

  otherInput.addEventListener("input", () => {
    syncOk();
  });

  const confirm = () => {
    const values = resolvedValues();
    if (values.length === 0) {
      return;
    }
    finish(() => options.onConfirm(values, operator));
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
