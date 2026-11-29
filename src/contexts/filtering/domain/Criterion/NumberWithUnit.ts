import { Logger } from "@/shared/infrastructure/logging/Logger";

/** 単位の次元。カタログ外は unknown */
export type UnitDimension =
  | "mass"
  | "data"
  | "length"
  | "count"
  | "unknown";

type CatalogEntry = {
  dimension: Exclude<UnitDimension, "unknown">;
  /** 基準単位への係数（mass:g / data:B / length:m / count:1） */
  scaleToBase: number;
};

/**
 * 既知単位カタログ。キーは照合用の正規形。
 * mass/length は小文字、data は慣例どおり B/KB/MB/GB/TB。
 * count は漢数字倍率（千・万・億・兆）。
 */
const UNIT_CATALOG: Record<string, CatalogEntry> = {
  // mass (base: g)
  g: { dimension: "mass", scaleToBase: 1 },
  mg: { dimension: "mass", scaleToBase: 1e-3 },
  kg: { dimension: "mass", scaleToBase: 1e3 },
  μg: { dimension: "mass", scaleToBase: 1e-6 },
  ug: { dimension: "mass", scaleToBase: 1e-6 },
  // data (base: B) — ビット系は入れない
  B: { dimension: "data", scaleToBase: 1 },
  KB: { dimension: "data", scaleToBase: 1e3 },
  kB: { dimension: "data", scaleToBase: 1e3 },
  MB: { dimension: "data", scaleToBase: 1e6 },
  GB: { dimension: "data", scaleToBase: 1e9 },
  TB: { dimension: "data", scaleToBase: 1e12 },
  // length (base: m)
  m: { dimension: "length", scaleToBase: 1 },
  mm: { dimension: "length", scaleToBase: 1e-3 },
  cm: { dimension: "length", scaleToBase: 1e-2 },
  km: { dimension: "length", scaleToBase: 1e3 },
  μm: { dimension: "length", scaleToBase: 1e-6 },
  um: { dimension: "length", scaleToBase: 1e-6 },
  // count (base: 1) — 漢数字倍率
  千: { dimension: "count", scaleToBase: 1e3 },
  万: { dimension: "count", scaleToBase: 1e4 },
  億: { dimension: "count", scaleToBase: 1e8 },
  兆: { dimension: "count", scaleToBase: 1e12 },
};

function resolveCatalog(unit: string): CatalogEntry | undefined {
  if (!unit) {
    return undefined;
  }
  // 1文字は完全一致のみ（G → g の誤認を防ぐ）
  if (unit.length === 1) {
    return UNIT_CATALOG[unit];
  }
  if (UNIT_CATALOG[unit]) {
    return UNIT_CATALOG[unit];
  }
  // mass / length: KM → km など
  const lower = unit.toLowerCase();
  if (UNIT_CATALOG[lower]) {
    return UNIT_CATALOG[lower];
  }
  // data: mb → MB など
  const upper = unit.toUpperCase();
  if (UNIT_CATALOG[upper]) {
    return UNIT_CATALOG[upper];
  }
  return undefined;
}

/**
 * 単位あり数値
 */
export class NumberWithUnit {
  public readonly value;
  public readonly unit;
  public readonly dimension: UnitDimension;
  private readonly scaleToBase: number;

  /**
   * @param value 数値
   * @param unit 単位
   */
  private constructor(
    value: number,
    unit: string = "",
    dimension: UnitDimension = "unknown",
    scaleToBase: number = 1
  ) {
    this.value = value;
    this.unit = unit;
    this.dimension = dimension;
    this.scaleToBase = scaleToBase;
  }

  /**
   * 文字列から変換
   */
  public static of(str: string) {
    // format: {value}{unit}
    const regex = new RegExp(/(?<value>[+-]?\d+\.?\d*)\s*(?<unit>[\wμ]?\S*)?/u);
    // 3桁区切り文字(カンマ or 空白)を削除
    const matches = regex.exec(str.replaceAll(",", "").replaceAll(" ", ""));
    Logger.debug(`NumberWithUnit.of('${str}')`);
    if (matches == null || !matches.groups || !matches.groups.value) {
      return undefined;
    }
    const value = Number.parseFloat(matches.groups.value ?? "");
    const unit = matches.groups.unit ?? "";
    const entry = resolveCatalog(unit);
    return new this(
      value,
      unit,
      entry?.dimension ?? "unknown",
      entry?.scaleToBase ?? 1
    );
  }

  /**
   * 基準単位へ換算した値。カタログ外は生の数値。
   */
  public toBase(): number {
    return this.value * this.scaleToBase;
  }

  /**
   * 数値に変換
   *
   * @param applyScale true の場合、既知単位なら基準単位へ換算。false は生の値
   */
  public toNumber(applyScale: boolean = true) {
    return applyScale ? this.toBase() : this.value;
  }
}
