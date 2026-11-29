/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { MarkLite } from "../infrastructure/MarkLite";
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

describe("ListFilter", () => {
  let list: HTMLUListElement;

  beforeEach(() => {
    document.body.innerHTML = "";
    list = document.createElement("ul");
    list.dataset.listSettingId = "list-0";
    list.innerHTML = `
      <li>apple pie</li>
      <li>banana split</li>
      <li>cherry tart</li>
    `;
    document.body.appendChild(list);
  });

  it("applies highlight to matched items", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true })],
    });
    filter.apply();

    const items = Array.from(list.querySelectorAll("li"));
    expect(items[0].classList.contains("listil-highlight-item")).toBe(true);
    expect(items[1].classList.contains("listil-highlight-item")).toBe(false);
  });

  it("applies grayOut/hide to non-matched items", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [
        setting({
          regex: /apple/i,
          grayOut: true,
          hide: true,
        }),
      ],
    });
    filter.apply();

    const items = Array.from(list.querySelectorAll("li"));
    expect(items[0].classList.contains("listil-grayout")).toBe(false);
    expect(items[1].classList.contains("listil-grayout")).toBe(true);
    expect(items[1].classList.contains("listil-hide")).toBe(true);
  });

  it("複数フィルタは OR: どれかにマッチした行は others 対象外", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [
        setting({ regex: /apple/i, highlight: true }),
        setting({ regex: /banana/i, grayOut: true }),
      ],
    });
    filter.apply();

    const items = Array.from(list.querySelectorAll("li"));
    // apple: 1つ目でマッチ → highlight、2つ目の grayOut は乗らない
    expect(items[0].classList.contains("listil-highlight-item")).toBe(true);
    expect(items[0].classList.contains("listil-grayout")).toBe(false);
    // banana: 2つ目でマッチ → grayOut 対象外（マッチ側に印はなし）
    expect(items[1].classList.contains("listil-grayout")).toBe(false);
    // cherry: どれにも非マッチ → grayOut
    expect(items[2].classList.contains("listil-grayout")).toBe(true);
  });

  it("inverts matching when invertMatch is true", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [
        setting({
          regex: /apple/i,
          invertMatch: true,
          highlight: true,
          grayOut: true,
        }),
      ],
    });
    filter.apply();

    const items = Array.from(list.querySelectorAll("li"));
    expect(items[0].classList.contains("listil-highlight-item")).toBe(false);
    expect(items[0].classList.contains("listil-grayout")).toBe(true);
    expect(items[1].classList.contains("listil-highlight-item")).toBe(true);
  });

  it("clear removes applied effect classes", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true, grayOut: true })],
    });
    filter.apply();
    filter.clear();

    for (const item of Array.from(list.querySelectorAll("li"))) {
      expect(item.classList.contains("listil-highlight-item")).toBe(false);
      expect(item.classList.contains("listil-grayout")).toBe(false);
    }
  });

  it("Marker OFF で項目ルート自身の特殊条件マーカーも消える", () => {
    const items = Array.from(list.querySelectorAll("li"));
    items[0].id = "50650001";
    items[1].id = "50640000";

    new ListFilter(list, {
      name: "s1",
      list: [
        setting({
          criterion: "*@[id] >= 50650000",
          marker: true,
          markerColor: "listil-custom-mark-yellow",
        }),
      ],
    }).apply();

    expect(items[0].classList.contains("listil-custom-mark-yellow")).toBe(true);

    new ListFilter(list, {
      name: "s1",
      list: [
        setting({
          criterion: "*@[id] >= 50650000",
          marker: false,
        }),
      ],
    }).apply();

    expect(items[0].classList.contains("listil-custom-mark-yellow")).toBe(
      false
    );
    expect(items[0].classList.contains("listil-criterion-matched")).toBe(false);
  });

  it("skips items that were originally display:none", () => {
    const items = Array.from(list.querySelectorAll("li"));
    items[1].style.display = "none";

    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /banana/i, highlight: true })],
    });
    filter.apply();

    expect(items[1].dataset.ignore).toBe("yes");
    expect(items[1].classList.contains("listil-highlight-item")).toBe(false);
  });

  it("applyIncremental は既存効果を消さず新規行だけに効く", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true, grayOut: true })],
    });
    filter.apply();

    const first = list.querySelector("li")!;
    expect(first.classList.contains("listil-highlight-item")).toBe(true);
    expect(first.dataset.listilFiltered).toBe("1");

    const added = document.createElement("li");
    added.textContent = "apple juice";
    list.appendChild(added);

    filter.applyIncremental(
      ListFilter.dirtyItemsFromAdded(list, [added])
    );

    expect(first.classList.contains("listil-highlight-item")).toBe(true);
    expect(added.classList.contains("listil-highlight-item")).toBe(true);
    expect(added.dataset.listilFiltered).toBe("1");
    // 既存の banana 行も gray のまま
    const banana = Array.from(list.querySelectorAll("li")).find((li) =>
      li.textContent?.includes("banana")
    )!;
    expect(banana.classList.contains("listil-grayout")).toBe(true);
  });

  it("applyIncremental は行内 DOM 変更の dirty 行だけ再評価する", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true, grayOut: true })],
    });
    filter.apply();

    const items = Array.from(list.querySelectorAll("li"));
    const apple = items[0];
    const banana = items[1];
    expect(apple.classList.contains("listil-highlight-item")).toBe(true);
    expect(banana.classList.contains("listil-grayout")).toBe(true);

    apple.textContent = "orange zest";
    const textNode = apple.firstChild;
    expect(textNode).toBeTruthy();
    const dirty = ListFilter.dirtyItemsFromAdded(list, [textNode!]);
    expect(dirty).toEqual([apple]);
    filter.applyIncremental(dirty);

    expect(apple.classList.contains("listil-highlight-item")).toBe(false);
    expect(apple.classList.contains("listil-grayout")).toBe(true);
    expect(banana.classList.contains("listil-grayout")).toBe(true);
    expect(banana.dataset.listilFiltered).toBe("1");
  });

  it("applyIncremental は listilFiltered 付きの再利用行を dirty でやり直す", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true, grayOut: true })],
    });
    filter.apply();

    const recycled = document.createElement("li");
    recycled.textContent = "apple cider";
    recycled.dataset.listilFiltered = "1";
    recycled.classList.add("listil-grayout");
    list.appendChild(recycled);

    filter.applyIncremental(
      ListFilter.dirtyItemsFromAdded(list, [recycled])
    );

    expect(recycled.classList.contains("listil-highlight-item")).toBe(true);
    expect(recycled.classList.contains("listil-grayout")).toBe(false);
  });

  it("dirtyItemsFromAdded は既存行の子ノード追加をその行に紐づける", () => {
    const items = Array.from(list.querySelectorAll("li"));
    const span = document.createElement("span");
    span.textContent = " extra";
    items[1].appendChild(span);

    expect(ListFilter.dirtyItemsFromAdded(list, [span])).toEqual([items[1]]);
  });

  it("applyIncremental の二回目は未変更行に触らない", () => {
    const filter = new ListFilter(list, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true })],
    });
    filter.apply();
    const first = list.querySelector("li")!;
    first.classList.add("listil-probe");

    filter.applyIncremental();

    expect(first.classList.contains("listil-probe")).toBe(true);
    expect(first.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("table の新規 tr にも applyIncremental が効く", () => {
    document.body.innerHTML = "";
    const table = document.createElement("table");
    table.innerHTML = `
      <tbody>
        <tr><td>apple pie</td></tr>
        <tr><td>banana split</td></tr>
      </tbody>
    `;
    document.body.appendChild(table);

    const filter = new ListFilter(table, {
      name: "s1",
      list: [setting({ regex: /apple/i, highlight: true, grayOut: true })],
    });
    filter.apply();

    const tr = document.createElement("tr");
    tr.innerHTML = "<td>apple tart</td>";
    table.querySelector("tbody")!.appendChild(tr);

    filter.applyIncremental(ListFilter.dirtyItemsFromAdded(table, [tr]));

    expect(tr.classList.contains("listil-highlight-item")).toBe(true);
    expect(tr.dataset.listilFiltered).toBe("1");
  });
});

