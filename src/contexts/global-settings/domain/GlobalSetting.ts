/**
 * 将来のデフォルトフィルタ等用。enabled は使わない（旧データにあっても無視）。
 */
export type GlobalSetting = Record<string, never>;

export const GLOBAL_SETTING_KEY = "globalSetting";
