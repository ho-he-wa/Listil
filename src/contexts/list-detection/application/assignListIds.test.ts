/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  assignListIds,
  buildListIdGroupKey,
  parseGeneratedListId,
  resolveListIdMarkSource,
  sanitizeListIdMark,
} from "./assignListIds";

describe("sanitizeListIdMark", () => {
  it("normalizes text for id segment", () => {
    expect(sanitizeListIdMark("Search Results")).toBe("search-results");
    expect(sanitizeListIdMark("  Foo__Bar  ")).toBe("foo__bar");
  });

  it("returns null for empty or symbol-only input", () => {
    expect(sanitizeListIdMark("   ")).toBeNull();
    expect(sanitizeListIdMark("@@@")).toBeNull();
  });
});

describe("buildListIdGroupKey / parseGeneratedListId", () => {
  it("builds keys with and without mark", () => {
    expect(buildListIdGroupKey("main", null)).toBe("listil-main");
    expect(buildListIdGroupKey("main", "grid")).toBe("listil-main-grid");
    expect(buildListIdGroupKey(undefined, null)).toBe("listil-");
    expect(buildListIdGroupKey(undefined, "grid")).toBe("listil--grid");
  });

  it("parses generated ids including mark segments", () => {
    expect(parseGeneratedListId("listil-main-list-0")).toEqual({
      groupKey: "listil-main",
      index: 0,
    });
    expect(parseGeneratedListId("listil-main-search-results-list-2")).toEqual({
      groupKey: "listil-main-search-results",
      index: 2,
    });
    expect(parseGeneratedListId("results")).toBeNull();
  });
});

describe("resolveListIdMarkSource", () => {
  it("prefers data-testid over aria-label, title, and caption", () => {
    const table = document.createElement("table");
    table.setAttribute("data-testid", "grid");
    table.setAttribute("aria-label", "Results");
    table.setAttribute("title", "T");
    table.innerHTML = "<caption>Cap</caption><tr><td>a</td><td>b</td></tr>";
    expect(resolveListIdMarkSource(table)).toBe("grid");
  });

  it("uses data-test-id when data-testid is absent", () => {
    const ul = document.createElement("ul");
    ul.setAttribute("data-test-id", "legacy");
    expect(resolveListIdMarkSource(ul)).toBe("legacy");
  });

  it("falls through aria-label → title → caption", () => {
    const withAria = document.createElement("ul");
    withAria.setAttribute("aria-label", "A");
    withAria.setAttribute("title", "T");
    expect(resolveListIdMarkSource(withAria)).toBe("A");

    const withTitle = document.createElement("ul");
    withTitle.setAttribute("title", "T");
    expect(resolveListIdMarkSource(withTitle)).toBe("T");

    const table = document.createElement("table");
    table.innerHTML = "<caption>Cap</caption><tr><td>a</td><td>b</td></tr>";
    expect(resolveListIdMarkSource(table)).toBe("Cap");
  });

  it("ignores aria-labelledby", () => {
    const ul = document.createElement("ul");
    ul.setAttribute("aria-labelledby", "heading-1");
    expect(resolveListIdMarkSource(ul)).toBeUndefined();
  });
});

describe("assignListIds", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("assigns sequential ids under the same ancestor group when unmarked", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul>${"<li>x</li>".repeat(2)}</ul>
        <ul>${"<li>y</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    const lists = Array.from(document.querySelectorAll("ul"));
    expect(lists[0].id).toBe("listil-main-list-0");
    expect(lists[1].id).toBe("listil-main-list-1");
  });

  it("does not reuse an existing generated id after SPA insertion", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul id="listil-main-list-0">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    const main = document.getElementById("main")!;
    const inserted = document.createElement("ul");
    inserted.innerHTML = "<li>b</li><li>c</li>";
    main.appendChild(inserted);

    assignListIds(document.body);
    expect(inserted.id).toBe("listil-main-list-1");
  });

  it("keeps an existing page id and does not rewrite it from marks", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul id="results" data-testid="grid" aria-label="Results">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe("results");
  });

  it("embeds data-testid as mark segment, not as a standalone unique id", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul data-testid="SearchResults">${"<li>a</li>".repeat(2)}</ul>
        <ul data-testid="SearchResults">${"<li>b</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    const lists = Array.from(document.querySelectorAll("ul"));
    expect(lists[0].id).toBe("listil-main-searchresults-list-0");
    expect(lists[1].id).toBe("listil-main-searchresults-list-1");
  });

  it("uses aria-label mark when test id is absent", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul aria-label="Search Results">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe(
      "listil-main-search-results-list-0"
    );
  });

  it("uses title mark when higher-priority marks are absent", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul title="Sidebar List">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe(
      "listil-main-sidebar-list-list-0"
    );
  });

  it("uses table caption as mark", () => {
    document.body.innerHTML = `
      <div id="main">
        <table>
          <caption>Sales 2024</caption>
          <tr><td>a</td><td>b</td></tr>
          <tr><td>c</td><td>d</td></tr>
        </table>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("table")!.id).toBe(
      "listil-main-sales-2024-list-0"
    );
  });

  it("keeps independent counters for different marks under the same ancestor", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul data-testid="grid">${"<li>a</li>".repeat(2)}</ul>
        <ul>${"<li>b</li>".repeat(2)}</ul>
        <ul data-testid="grid">${"<li>c</li>".repeat(2)}</ul>
        <ul aria-label="Other">${"<li>d</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    const lists = Array.from(document.querySelectorAll("ul"));
    expect(lists.map((li) => li.id)).toEqual([
      "listil-main-grid-list-0",
      "listil-main-list-0",
      "listil-main-grid-list-1",
      "listil-main-other-list-0",
    ]);
  });

  it("does not shift a marked group's index when an unmarked list is inserted earlier", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul id="listil-main-grid-list-0" data-testid="grid">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    const main = document.getElementById("main")!;
    const unmarked = document.createElement("ul");
    unmarked.innerHTML = "<li>x</li><li>y</li>";
    main.insertBefore(unmarked, main.firstChild);

    const anotherGrid = document.createElement("ul");
    anotherGrid.setAttribute("data-testid", "grid");
    anotherGrid.innerHTML = "<li>c</li><li>d</li>";
    main.appendChild(anotherGrid);

    assignListIds(document.body);
    expect(unmarked.id).toBe("listil-main-list-0");
    expect(document.getElementById("listil-main-grid-list-0")).toBeTruthy();
    expect(anotherGrid.id).toBe("listil-main-grid-list-1");
  });

  it("ignores aria-labelledby for marking", () => {
    document.body.innerHTML = `
      <div id="main">
        <span id="h1">Heading</span>
        <ul aria-labelledby="h1">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe("listil-main-list-0");
  });

  it("falls back to unmarked numbering when mark sanitizes to empty", () => {
    document.body.innerHTML = `
      <div id="main">
        <ul aria-label="@@@">${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe("listil-main-list-0");
  });

  it("skips occupied generated ids when allocating", () => {
    document.body.innerHTML = `
      <div id="main">
        <div id="listil-main-list-0"></div>
        <ul>${"<li>a</li>".repeat(2)}</ul>
      </div>
    `;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe("listil-main-list-1");
  });

  it("assigns under empty ancestor group", () => {
    document.body.innerHTML = `<ul>${"<li>a</li>".repeat(2)}</ul>`;
    assignListIds(document.body);
    expect(document.querySelector("ul")!.id).toBe("listil--list-0");
  });
});