describe("ListFilter.clear の Highlight スコープ", () => {
  class FakeHighlight {
    private ranges = new Set<Range>();
    add(range: Range) {
      this.ranges.add(range);
    }
    delete(range: Range) {
      this.ranges.delete(range);
    }
    get size() {
      return this.ranges.size;
    }
  }

  beforeEach(() => {
    document.body.innerHTML = "";
    const registry = new Map<string, FakeHighlight>();
    vi.stubGlobal("Highlight", FakeHighlight);
    vi.stubGlobal("CSS", {
      highlights: {
        get: (name: string) => registry.get(name),
        set: (name: string, highlight: FakeHighlight) => {
          registry.set(name, highlight);
        },
        delete: (name: string) => registry.delete(name),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clear は他リストの MarkLite ハイライトを消さない", () => {
    const listA = document.createElement("ul");
    listA.innerHTML = "<li>apple</li><li>x</li><li>y</li>";
    const listB = document.createElement("ul");
    listB.innerHTML = "<li>apple</li><li>x</li><li>y</li>";
    document.body.append(listA, listB);

    const settingList = {
      name: "s",
      list: [
        setting({
          regex: /apple/i,
          marker: true,
          markerColor: "listil-custom-mark-yellow",
        }),
      ],
    };
    new ListFilter(listA, settingList).apply();
    new ListFilter(listB, settingList).apply();

    expect(
      CSS.highlights.get("listil-custom-mark-yellow")?.size
    ).toBeGreaterThan(0);

    new ListFilter(listA, settingList).clear();

    expect(
      CSS.highlights.get("listil-custom-mark-yellow")?.size
    ).toBeGreaterThan(0);
    MarkLite.create(listB.querySelector("li")!).unmark();
  });
});
