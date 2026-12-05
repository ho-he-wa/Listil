/** 時間軸の種類。日付・時刻・日時は互いに比較しない */
export type TemporalKind = "date" | "time" | "datetime";

const DATE_YMD = /^(?<y>\d{4})-(?<m>\d{1,2})-(?<d>\d{1,2})$/;
const DATE_SLASH = /^(?<y>\d{4})\/(?<m>\d{1,2})\/(?<d>\d{1,2})$/;
const DATE_JP = /^(?<y>\d{4})年(?<m>\d{1,2})月(?<d>\d{1,2})日$/;
const TIME_HMS = /^(?<h>\d{1,2}):(?<min>\d{2})(?::(?<s>\d{2}))?$/;

/**
 * 日付・時刻・日時。文字列全体が時間表現のときだけ構築する。
 */
export class TemporalValue {
  public readonly kind: TemporalKind;
  /** 同 kind 内での比較用ランク */
  public readonly rank: number;

  private constructor(kind: TemporalKind, rank: number) {
    this.kind = kind;
    this.rank = rank;
  }

  /**
   * 相対・年なし・MM/DD/YYYY・タイムゾーン付きは undefined。
   */
  public static of(str: string): TemporalValue | undefined {
    const trimmed = str.trim();
    if (trimmed === "") {
      return undefined;
    }
    if (TemporalValue.hasTimezoneSuffix(trimmed)) {
      return undefined;
    }

    const datetime = TemporalValue.parseDateTime(trimmed);
    if (datetime) {
      return datetime;
    }
    const date = TemporalValue.parseDate(trimmed);
    if (date) {
      return date;
    }
    return TemporalValue.parseTime(trimmed);
  }

  private static hasTimezoneSuffix(s: string): boolean {
    if (/[zZ]$/.test(s)) {
      return true;
    }
    // 末尾の ±HH:MM / ±HHMM（日付の -MM-DD と区別するため 4 桁分を要求）
    return /[+-]\d{2}:?\d{2}$/.test(s);
  }

  private static parseDate(s: string): TemporalValue | undefined {
    const m = DATE_YMD.exec(s) ?? DATE_SLASH.exec(s) ?? DATE_JP.exec(s);
    if (!m?.groups) {
      return undefined;
    }
    const y = Number(m.groups.y);
    const month = Number(m.groups.m);
    const d = Number(m.groups.d);
    if (!TemporalValue.isValidYmd(y, month, d)) {
      return undefined;
    }
    return new TemporalValue("date", y * 10000 + month * 100 + d);
  }

  private static parseTime(s: string): TemporalValue | undefined {
    const m = TIME_HMS.exec(s);
    if (!m?.groups) {
      return undefined;
    }
    const h = Number(m.groups.h);
    const min = Number(m.groups.min);
    const sec = m.groups.s != null ? Number(m.groups.s) : 0;
    if (!TemporalValue.isValidHms(h, min, sec)) {
      return undefined;
    }
    return new TemporalValue("time", h * 3600 + min * 60 + sec);
  }

  private static parseDateTime(s: string): TemporalValue | undefined {
    const tIndex = s.indexOf("T");
    const spIndex = s.indexOf(" ");
    let sepAt = -1;
    if (tIndex >= 0 && (spIndex < 0 || tIndex < spIndex)) {
      sepAt = tIndex;
    } else if (spIndex >= 0) {
      sepAt = spIndex;
    }
    if (sepAt < 0) {
      return undefined;
    }
    const datePart = s.slice(0, sepAt);
    const timePart = s.slice(sepAt + 1);
    if (datePart === "" || timePart === "") {
      return undefined;
    }
    const date = TemporalValue.parseDate(datePart);
    const time = TemporalValue.parseTime(timePart);
    if (!date || !time) {
      return undefined;
    }
    const y = Math.floor(date.rank / 10000);
    const month = Math.floor((date.rank % 10000) / 100);
    const d = date.rank % 100;
    const h = Math.floor(time.rank / 3600);
    const min = Math.floor((time.rank % 3600) / 60);
    const sec = time.rank % 60;
    const ms = new Date(y, month - 1, d, h, min, sec).getTime();
    if (Number.isNaN(ms)) {
      return undefined;
    }
    return new TemporalValue("datetime", ms);
  }

  private static isValidYmd(y: number, m: number, d: number): boolean {
    if (m < 1 || m > 12 || d < 1 || d > 31) {
      return false;
    }
    const dt = new Date(y, m - 1, d);
    return (
      dt.getFullYear() === y &&
      dt.getMonth() === m - 1 &&
      dt.getDate() === d
    );
  }

  private static isValidHms(h: number, min: number, sec: number): boolean {
    return (
      h >= 0 && h <= 23 && min >= 0 && min <= 59 && sec >= 0 && sec <= 59
    );
  }
}
