/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vitest";
import { assignListIds } from "./assignListIds";

describe("assignListIds", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("assigns sequential ids under the same ancestor group", () => {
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
    expect(document.getElementById("listil-main-list-0")).toBe(
      main.querySelector("ul")
    );
  });
});
