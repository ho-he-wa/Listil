import { describe, expect, it } from "vitest";
import { TemporalValue } from "./TemporalValue";

describe("TemporalValue.of", () => {
  it("parses ISO and slash dates", () => {
    expect(TemporalValue.of("2024-01-15")?.kind).toBe("date");
    expect(TemporalValue.of("2024-1-5")?.kind).toBe("date");
    expect(TemporalValue.of("2024/12/05")?.kind).toBe("date");
    expect(TemporalValue.of("2024/1/5")?.kind).toBe("date");
  });

  it("parses Japanese dates", () => {
    expect(TemporalValue.of("2024年1月15日")?.kind).toBe("date");
    expect(TemporalValue.of("2024年12月05日")?.kind).toBe("date");
  });

  it("parses times", () => {
    expect(TemporalValue.of("12:30")?.kind).toBe("time");
    expect(TemporalValue.of("9:05")?.kind).toBe("time");
    expect(TemporalValue.of("12:30:45")?.kind).toBe("time");
    expect(TemporalValue.of("00:00")?.rank).toBe(0);
    expect(TemporalValue.of("1:00")?.rank).toBe(3600);
  });

  it("parses datetimes with space or T", () => {
    expect(TemporalValue.of("2024-01-15 12:30")?.kind).toBe("datetime");
    expect(TemporalValue.of("2024-01-15T12:30:00")?.kind).toBe("datetime");
    expect(TemporalValue.of("2024年1月15日 9:05")?.kind).toBe("datetime");
  });

  it("rejects invalid calendar dates", () => {
    expect(TemporalValue.of("2024-02-30")).toBeUndefined();
    expect(TemporalValue.of("2024/13/01")).toBeUndefined();
  });

  it("rejects invalid times", () => {
    expect(TemporalValue.of("24:00")).toBeUndefined();
    expect(TemporalValue.of("12:60")).toBeUndefined();
  });

  it("rejects relative, yearless, and US ambiguous forms", () => {
    expect(TemporalValue.of("3日前")).toBeUndefined();
    expect(TemporalValue.of("1/15")).toBeUndefined();
    expect(TemporalValue.of("01/15/2024")).toBeUndefined();
  });

  it("rejects timezone suffixes", () => {
    expect(TemporalValue.of("2024-01-15T12:30:00Z")).toBeUndefined();
    expect(TemporalValue.of("2024-01-15T12:30:00+09:00")).toBeUndefined();
  });

  it("rejects strings with surrounding text", () => {
    expect(TemporalValue.of("公開日 2024-01-15")).toBeUndefined();
    expect(TemporalValue.of("12:30頃")).toBeUndefined();
  });

  it("orders same-kind ranks", () => {
    const a = TemporalValue.of("2024-01-01")!;
    const b = TemporalValue.of("2024-12-31")!;
    expect(a.rank).toBeLessThan(b.rank);
    const t0 = TemporalValue.of("09:00")!;
    const t1 = TemporalValue.of("18:30")!;
    expect(t0.rank).toBeLessThan(t1.rank);
  });
});
