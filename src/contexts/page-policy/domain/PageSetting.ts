export type PageSetting = {
  enabled: boolean;
  urlPattern: string;
};

/** @deprecated Prefer PageSetting. Kept for gradual migration. */
export type PageSettingType = PageSetting;
