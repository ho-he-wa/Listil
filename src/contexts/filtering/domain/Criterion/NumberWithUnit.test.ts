import { describe, expect, it } from "vitest";
import { NumberWithUnit } from "./NumberWithUnit";

describe("NumberWithUnit", () => {
  it("parses plain numbers", () => {
    expect(NumberWithUnit.of("100")?.toNumber()).toBe(100);
    expect(NumberWithUnit.of("+1.5")?.toNumber()).toBe(1.5);
    expect(NumberWithUnit.of("-50")?.toNumber()).toBe(-50);
  });

  it("strips commas and spaces before parsing", () => {
    expect(NumberWithUnit.of("1,000")?.toNumber()).toBe(1000);
    expect(NumberWithUnit.of("1 000")?.toNumber()).toBe(1000);
  });

  it("converts known units to base via catalog", () => {
    expect(NumberWithUnit.of("2.5km")?.toBase()).toBe(2500);
    expect(NumberWithUnit.of("5g")?.toBase()).toBe(5);
    expect(NumberWithUnit.of("5000mg")?.toBase()).toBe(5);
    expect(NumberWithUnit.of("1GB")?.toBase()).toBe(1e9);
  });

  it("assigns dimensions from catalog", () => {
    expect(NumberWithUnit.of("5g")?.dimension).toBe("mass");
    expect(NumberWithUnit.of("1GB")?.dimension).toBe("data");
    expect(NumberWithUnit.of("2.5km")?.dimension).toBe("length");
    expect(NumberWithUnit.of("1.5万")?.dimension).toBe("count");
    expect(NumberWithUnit.of("100")?.dimension).toBe("unknown");
    expect(NumberWithUnit.of("100foo")?.dimension).toBe("unknown");
    expect(NumberWithUnit.of("1G")?.dimension).toBe("unknown");
  });

  it("converts Japanese scale units to base count", () => {
    expect(NumberWithUnit.of("3千")?.toBase()).toBe(3000);
    expect(NumberWithUnit.of("1.5万")?.toBase()).toBe(15000);
    expect(NumberWithUnit.of("2億")?.toBase()).toBe(2e8);
    expect(NumberWithUnit.of("1兆")?.toBase()).toBe(1e12);
  });

  it("does not treat lone G as grams or giga", () => {
    const n = NumberWithUnit.of("1G");
    expect(n?.dimension).toBe("unknown");
    expect(n?.toBase()).toBe(1);
  });

  it("can return raw value without scale", () => {
    expect(NumberWithUnit.of("2.5km")?.toNumber(false)).toBe(2.5);
  });

  it("returns undefined for non-numeric input", () => {
    expect(NumberWithUnit.of("abc")).toBeUndefined();
    expect(NumberWithUnit.of("")).toBeUndefined();
  });

  it("extracts number from surrounding text", () => {
    expect(NumberWithUnit.of("最安値 ¥12,456.12 ！")?.toNumber()).toBe(
      12456.12
    );
  });
});
