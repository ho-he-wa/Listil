/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addPseudoType, PseudoType } from "./PseudoType";

vi.mock("@/Dom/isComputedInvisible", () => ({
  isComputedInvisible: () => false,
}));

describe("addPseudoType", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it('role="listitem" を持つ div が 5 件以上ある親要素に pseudotype を付与する', () => {
    const container = document.createElement("div");
    for (let i = 0; i < 5; i++) {
      const item = document.createElement("div");
      item.setAttribute("role", "listitem");
      item.textContent = `Item ${i}`;
      container.appendChild(item);
    }
    document.body.appendChild(container);

    addPseudoType(document.body);

    expect(container.dataset.pseudotype).toBe(PseudoType.list);
    for (const child of Array.from(container.children) as HTMLElement[]) {
      expect(child.dataset.pseudotype).toBe(PseudoType.listitem);
    }
  });

  it('role="listitem" が 5 件未満の親要素には pseudotype を付与しない', () => {
    const container = document.createElement("div");
    for (let i = 0; i < 4; i++) {
      const item = document.createElement("div");
      item.setAttribute("role", "listitem");
      container.appendChild(item);
    }
    document.body.appendChild(container);

    addPseudoType(document.body);

    expect(container.dataset.pseudotype).toBeUndefined();
  });

  it("10 件以上の同種 div 子要素を持つ要素に pseudotype を付与する", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 10; i++) {
      const item = document.createElement("div");
      item.className = "card";
      item.textContent = `Card ${i}`;
      container.appendChild(item);
    }
    document.body.appendChild(container);

    addPseudoType(document.body);

    expect(container.dataset.pseudotype).toBe(PseudoType.list);
    const marked = container.querySelectorAll(
      `[data-pseudotype="${PseudoType.listitem}"]`
    );
    expect(marked.length).toBe(10);
  });

  it("同種の div 子要素が 9 件以下なら pseudotype を付与しない", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 9; i++) {
      const item = document.createElement("div");
      item.className = "card";
      item.textContent = `Card ${i}`;
      container.appendChild(item);
    }
    document.body.appendChild(container);

    addPseudoType(document.body);

    expect(container.dataset.pseudotype).toBeUndefined();
  });

  it("ul / select などの除外タグには pseudotype を付与しない", () => {
    const ul = document.createElement("ul");
    for (let i = 0; i < 25; i++) {
      const li = document.createElement("li");
      li.textContent = `Row ${i}`;
      ul.appendChild(li);
    }
    const select = document.createElement("select");
    for (let i = 0; i < 25; i++) {
      const opt = document.createElement("option");
      opt.textContent = `Opt ${i}`;
      select.appendChild(opt);
    }
    document.body.appendChild(ul);
    document.body.appendChild(select);

    addPseudoType(document.body);

    expect(ul.dataset.pseudotype).toBeUndefined();
    expect(select.dataset.pseudotype).toBeUndefined();
  });

  it("マークダウン記事のように見出しと本文が混在するコンテナは実質リストにしない", () => {
    const article = document.createElement("article");
    for (let i = 0; i < 12; i++) {
      const h2 = document.createElement("h2");
      h2.textContent = `Section ${i}`;
      const p = document.createElement("p");
      p.textContent = `Body ${i}`;
      const pre = document.createElement("pre");
      pre.textContent = `code ${i}`;
      article.append(h2, p, pre);
    }
    document.body.appendChild(article);

    addPseudoType(document.body);

    expect(article.dataset.pseudotype).toBeUndefined();
  });

  it("見出しが混ざっていても同種 div が過半数を占めるタイムライン構造は実質リストにする", () => {
    const feed = document.createElement("div");
    const h2 = document.createElement("h2");
    h2.textContent = "Timeline";
    feed.appendChild(h2);
    for (let i = 0; i < 20; i++) {
      const post = document.createElement("div");
      post.className = "post";
      post.textContent = `Post ${i}`;
      feed.appendChild(post);
    }
    document.body.appendChild(feed);

    addPseudoType(document.body);

    expect(feed.dataset.pseudotype).toBe(PseudoType.list);
    expect(h2.dataset.pseudotype).toBeUndefined();
    const marked = feed.querySelectorAll(
      `[data-pseudotype="${PseudoType.listitem}"]`
    );
    expect(marked.length).toBe(20);
  });

  it('role="list" 配下の article[role="listitem"] など div/p 以外の要素も検出する', () => {
    const list = document.createElement("section");
    list.setAttribute("role", "list");
    for (let i = 0; i < 5; i++) {
      const item = document.createElement("article");
      item.setAttribute("role", "listitem");
      item.textContent = `Article ${i}`;
      list.appendChild(item);
    }
    document.body.appendChild(list);

    addPseudoType(document.body);

    expect(list.dataset.pseudotype).toBe(PseudoType.list);
    expect(
      list.querySelectorAll(`[data-pseudotype="${PseudoType.listitem}"]`).length
    ).toBe(5);
  });

  it("role=feed の直下の記事を項目にし、深い階層の記事は対象外にする", () => {
    const feed = document.createElement("div");
    feed.setAttribute("role", "feed");
    for (let i = 0; i < 6; i++) {
      const article = document.createElement("article");
      const comment = document.createElement("article");
      comment.textContent = `Comment ${i}`;
      article.textContent = `Post ${i}`;
      article.appendChild(comment);
      feed.appendChild(article);
    }
    document.body.appendChild(feed);

    addPseudoType(document.body);

    expect(feed.dataset.pseudotype).toBe(PseudoType.list);
    const marked = feed.querySelectorAll(
      `[data-pseudotype="${PseudoType.listitem}"]`
    );
    expect(marked.length).toBe(6);
    const nested = feed.querySelector<HTMLElement>("article article");
    expect(nested?.dataset.pseudotype).toBeUndefined();
  });

  it("role=feed の記事が 5 件未満なら実質リストにしない", () => {
    const feed = document.createElement("div");
    feed.setAttribute("role", "feed");
    for (let i = 0; i < 4; i++) {
      const article = document.createElement("article");
      article.textContent = `Post ${i}`;
      feed.appendChild(article);
    }
    document.body.appendChild(feed);

    addPseudoType(document.body);

    expect(feed.dataset.pseudotype).toBeUndefined();
  });

  it('ネイティブの ul > li[role="listitem"] には pseudotype を重複付与しない', () => {

    const ul = document.createElement("ul");
    for (let i = 0; i < 6; i++) {
      const li = document.createElement("li");
      li.setAttribute("role", "listitem");
      ul.appendChild(li);
    }
    document.body.appendChild(ul);

    addPseudoType(document.body);

    expect(ul.dataset.pseudotype).toBeUndefined();
  });
});
