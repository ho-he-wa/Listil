/**
 * @vitest-environment jsdom
 */
/**
 * フィルタフラグ（invert / hidden / attr / form / narrow）の退行テスト。
 * 実画面で確認した挙動を、ListFilter.apply() の結果（付く class）で固定する。
 * 既知の不具合は known-defects.test.ts に分けてある（ここは全て通る前提）。
 */
import { beforeEach, describe, expect, it } from "vitest";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { ListFilter } from "./ApplyFilter";

function setting(
  overrides: Partial<FilterSettingInterface>
): FilterSettingInterface {
  return {
    ...defaultSetting,
    marker: false,
    ...overrides,
  };
}

function mountList(html: string, tag: "ul" | "table" = "ul"): HTMLElement {
  document.body.innerHTML = "";
  const list = document.createElement(tag);
  list.dataset.listSettingId = "list-0";
  list.innerHTML = html;
  document.body.appendChild(list);
  return list;
}

function items(list: HTMLElement): HTMLElement[] {
  return Array.from(list.querySelectorAll<HTMLElement>("li"));
}

describe("invertMatch（反転）", () => {
  let list: HTMLElement;

  beforeEach(() => {
    list = mountList(`
      <li>apple pie</li>
      <li>banana split</li>
      <li>cherry tart</li>
    `);
  });

  it("反転すると、マッチしない項目が highlight の対象になる", () => {
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, invertMatch: true, highlight: true })],
    }).apply();

    const [apple, banana, cherry] = items(list);
    expect(apple.classList.contains("listil-highlight-item")).toBe(false);
    expect(banana.classList.contains("listil-highlight-item")).toBe(true);
    expect(cherry.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("反転すると、マッチした項目が hide の対象になる", () => {
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, invertMatch: true, hide: true })],
    }).apply();

    const [apple, banana] = items(list);
    expect(apple.classList.contains("listil-hide")).toBe(true);
    expect(banana.classList.contains("listil-hide")).toBe(false);
  });

  it("反転すると、マッチした項目が grayOut の対象になる", () => {
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, invertMatch: true, grayOut: true })],
    }).apply();

    const [apple, banana] = items(list);
    expect(apple.classList.contains("listil-grayout")).toBe(true);
    expect(banana.classList.contains("listil-grayout")).toBe(false);
  });

  it("criterion（*@）でも反転が効き、マッチした項目に反転色のマーカーが付く", () => {
    const criterionList = mountList(`
      <li data-kind="food">apple</li>
      <li data-kind="drink">banana</li>
    `);
    new ListFilter(criterionList, {
      name: "s1",
      list: [
        setting({
          criterion: "*@[data-kind] = food",
          invertMatch: true,
          marker: true,
        }),
      ],
    }).apply();

    const [food, drink] = items(criterionList);
    expect(food.classList.contains("listil-custom-mark-purple")).toBe(true);
    expect(drink.classList.contains("listil-custom-mark-purple")).toBe(false);
  });
});

describe("hidden（includeHiddenText）", () => {
  const html = `
    <li><span>visible</span><span style="display:none">secret-display</span></li>
    <li><span>visible</span><span aria-hidden="true">secret-aria</span></li>
    <li><span>visible</span><span style="visibility:hidden">secret-visibility</span></li>
    <li><span>visible</span><span hidden>secret-hidden-attr</span></li>
    <li><script>secret-script</script>visible</li>
  `;

  it("既定（OFF）では、非表示の文字列はマッチしない", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /secret/i, highlight: true })],
    }).apply();

    for (const item of items(list)) {
      expect(item.classList.contains("listil-highlight-item")).toBe(false);
    }
  });

  it("ON にすると、非表示（display / aria-hidden / visibility / hidden 属性）の文字列もマッチする", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({
          regex: /secret/i,
          highlight: true,
          includeHiddenText: true,
        }),
      ],
    }).apply();

    const [a, b, c, d, script] = items(list);
    expect(a.classList.contains("listil-highlight-item")).toBe(true);
    expect(b.classList.contains("listil-highlight-item")).toBe(true);
    expect(c.classList.contains("listil-highlight-item")).toBe(true);
    expect(d.classList.contains("listil-highlight-item")).toBe(true);
    expect(script.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("OFF では、script の中身（表示されない文字列）もマッチしない", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /secret-script/i, highlight: true })],
    }).apply();

    expect(items(list)[4].classList.contains("listil-highlight-item")).toBe(
      false
    );
  });
});

