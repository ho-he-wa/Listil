import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildHintCriterion,
  canStartHintPick,
  cancelCriterionHintPick,
  resolveTableColumnFromTarget,
  startCriterionHintPick,
} from "./criterionHintPick";
import { parsePatternInput } from "./parsePatternInput";

describe("canStartHintPick", () => {
  it("is true for empty or blank keyword（仮値で開始できる）", () => {
    expect(canStartHintPick("")).toBe(true);
    expect(canStartHintPick("   ")).toBe(true);
  });

  it("is false when the field already holds a *-criterion", () => {
    expect(canStartHintPick("*~Distance = 2.0km")).toBe(false);
  });

  it("is true for a keyword", () => {
    expect(canStartHintPick("2.0km")).toBe(true);
    expect(canStartHintPick("  2.0km ")).toBe(true);
  });
});

describe("buildHintCriterion", () => {
  it("builds *~<hint> *= <keyword>（部分一致）", () => {
    expect(buildHintCriterion("Distance", "2.0km")).toBe(
      "*~Distance *= 2.0km"
    );
  });

  it("trims the keyword", () => {
    expect(buildHintCriterion("Distance", "  2.0km  ")).toBe(
      "*~Distance *= 2.0km"
    );
  });

  it("uses {keyword} when the keyword is empty", () => {
    expect(buildHintCriterion("Distance", "")).toBe(
      "*~Distance *= {keyword}"
    );
  });

  it("uses {keyword} when the field already holds a *-criterion", () => {
    expect(buildHintCriterion("Distance", "*~Price <= 3")).toBe(
      "*~Distance *= {keyword}"
    );
  });

  it("produces a criterion the parser accepts when a keyword is given", () => {
    const built = buildHintCriterion("Distance", "2.0km");
    expect(parsePatternInput(built).ok).toBe(true);
  });
});

describe("startCriterionHintPick", () => {
  afterEach(() => {
    cancelCriterionHintPick();
    document.documentElement.classList.remove(
      "listil-criterion-hint-pick-active"
    );
    vi.useRealTimers();
  });

  it("picks the word at the clicked point after arming", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      resolveHint: () => "Distance",
    });
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(true);

    // 起動クリックの mouseup では拾わない
    document.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();

    vi.runAllTimers();
    document.body.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).toHaveBeenCalledWith("Distance");
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(false);
  });

  it("stays active when no word is at the point", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      resolveHint: () => null,
    });
    vi.runAllTimers();
    document.body.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(true);
  });

  it("ignores clicks on listil chrome", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const chrome = document.createElement("div");
    chrome.className = "listil-root";
    document.body.appendChild(chrome);
    startCriterionHintPick({
      onPicked,
      resolveHint: () => "Distance",
    });
    vi.runAllTimers();
    chrome.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();
    chrome.remove();
  });

  it("cancels on Escape and calls onCancel", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startCriterionHintPick({
      onPicked,
      onCancel,
      resolveHint: () => "Distance",
    });
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPicked).not.toHaveBeenCalled();
  });

  it("picks the th text when clicking a td in the table", () => {
    vi.useFakeTimers();
    const table = document.createElement("table");
    table.innerHTML = `
      <thead><tr><th>Name</th><th>Distance</th></tr></thead>
      <tbody>
        <tr><td>Shop A</td><td>2.0km</td></tr>
        <tr><td>Shop B</td><td>1.5km</td></tr>
      </tbody>
    `;
    document.body.appendChild(table);

    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      targetList: table,
      resolveHint: () => "2.0km",
    });
    vi.runAllTimers();

    const targetTd = table.querySelectorAll("tbody tr")[0].querySelectorAll("td")[1];
    targetTd.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 10, clientY: 10 })
    );
    expect(onPicked).toHaveBeenCalledWith("Distance");
    table.remove();
  });
});

describe("resolveTableColumnFromTarget", () => {
  it("ignores tables outside targetList", () => {
    const t1 = document.createElement("table");
    t1.innerHTML = "<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>";
    const t2 = document.createElement("table");
    t2.innerHTML = "<thead><tr><th>B</th></tr></thead><tbody><tr><td>2</td></tr></tbody>";
    document.body.append(t1, t2);
    expect(resolveTableColumnFromTarget(t2.querySelector("td"), t1)).toBeNull();
    expect(
      resolveTableColumnFromTarget(t1.querySelector("td"), t1)?.headerText
    ).toBe("A");
    t1.remove();
    t2.remove();
  });

  it("thead に th の行があれば、先頭の td だけのタイトル行より th の行を見出しにする", () => {
    const t = document.createElement("table");
    t.innerHTML =
      "<thead><tr><td colspan=\"2\">売上一覧</td></tr><tr><th>Name</th><th>Price</th></tr></thead><tbody><tr><td>Apple</td><td>100</td></tr></tbody>";
    document.body.append(t);
    const bodyTd = t.querySelectorAll("tbody td")[1];
    expect(resolveTableColumnFromTarget(bodyTd, t)?.headerText).toBe("Price");
    t.remove();
  });

  it("thead の td 見出しより、本文の行見出し th（scope=row）で列をずらさない", () => {
    const t = document.createElement("table");
    t.innerHTML =
      '<thead><tr><td>項目</td><td>値</td></tr></thead><tbody><tr><th scope="row">A</th><td>100</td></tr></tbody>';
    document.body.append(t);
    const valueTd = t.querySelectorAll("tbody td")[0];
    expect(resolveTableColumnFromTarget(valueTd, t)?.headerText).toBe("値");
    t.remove();
  });

  it("thead の列見出し th があれば、行見出し th の列でも列位置を合わせる", () => {
    const t = document.createElement("table");
    t.innerHTML =
      '<thead><tr><th></th><th>価格</th></tr></thead><tbody><tr><th scope="row">A</th><td>100</td></tr></tbody>';
    document.body.append(t);
    const valueTd = t.querySelectorAll("tbody td")[0];
    expect(resolveTableColumnFromTarget(valueTd, t)?.headerText).toBe("価格");
    t.remove();
  });

  it("thead がない表は、先頭 tr に列見出し th があるときだけ見出しにする", () => {
    const withTh = document.createElement("table");
    withTh.innerHTML =
      "<tbody><tr><th>名前</th><th>価格</th></tr><tr><td>Apple</td><td>100</td></tr></tbody>";
    document.body.append(withTh);
    expect(
      resolveTableColumnFromTarget(withTh.querySelectorAll("tbody td")[1], withTh)
        ?.headerText
    ).toBe("価格");
    withTh.remove();

    const tdOnly = document.createElement("table");
    tdOnly.innerHTML =
      "<tbody><tr><td>名前</td><td>価格</td></tr><tr><td>Apple</td><td>100</td></tr></tbody>";
    document.body.append(tdOnly);
    expect(
      resolveTableColumnFromTarget(tdOnly.querySelectorAll("tbody td")[1], tdOnly)
    ).toBeNull();
    tdOnly.remove();
  });

  it("recognizes td inside thead as header cells", () => {
    const t = document.createElement("table");
    t.innerHTML =
      "<thead><tr><td>Name</td><td>Price</td></tr></thead><tbody><tr><td>Apple</td><td>100</td></tr></tbody>";
    document.body.append(t);
    const headerTd = t.querySelectorAll("thead td")[1];
    const bodyTd = t.querySelectorAll("tbody td")[1];
    expect(resolveTableColumnFromTarget(headerTd, t)?.headerText).toBe("Price");
    expect(resolveTableColumnFromTarget(bodyTd, t)?.headerText).toBe("Price");
    t.remove();
  });
});
