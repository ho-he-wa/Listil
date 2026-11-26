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

  it("excludes lists under ancestors with menu/nav suffix", () => {
    root.innerHTML = `<div id="sideMenu"><ul>${makeLis(10)}</ul></div>`;
    expect(new ListFinder([root]).findLists()).toHaveLength(0);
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
