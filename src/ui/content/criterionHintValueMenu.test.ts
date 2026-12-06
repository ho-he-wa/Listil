/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HINT_VALUE_MENU_CAP,
  collectUniqueColumnValues,
  openHintValueMenu,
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
    expect(got.overCap).toBe(false);
    expect(got.values).toEqual(["A", "B", "C"]);
  });

  it("cap 超過なら overCap で values 空", () => {
    const cells = Array.from({ length: HINT_VALUE_MENU_CAP + 1 }, (_, i) =>
      cell(`v${i}`)
    );
    const got = collectUniqueColumnValues(cells);
    expect(got.overCap).toBe(true);
    expect(got.values).toEqual([]);
  });

  it("0 件なら空・overCap false", () => {
    expect(collectUniqueColumnValues([cell(""), cell("  ")])).toEqual({
      values: [],
      overCap: false,
    });
  });
});

describe("openHintValueMenu", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("OK で選んだ値を onConfirm（multiple 対応）", () => {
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

    select.options[0].selected = true;
    select.options[2].selected = true;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(ok.disabled).toBe(false);

    ok.click();
    expect(onConfirm).toHaveBeenCalledWith(["2.0km", "3.0km"]);
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      document.querySelector(".listil-criterion-hint-value-menu")
    ).toBeNull();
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
});
