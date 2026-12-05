/**
 * @vitest-environment node
 */
import { describe, expect, it } from "vitest";
import { HOVER_MOVE_NOISE_PX, isMoveTowardPoint } from "./hoverTowardDock";

describe("isMoveTowardPoint", () => {
  const dock = { x: 900, y: 700 };

  it("ノイズ未満の移動は向かっていないとみなす", () => {
    expect(
      isMoveTowardPoint(
        { x: 100, y: 400 },
        { x: 100 + HOVER_MOVE_NOISE_PX - 1, y: 400 },
        dock
      )
    ).toBe(false);
  });

  it("ドック方向への移動は true", () => {
    expect(
      isMoveTowardPoint({ x: 100, y: 400 }, { x: 200, y: 480 }, dock)
    ).toBe(true);
  });

  it("ドックから遠ざかる移動は false", () => {
    expect(
      isMoveTowardPoint({ x: 800, y: 650 }, { x: 100, y: 400 }, dock)
    ).toBe(false);
  });

  it("ドックと直交に近い横移動でも、近づく成分があれば true", () => {
    // 右へ大きく・わずかにドックと逆の y でも、x で近づく
    expect(
      isMoveTowardPoint({ x: 100, y: 700 }, { x: 300, y: 710 }, dock)
    ).toBe(true);
  });

  it("ドック真上から左へ離れる移動は false", () => {
    expect(
      isMoveTowardPoint({ x: 900, y: 400 }, { x: 700, y: 400 }, dock)
    ).toBe(false);
  });
});
