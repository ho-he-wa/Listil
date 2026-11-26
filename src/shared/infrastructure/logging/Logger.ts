type LogArgs = unknown[];

const isDebugEnabled =
  typeof import.meta !== "undefined" &&
  Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

/**
 * アプリ共通ロガー。debug / time 系は開発ビルドでのみ出力する。
 */
export const Logger = {
  debug(...args: LogArgs): void {
    if (isDebugEnabled) {
      console.debug(...args);
    }
  },
  info(...args: LogArgs): void {
    console.log(...args);
  },
  warn(...args: LogArgs): void {
    console.warn(...args);
  },
  error(...args: LogArgs): void {
    console.error(...args);
  },
  time(label: string): void {
    if (isDebugEnabled) {
      console.time(label);
    }
  },
  timeLog(label: string): void {
    if (isDebugEnabled) {
      console.timeLog(label);
    }
  },
  timeEnd(label: string): void {
    if (isDebugEnabled) {
      console.timeEnd(label);
    }
  },
};
