/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  beginDockHostDragPosition,
  ensureDockHost,
  resetDockHostPosition,
} from "./dockHost";

describe("dockHost position", () => {
  afterEach(() => {
    document.body.replaceChildren();
    resetDockHostPosition();
    vi.unstubAllGlobals();
  });

  it("beginDockHostDragPosition は right/bottom を付け left/top を auto にする", () => {
    vi.stubGlobal("innerWidth", 1000);
    vi.stubGlobal("innerHeight", 800);
    const host = ensureDockHost();
    host.getBoundingClientRect = () =>
      ({
        left: 40,
        top: 50,
        right: 140,
        bottom: 90,
        width: 100,
        height: 40,
        x: 40,
        y: 50,
        toJSON: () => ({}),
      }) as DOMRect;
    beginDockHostDragPosition(host);
    expect(host.style.right).toBe("860px");
    expect(host.style.bottom).toBe("710px");
    expect(host.style.left).toBe("auto");
    expect(host.style.top).toBe("auto");
  });

  it("resetDockHostPosition はインライン位置を消す", () => {
    const host = ensureDockHost();
    host.style.right = "10px";
    host.style.bottom = "20px";
    host.style.left = "auto";
    host.style.top = "auto";
    resetDockHostPosition(host);
    expect(host.style.left).toBe("");
    expect(host.style.top).toBe("");
    expect(host.style.right).toBe("");
    expect(host.style.bottom).toBe("");
  });
});
