/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HINT_VALUE_MENU_CAP,
  collectUniqueColumnValues,
  createUniqueValueCollector,
  hintValueNoticeMessage,
  openHintValueMenu,
  parseHintValueOtherInput,
} from "./criterionHintValueMenu";

function cell(text: string): HTMLElement {
  const td = document.createElement("td");
  td.textContent = text;
  return td;
}

describe("collectUniqueColumnValues", () => {
  it("空セルを除きユニークを辞書順にする", () => {
    const got = collectUniqueColumnValues([
      cell("B"),
      cell(""),
      cell("A"),
      cell("B"),
      cell("  C  "),
    ]);
    expect(got.status).toBe("ok");
    expect(got.values).toEqual(["A", "B", "C"]);
  });

  it("cap 超過なら overCap で先頭 cap 件を残す", () => {
    const cells = Array.from({ length: HINT_VALUE_MENU_CAP + 1 }, (_, i) =>
      cell(`v${String(i).padStart(2, "0")}`)
    );
    const got = collectUniqueColumnValues(cells);
    expect(got.status).toBe("overCap");
    expect(got.values).toHaveLength(HINT_VALUE_MENU_CAP);
    expect(got.values[0]).toBe("v00");
  });

  it("0 件なら empty", () => {
    expect(collectUniqueColumnValues([cell(""), cell("  ")])).toEqual({
      values: [],
      status: "empty",
    });
  });
});

describe("createUniqueValueCollector", () => {
  it("ユニーク数が cap を超えた時点で打ち切り、cap 件は残す", () => {
    const collector = createUniqueValueCollector({
      cap: 2,
      budgetMs: 10_000,
    });
    expect(collector.add("a")).toBe(true);
    expect(collector.add("b")).toBe(true);
    expect(collector.add("c")).toBe(false);
    expect(collector.result()).toEqual({
      values: ["a", "b"],
      status: "overCap",
    });
  });

  it("時間上限を超えたら timedOut", () => {
    let t = 0;
    const collector = createUniqueValueCollector({
      cap: 100,
      budgetMs: 5,
      now: () => t,
    });
    expect(collector.add("a")).toBe(true);
    t = 10;
    expect(collector.add("b")).toBe(false);
    expect(collector.result()).toEqual({ values: [], status: "timedOut" });
  });
});

describe("hintValueNoticeMessage", () => {
  it("status ごとの文言", () => {
    expect(hintValueNoticeMessage("ok")).toBeNull();
    expect(hintValueNoticeMessage("empty")).toContain("取り出せなかった");
    expect(hintValueNoticeMessage("empty")).toContain("Other");
    expect(hintValueNoticeMessage("overCap")).toContain(
      `先頭${HINT_VALUE_MENU_CAP}件`
    );
    expect(hintValueNoticeMessage("timedOut")).toContain("時間がかかった");
    expect(hintValueNoticeMessage("timedOut")).toContain("Other");
  });
});

