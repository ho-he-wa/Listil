/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  MARKER_TITLE_SUPPORTED,
  MARKER_TITLE_UNSUPPORTED,
  supportsCssHighlightApi,
} from "./cssHighlightSupport";

describe("supportsCssHighlightApi", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
  });

  it("Highlight API が揃っていれば true", () => {
    Reflect.set(globalThis, "CSS", { highlights: new Map() });
    Reflect.set(globalThis, "Highlight", class {});
    expect(supportsCssHighlightApi()).toBe(true);
  });

  it("無い環境では false", () => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
    expect(supportsCssHighlightApi()).toBe(false);
  });

  it("title 定数が空でない", () => {
    expect(MARKER_TITLE_SUPPORTED.length).toBeGreaterThan(0);
    expect(MARKER_TITLE_UNSUPPORTED.length).toBeGreaterThan(0);
  });
});
