/**
 * @vitest-environment jsdom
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
});
