/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PseudoType } from "../domain/PseudoType";
import { ListFinder } from "./ListFinder";

function makeLis(count: number): string {
  return Array.from({ length: count }, (_, i) => `<li>item ${i}</li>`).join("");
}

function makeTrs(count: number): string {
  return Array.from(
    { length: count },
    (_, i) => `<tr><td>cell ${i}</td></tr>`
  ).join("");
}

describe("ListFinder", () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = "";
    root = document.createElement("main");
    document.body.appendChild(root);
  });

  it("finds ul with 10 or more li", () => {
    root.innerHTML = `<ul>${makeLis(10)}</ul>`;
    const lists = new ListFinder([root]).findLists();
    expect(lists).toHaveLength(1);
    expect(lists[0].tagName).toBe("UL");
  });

  it("ignores ul with fewer than 10 li", () => {
    root.innerHTML = `<ul>${makeLis(9)}</ul>`;
    expect(new ListFinder([root]).findLists()).toHaveLength(0);
  });

  it("finds table with 10 or more tr", () => {
    root.innerHTML = `<table><tbody>${makeTrs(10)}</tbody></table>`;
    const lists = new ListFinder([root]).findLists();
    expect(lists).toHaveLength(1);
    expect(lists[0].tagName).toBe("TABLE");
  });

  it("does not count thead/tfoot rows toward table eligibility", () => {
    // データ行8 + thead1 + tfoot1 = 合計10だが、データ行不足で対象外
    root.innerHTML = `<table>
      <thead><tr><th>h</th></tr></thead>
      <tbody>${makeTrs(8)}</tbody>
      <tfoot><tr><td>f</td></tr></tfoot>
    </table>`;
    expect(new ListFinder([root]).findLists()).toHaveLength(0);
  });

  it("finds table with 10 body rows even if thead/tfoot exist", () => {
    root.innerHTML = `<table>
      <thead><tr><th>h</th></tr></thead>
      <tbody>${makeTrs(10)}</tbody>
      <tfoot><tr><td>f</td></tr></tfoot>
    </table>`;
    expect(new ListFinder([root]).findLists()).toHaveLength(1);
  });

  it("excludes lists inside nav/footer/header", () => {
    root.innerHTML = `<nav><ul>${makeLis(10)}</ul></nav>`;
    expect(new ListFinder([root]).findLists()).toHaveLength(0);
  });

  describe("メニューの除外", () => {
    const ul = `<ul>${makeLis(10)}</ul>`;

    // [説明, root の中身, 期待: 検出されるか]
    const cases: Array<[string, string, boolean]> = [
      ["nav タグ配下", `<nav>${ul}</nav>`, false],
      ["id の単語が nav（main-nav）", `<div id="main-nav">${ul}</div>`, false],
      [
        "class の単語が nav（nav-list）",
        `<div class="nav-list">${ul}</div>`,
        false,
      ],
      ["class の単語が navbar", `<div class="navbar">${ul}</div>`, false],
      [
        "class の単語が navs（_navs のようなトピック一覧）",
        `<div class="_10N8TW_navs">${ul}</div>`,
        false,
      ],
      [
        "class の単語が pagination（ページ送り）",
        `<div class="pagination">${ul}</div>`,
        false,
      ],
      [
        "class の単語が Pagination（大文字・複合）",
        `<div class="prc-Pagination-TablePagination">${ul}</div>`,
        false,
      ],
      ["class の単語が pager", `<div class="pager">${ul}</div>`, false],
      [
        "class が大文字（SITE-NAV）",
        `<div class="SITE-NAV">${ul}</div>`,
        false,
      ],
      [
        "class の単語が navigation",
        `<div class="global-navigation">${ul}</div>`,
        false,
      ],
      ["role=navigation", `<div role="navigation">${ul}</div>`, false],
      ["role=menu（ul 自身）", `<ul role="menu">${makeLis(10)}</ul>`, false],
      ["role=menubar", `<div role="menubar">${ul}</div>`, false],
      ["role=banner（ヘッダー）", `<div role="banner">${ul}</div>`, false],
      [
        "role=contentinfo（フッター）",
        `<div role="contentinfo">${ul}</div>`,
        false,
      ],
      ["role=tablist", `<ul role="tablist">${makeLis(10)}</ul>`, false],
      ["role=toolbar", `<div role="toolbar">${ul}</div>`, false],
      ["role=listbox", `<ul role="listbox">${makeLis(10)}</ul>`, false],
      ["role=radiogroup", `<div role="radiogroup">${ul}</div>`, false],
      [
        "role=dialog（判断保留のため除外しない）",
        `<div role="dialog">${ul}</div>`,
        true,
      ],
      [
        "role=tree（判断保留のため除外しない）",
        `<ul role="tree">${makeLis(10)}</ul>`,
        true,
      ],
      [
        "role=complementary（aside 相当、除外しない）",
        `<div role="complementary">${ul}</div>`,
        true,
      ],
      [
        "menu だけの語（dropdown-menu）は除外しない",
        `<div class="dropdown-menu">${ul}</div>`,
        true,
      ],
      [
        "menu のキャメルケース（sideMenuList）は除外しない",
        `<div class="sideMenuList">${ul}</div>`,
        true,
      ],
      [
        "料理のメニュー（restaurant-menu）は除外しない",
        `<div class="restaurant-menu">${ul}</div>`,
        true,
      ],
      ["aside は除外しない", `<aside>${ul}</aside>`, true],
      [
        "通常のコンテンツ（product-list）",
        `<div class="product-list">${ul}</div>`,
        true,
      ],
    ];

    it.each(cases)("%s", (_label, html, expected) => {
      root.innerHTML = html;
      const found = new ListFinder([root]).findLists().length === 1;
      expect(found).toBe(expected);
    });

    it("html/body のクラスに nav や menu があっても除外しない", () => {
      document.documentElement.className = "nav-open";
      document.body.className = "has-menu-nav";
      try {
        root.innerHTML = ul;
        expect(new ListFinder([root]).findLists()).toHaveLength(1);
      } finally {
        document.documentElement.className = "";
        document.body.className = "";
      }
    });
  });

  it("finds pseudo lists with 10 or more listitems", () => {
    const items = Array.from(
      { length: 10 },
      (_, i) => `<div data-pseudotype="${PseudoType.listitem}">item ${i}</div>`
    ).join("");
    root.innerHTML = `<div data-pseudotype="${PseudoType.list}">${items}</div>`;
    const lists = new ListFinder([root]).findLists();
    expect(lists).toHaveLength(1);
    expect(lists[0].dataset.pseudotype).toBe(PseudoType.list);
  });
});
