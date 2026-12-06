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

  it("select の change で onSelect、メニューを外す", () => {
    const onSelect = vi.fn();
    const onCancel = vi.fn();
    openHintValueMenu({
      values: ["2.0km", "1.5km"],
      clientX: 40,
      clientY: 50,
      onSelect,
      onCancel,
    });
    const select = document.querySelector(
      "select.listil-criterion-hint-value-menu"
    ) as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(select.options).toHaveLength(2);
    expect(select.size).toBeGreaterThan(1);
    select.selectedIndex = 0;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith("2.0km");
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      document.querySelector("select.listil-criterion-hint-value-menu")
    ).toBeNull();
  });

  it("Escape で onCancel", () => {
    const onSelect = vi.fn();
    const onCancel = vi.fn();
    openHintValueMenu({
      values: ["A"],
      clientX: 10,
      clientY: 10,
      onSelect,
      onCancel,
    });
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("dispose はコールバックなしで外す", () => {
    const onSelect = vi.fn();
    const onCancel = vi.fn();
    const session = openHintValueMenu({
      values: ["A"],
      clientX: 10,
      clientY: 10,
      onSelect,
      onCancel,
    });
    session.dispose();
    expect(onSelect).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      document.querySelector("select.listil-criterion-hint-value-menu")
    ).toBeNull();
  });
});