describe("attr（includeAttributes）", () => {
  const html = `
    <li><a href="https://example.com/secret-href">link</a></li>
    <li><img src="/img/secret-src.png" alt="x"></li>
    <li><span data-note="secret-data">n</span></li>
    <li title="secret-title">t</li>
    <li class="secret-class">c</li>
  `;

  it("既定（OFF）では、属性の値はマッチしない", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /secret/i, highlight: true })],
    }).apply();

    for (const item of items(list)) {
      expect(item.classList.contains("listil-highlight-item")).toBe(false);
    }
  });

  it("ON にすると、href・src・data-* の値がマッチする", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /secret/i, highlight: true, includeAttributes: true }),
      ],
    }).apply();

    const [href, src, data] = items(list);
    expect(href.classList.contains("listil-highlight-item")).toBe(true);
    expect(src.classList.contains("listil-highlight-item")).toBe(true);
    expect(data.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("ON でも、title と class の値は対象外としてマッチしない", () => {
    const list = mountList(html);
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /secret/i, highlight: true, includeAttributes: true }),
      ],
    }).apply();

    const [, , , title, cls] = items(list);
    expect(title.classList.contains("listil-highlight-item")).toBe(false);
    expect(cls.classList.contains("listil-highlight-item")).toBe(false);
  });
});

describe("form（includeFormValues）", () => {
  // textarea は本文がテキストとして読まれるので、値は JS で入れる（フォーム値の経路を通す）
  const html = `
    <li><input name="q" value="secret-input"></li>
    <li><select name="s"><option value="secret-select" selected>x</option></select></li>
    <li><textarea name="t"></textarea></li>
    <li><input type="checkbox" name="c" value="secret-unchecked"></li>
    <li><input type="checkbox" name="c2" value="secret-checked" checked></li>
    <li><input name="d" value="secret-disabled" disabled></li>
  `;

  function mountForm(): HTMLElement {
    const list = mountList(html);
    (list.querySelector("textarea") as HTMLTextAreaElement).value =
      "secret-textarea";
    return list;
  }

  it("既定（OFF）では、フォームの値はマッチしない", () => {
    const list = mountForm();
    new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /secret/i, highlight: true })],
    }).apply();

    for (const item of items(list)) {
      expect(item.classList.contains("listil-highlight-item")).toBe(false);
    }
  });

  it("ON にすると、input・select・textarea の値がマッチする", () => {
    const list = mountForm();
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /secret/i, highlight: true, includeFormValues: true }),
      ],
    }).apply();

    const [input, select, textarea] = items(list);
    expect(input.classList.contains("listil-highlight-item")).toBe(true);
    expect(select.classList.contains("listil-highlight-item")).toBe(true);
    expect(textarea.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("ON でも、チェックされていない checkbox はマッチしない", () => {
    const list = mountForm();
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /secret/i, highlight: true, includeFormValues: true }),
      ],
    }).apply();

    const [, , , unchecked] = items(list);
    expect(unchecked.classList.contains("listil-highlight-item")).toBe(false);
  });

  it("ON なら、チェック済みの checkbox と disabled の input はマッチする", () => {
    const list = mountForm();
    new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /secret/i, highlight: true, includeFormValues: true }),
      ],
    }).apply();

    const [, , , , checked, disabled] = items(list);
    expect(checked.classList.contains("listil-highlight-item")).toBe(true);
    expect(disabled.classList.contains("listil-highlight-item")).toBe(true);
  });
});

describe("narrow（絞り込み）", () => {
  it("li では listil-narrow が付き、clear で外れる", () => {
    const list = mountList(`
      <li>apple pie</li>
      <li>banana split</li>
    `);
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, narrow: true })],
    });
    filter.apply();

    const [apple, banana] = items(list);
    expect(apple.classList.contains("listil-narrow")).toBe(false);
    expect(banana.classList.contains("listil-narrow")).toBe(true);

    filter.clear();
    expect(banana.classList.contains("listil-narrow")).toBe(false);
  });

  it("テーブル行では td の中身を .listil-td-inner で包み、clear で元に戻す", () => {
    const table = mountList(
      `<thead><tr><th>name</th></tr></thead>
       <tbody>
         <tr><td>apple</td></tr>
         <tr><td>banana</td></tr>
       </tbody>`,
      "table"
    );

    const filter = new ListFilter(table, {
      name: "s1",
      list: [setting({ regex: /apple/i, narrow: true })],
    });
    filter.apply();

    const rows = Array.from(table.querySelectorAll("tbody tr"));
    expect(rows[0].querySelector(".listil-td-inner")).toBeNull();
    const wrapped = rows[1].querySelector("td .listil-td-inner");
    expect(wrapped).not.toBeNull();
    expect(wrapped?.textContent).toBe("banana");

    filter.clear();
    expect(table.querySelector(".listil-td-inner")).toBeNull();
    expect(rows[1].querySelector("td")?.textContent).toBe("banana");
  });
});
