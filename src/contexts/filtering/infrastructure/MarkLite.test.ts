/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarkLite } from "./MarkLite";

class FakeHighlight {
  private ranges = new Set<Range>();
  constructor(...ranges: Range[]) {
    for (const r of ranges) this.ranges.add(r);
  }
  add(range: Range) {
    this.ranges.add(range);
  }
  delete(range: Range) {
    return this.ranges.delete(range);
  }
  get size() {
    return this.ranges.size;
  }
  [Symbol.iterator]() {
    return this.ranges[Symbol.iterator]();
  }
}

describe("MarkLite", () => {
  const registry = new Map<string, FakeHighlight>();

  beforeEach(() => {
    registry.clear();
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

  it("同一 root では create が同じインスタンスを返す", () => {
    const root = document.createElement("div");
    root.textContent = "apple banana";
    const a = MarkLite.create(root);
    const b = MarkLite.create(root);
    expect(a).toBe(b);
  });

  it("unmark で自インスタンスのハイライトだけ消える", () => {
    const el1 = document.createElement("div");
    el1.textContent = "apple";
    const el2 = document.createElement("div");
    el2.textContent = "apple pie";

    const m1 = MarkLite.create(el1);
    const m2 = MarkLite.create(el2);
    m1.markRegExp(/apple/i, { className: "mark-yellow" });
    m2.markRegExp(/apple/i, { className: "mark-yellow" });

    expect(registry.get("mark-yellow")?.size).toBe(2);

    m1.unmark();
    expect(registry.get("mark-yellow")?.size).toBe(1);

    m2.unmark();
    expect(registry.has("mark-yellow")).toBe(false);
  });

  it("新規インスタンスではなくキャッシュ経由の unmark で消える", () => {
    const root = document.createElement("div");
    root.textContent = "apple";
    MarkLite.create(root).markRegExp(/apple/i, { className: "c1" });
    expect(registry.get("c1")?.size).toBe(1);

    // removeMarkers 相当: 再度 create して unmark
    MarkLite.create(root).unmark();
    expect(registry.has("c1")).toBe(false);
  });

  it("clearAllListilHighlights は既知キーをレジストリから消す", () => {
    registry.set("listil-custom-mark-yellow", new FakeHighlight());
    registry.set("other-app", new FakeHighlight());
    MarkLite.clearAllListilHighlights();
    expect(registry.has("listil-custom-mark-yellow")).toBe(false);
    expect(registry.has("other-app")).toBe(true);
  });
});