describe("parseHintValueOtherInput", () => {
  it("空は空配列", () => {
    expect(parseHintValueOtherInput("  ", true)).toEqual([]);
    expect(parseHintValueOtherInput("", false)).toEqual([]);
  });

  it("単一演算子は trim した1件", () => {
    expect(parseHintValueOtherInput(" 2.5km ", false)).toEqual(["2.5km"]);
    expect(parseHintValueOtherInput("a, b", false)).toEqual(["a, b"]);
  });

  it("in はカンマ区切り", () => {
    expect(parseHintValueOtherInput("a, b , ,c", true)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});

describe("openHintValueMenu", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("notice があれば一覧の下に出す", () => {
    openHintValueMenu({
      values: ["A", "B"],
      clientX: 10,
      clientY: 10,
      notice: "候補が多すぎます",
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
    });
    const notice = document.querySelector(
      ".listil-criterion-hint-value-menu-notice"
    );
    expect(notice?.textContent).toBe("候補が多すぎます");
  });

  it("デフォルト in で multiple、OK で値と演算子を渡す", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    openHintValueMenu({
      values: ["2.0km", "1.5km", "3.0km"],
      clientX: 40,
      clientY: 50,
      onConfirm,
      onCancel,
    });
    const panel = document.querySelector(".listil-criterion-hint-value-menu");
    const select = panel!.querySelector("select") as HTMLSelectElement;
    const ok = panel!.querySelector(
      ".listil-criterion-hint-value-menu-ok"
    ) as HTMLButtonElement;
    expect(select.multiple).toBe(true);
    expect(ok.disabled).toBe(true);
    const ops = Array.from(
      panel!.querySelectorAll<HTMLButtonElement>(
        ".listil-criterion-hint-value-menu-op"
      )
    );
    expect(ops.map((b) => b.title)).toEqual([
      "Match any selected value",
      "Equals (compares numbers and dates as values)",
      "Contains",
      "Greater than",
      "Less than",
    ]);
    expect(ops.map((b) => b.getAttribute("data-tooltip"))).toEqual(
      ops.map((b) => b.title)
    );

    select.options[0].selected = true;
    select.options[2].selected = true;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(ok.disabled).toBe(false);

    ok.click();
    expect(onConfirm).toHaveBeenCalledWith(["2.0km", "3.0km"], "in");
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      document.querySelector(".listil-criterion-hint-value-menu")
    ).toBeNull();
  });

  it("= に切ると single になり、複数選択は先頭1件に落とす", () => {
    const onConfirm = vi.fn();
    openHintValueMenu({
      values: ["2.0km", "1.5km", "3.0km"],
      clientX: 40,
      clientY: 50,
      onConfirm,
      onCancel: vi.fn(),
    });
    const panel = document.querySelector(".listil-criterion-hint-value-menu")!;
    const select = panel.querySelector("select") as HTMLSelectElement;
    select.options[0].selected = true;
    select.options[2].selected = true;
    select.dispatchEvent(new Event("change", { bubbles: true }));

    const eqBtn = Array.from(
      panel.querySelectorAll(".listil-criterion-hint-value-menu-op")
    ).find((el) => el.textContent === "=") as HTMLButtonElement;
    eqBtn.click();

    expect(select.multiple).toBe(false);
    expect(Array.from(select.selectedOptions).map((o) => o.value)).toEqual([
      "2.0km",
    ]);

    const ok = panel.querySelector(
      ".listil-criterion-hint-value-menu-ok"
    ) as HTMLButtonElement;
    ok.click();
    expect(onConfirm).toHaveBeenCalledWith(["2.0km"], "=");
  });

  it("Escape で onCancel", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    openHintValueMenu({
      values: ["A"],
      clientX: 10,
      clientY: 10,
      onConfirm,
      onCancel,
    });
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("dispose はコールバックなしで外す", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const session = openHintValueMenu({
      values: ["A"],
      clientX: 10,
      clientY: 10,
      onConfirm,
      onCancel,
    });
    session.dispose();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      document.querySelector(".listil-criterion-hint-value-menu")
    ).toBeNull();
  });

  it("Other 入力があれば一覧より優先する", () => {
    const onConfirm = vi.fn();
    openHintValueMenu({
      values: ["2.0km", "1.5km"],
      clientX: 10,
      clientY: 10,
      onConfirm,
      onCancel: vi.fn(),
    });
    const panel = document.querySelector(".listil-criterion-hint-value-menu")!;
    const select = panel.querySelector("select") as HTMLSelectElement;
    const other = panel.querySelector(
      ".listil-criterion-hint-value-menu-other-input"
    ) as HTMLInputElement;
    const ok = panel.querySelector(
      ".listil-criterion-hint-value-menu-ok"
    ) as HTMLButtonElement;
    select.options[0].selected = true;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    other.value = "2.5km";
    other.dispatchEvent(new Event("input", { bubbles: true }));
    const gtBtn = Array.from(
      panel.querySelectorAll(".listil-criterion-hint-value-menu-op")
    ).find((el) => el.textContent === ">") as HTMLButtonElement;
    gtBtn.click();
    ok.click();
    expect(onConfirm).toHaveBeenCalledWith(["2.5km"], ">");
  });

  it("一覧なしでも Other だけで確定できる", () => {
    const onConfirm = vi.fn();
    openHintValueMenu({
      values: [],
      clientX: 10,
      clientY: 10,
      notice: "値を取り出せなかった",
      onConfirm,
      onCancel: vi.fn(),
    });
    const panel = document.querySelector(".listil-criterion-hint-value-menu")!;
    expect(panel.querySelector("select")).toBeNull();
    const other = panel.querySelector(
      ".listil-criterion-hint-value-menu-other-input"
    ) as HTMLInputElement;
    const ok = panel.querySelector(
      ".listil-criterion-hint-value-menu-ok"
    ) as HTMLButtonElement;
    expect(ok.disabled).toBe(true);
    other.value = "a, b";
    other.dispatchEvent(new Event("input", { bubbles: true }));
    expect(ok.disabled).toBe(false);
    ok.click();
    expect(onConfirm).toHaveBeenCalledWith(["a", "b"], "in");
  });
});
