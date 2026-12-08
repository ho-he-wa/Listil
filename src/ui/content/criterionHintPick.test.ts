import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildHintCriterion,
  buildHintValuesCriterion,
  cancelCriterionHintPick,
  collectHintFieldValues,
  resolveTableColumnFromTarget,
  startCriterionHintPick,
} from "./criterionHintPick";
import { parsePatternInput } from "./parsePatternInput";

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

describe("buildHintValuesCriterion", () => {
  it("デフォルト演算子 in で1件でも in (...)", () => {
    expect(buildHintValuesCriterion("Distance", ["2.0km"])).toBe(
      "*~Distance in (2.0km)"
    );
  });

  it("複数は in (...)", () => {
    const built = buildHintValuesCriterion("Distance", ["2.0km", "1.5km"]);
    expect(built).toBe("*~Distance in (2.0km, 1.5km)");
    expect(parsePatternInput(built).ok).toBe(true);
  });

  it("*= / = / > / < は先頭1件だけ使う", () => {
    expect(
      buildHintValuesCriterion("Distance", ["2.0km", "3.0km"], {
        operator: "*=",
      })
    ).toBe("*~Distance *= 2.0km");
    expect(
      buildHintValuesCriterion("Distance", ["2.0km"], { operator: "=" })
    ).toBe("*~Distance = 2.0km");
    expect(
      buildHintValuesCriterion("Distance", ["2.0km"], { operator: ">" })
    ).toBe("*~Distance > 2.0km");
    expect(
      buildHintValuesCriterion("Distance", ["1.0km"], { operator: "<" })
    ).toBe("*~Distance < 1.0km");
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
    expect(onPicked).toHaveBeenCalledWith({ kind: "word", text: "Distance" });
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

  it("picks fieldValues when card label/value are split", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    // 項目内に同型の欄が複数あるとき findFieldRow が欄を認識する
    list.innerHTML = `
      <li>
        <div class="field"><span class="field-label">Name</span><span class="field-val">A</span></div>
        <div class="field"><span class="field-label">Distance</span><span class="field-val">2.0km</span></div>
      </li>
      <li>
        <div class="field"><span class="field-label">Name</span><span class="field-val">B</span></div>
        <div class="field"><span class="field-label">Distance</span><span class="field-val">1.5km</span></div>
      </li>
    `;
    document.body.appendChild(list);
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      targetList: list,
      resolveHint: () => "Distance",
    });
    vi.runAllTimers();

    const label = list.querySelectorAll(".field-label")[1]!;
    label.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 12, clientY: 18 })
    );
    expect(onPicked).toHaveBeenCalledTimes(1);
    const result = onPicked.mock.calls[0][0];
    expect(result.kind).toBe("fieldValues");
    expect(result.headerText).toBe("Distance");
    expect(result.collected.status).toBe("ok");
    expect(result.collected.values).toEqual(["1.5km", "2.0km"]);
    list.remove();
  });

  it("picks word when field label/value cannot be split", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    list.innerHTML = `<li><span>Distance 2.0km</span></li>`;
    document.body.appendChild(list);
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      targetList: list,
      resolveHint: () => "Distance",
    });
    vi.runAllTimers();
    list.querySelector("span")!.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).toHaveBeenCalledWith({ kind: "word", text: "Distance" });
    list.remove();
  });

  it("picks table column payload when clicking a td", () => {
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
    expect(onPicked).toHaveBeenCalledTimes(1);
    const result = onPicked.mock.calls[0][0];
    expect(result.kind).toBe("tableColumn");
    expect(result.headerText).toBe("Distance");
    expect(result.collected.status).toBe("ok");
    expect(result.collected.values).toEqual(["1.5km", "2.0km"]);
    expect(result.clientX).toBe(10);
    expect(result.clientY).toBe(10);
    table.remove();
  });

  it("リスト外クリックはピックを解除する", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    const outside = document.createElement("p");
    outside.textContent = "other";
    document.body.append(list, outside);
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startCriterionHintPick({
      onPicked,
      onCancel,
      targetList: list,
      resolveHint: () => "other",
    });
    vi.advanceTimersByTime(0);
    outside.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPicked).not.toHaveBeenCalled();
    list.remove();
    outside.remove();
  });

  it("ピック後の click を抑止してリンク遷移を防ぐ", () => {
    vi.useFakeTimers();
    const table = document.createElement("table");
    table.innerHTML = `
      <thead><tr><th>Name</th><th><a href="https://example.com/col">Distance</a></th></tr></thead>
      <tbody>
        <tr><td>Shop A</td><td><a href="https://example.com/a">2.0km</a></td></tr>
        <tr><td>Shop B</td><td><a href="https://example.com/b">1.5km</a></td></tr>
      </tbody>
    `;
    document.body.appendChild(table);

    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      targetList: table,
      resolveHint: () => "2.0km",
    });
    vi.advanceTimersByTime(0);

    const targetTd = table.querySelectorAll("tbody tr")[0].querySelectorAll("td")[1];
    const link = targetTd.querySelector("a")!;
    link.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })
    );
    expect(onPicked).toHaveBeenCalledTimes(1);

    const click = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      clientX: 10,
      clientY: 10,
    });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    table.remove();
  });
});

describe("collectHintFieldValues", () => {
  it("field-label/field-val から値候補を集める", () => {
    const list = document.createElement("ul");
    list.innerHTML = `
      <li>
        <div class="field"><span class="field-label">職種</span><span class="field-val">事務</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">1,150円</span></div>
      </li>
      <li>
        <div class="field"><span class="field-label">職種</span><span class="field-val">営業</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">2,000円</span></div>
      </li>
    `;
    document.body.appendChild(list);
    const got = collectHintFieldValues("賃金", list);
    expect(got?.status).toBe("ok");
    expect(got?.values).toEqual(["1,150円", "2,000円"]);
    list.remove();
  });

  it("分離できないときは null", () => {
    const list = document.createElement("ul");
    list.innerHTML = `<li><span>賃金 1,150円</span></li>`;
    document.body.appendChild(list);
    expect(collectHintFieldValues("賃金", list)).toBeNull();
    list.remove();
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
