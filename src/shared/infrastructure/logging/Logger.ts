type LogArgs = unknown[];

export const Logger = {
  debug(...args: LogArgs): void {
    console.debug(...args);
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
};
