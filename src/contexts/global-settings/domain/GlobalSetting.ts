/**
 * 全体デフォルト設定。旧 `enabled` は使わない（あっても無視）。
 */
export type GlobalSetting = {
  /** pick: 空クリックで語を取る。未設定は false */
  pickClickWord?: boolean;
};

export const GLOBAL_SETTING_KEY = "globalSetting";
