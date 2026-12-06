/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  beginDockHostDragPosition,
  ensureDockHost,
  resetDockHostPosition,
} from "./dockHost";

describe("dockHost position", () => {
  afterEach(() => {
    document.body.replaceChildren();
    resetDockHostPosition();
  });

  it("beginDockHostDragPosition は left/top を付け right/bottom を auto にする", () => {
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
    expect(host.style.left).toBe("40px");
    expect(host.style.top).toBe("50px");
    expect(host.style.right).toBe("auto");
    expect(host.style.bottom).toBe("auto");
  });

  it("resetDockHostPosition はインライン位置を消す", () => {
    const host = ensureDockHost();
    host.style.left = "10px";
    host.style.top = "20px";
    host.style.right = "auto";
    host.style.bottom = "auto";
    resetDockHostPosition(host);
    expect(host.style.left).toBe("");
    expect(host.style.top).toBe("");
    expect(host.style.right).toBe("");
    expect(host.style.bottom).toBe("");
  });
});
