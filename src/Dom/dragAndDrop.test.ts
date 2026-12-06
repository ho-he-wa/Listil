/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { dragAndDrop } from "./dragAndDrop";

describe("dragAndDrop", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("dispose で document リスナーを外す", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const addSpy = vi.spyOn(document, "addEventListener");
    const removeSpy = vi.spyOn(document, "removeEventListener");

    const dnd = dragAndDrop(el);
    dnd.apply();
    expect(addSpy).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(addSpy).toHaveBeenCalledWith("mouseup", expect.any(Function));

    dnd.dispose();
    expect(removeSpy).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith("mouseup", expect.any(Function));

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it("apply の二重呼び出しはリスナーを重複追加しない", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const addSpy = vi.spyOn(el, "addEventListener");

    const dnd = dragAndDrop(el);
    dnd.apply();
    dnd.apply();
    expect(
      addSpy.mock.calls.filter(([type]) => type === "mousedown")
    ).toHaveLength(1);

    addSpy.mockRestore();
  });

  it("shouldStart が false なら onDragStart も動かない", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const onDragStart = vi.fn();
    const dnd = dragAndDrop(el, {
      shouldStart: () => false,
      onDragStart,
    });
    dnd.apply();
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    expect(onDragStart).not.toHaveBeenCalled();
    dnd.dispose();
  });

  it("anchor: right-bottom では right/bottom を更新する", () => {
    vi.stubGlobal("innerWidth", 1000);
    vi.stubGlobal("innerHeight", 800);
    const el = document.createElement("div");
    document.body.appendChild(el);
    el.getBoundingClientRect = () =>
      ({
        left: 800,
        top: 700,
        right: 900,
        bottom: 760,
        width: 100,
        height: 60,
        x: 800,
        y: 700,
        toJSON: () => ({}),
      }) as DOMRect;
    const dnd = dragAndDrop(el, { anchor: "right-bottom" });
    dnd.apply();
    el.dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        button: 0,
        clientX: 850,
        clientY: 730,
      })
    );
    document.dispatchEvent(
      new MouseEvent("mousemove", { clientX: 820, clientY: 710 })
    );
    // offset: right-clientX=50, bottom-clientY=30 → right=1000-820-50=130, bottom=800-710-30=60
    expect(el.style.right).toBe("130px");
    expect(el.style.bottom).toBe("60px");
    dnd.dispose();
    vi.unstubAllGlobals();
  });
});


