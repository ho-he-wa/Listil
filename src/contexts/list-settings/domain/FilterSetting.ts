/**
 * フィルタ設定インタフェース
 */
export interface FilterSettingInterface {
  /** パターン欄の生テキスト（表示・編集の正） */
  pattern: string;
  /** true なら正規表現。false ならキーワード（リテラル部分一致） */
  useRegex: boolean;
  regex: RegExp | null;
  criterion: string;
  marker: boolean;
  markerColor: string;
  invertMarkerColor: string;
  highlight: boolean;
  grayOut: boolean;
  hide: boolean;
  invertMatch: boolean;
  narrow: boolean;
  /** 非表示要素のテキストも正規表現対象にする（既定 false） */
  includeHiddenText: boolean;
  /** data-* / href / src も正規表現対象にする（既定 false） */
  includeAttributes: boolean;
  /** form の value も正規表現対象にする（既定 false） */
  includeFormValues: boolean;
}
/**
 * フィルタ設定インタフェース(シリアライズド)
 */
export interface SerializedFilterSettingInterface {
  pattern?: string;
  useRegex?: boolean;
  regexSource: string | null;
  regexFlags: string | null;
  criterion: string;
  marker: boolean;
  markerColor: string;
  invertMarkerColor: string;
  highlight: boolean;
  grayOut: boolean;
  hide: boolean;
  invertMatch: boolean;
  narrow: boolean;
  includeHiddenText?: boolean;
  includeAttributes?: boolean;
  includeFormValues?: boolean;
}
export interface FilterSettingList<
  T extends FilterSettingInterface | SerializedFilterSettingInterface =
    FilterSettingInterface,
> {
  name?: string;
  list: T[];
}
/**
 * フィルタ設定セット
 */
export type FilterSettingSet<
  T extends FilterSettingInterface | SerializedFilterSettingInterface =
    FilterSettingInterface,
> = {
  [key: string]: FilterSettingList<T>;
};
/**
 * リスト設定インタフェース
 */
export interface ListSettingInterface<
  T extends FilterSettingInterface | SerializedFilterSettingInterface =
    FilterSettingInterface,
> {
  name?: string;
  listId: string;
  filterSettingSet: FilterSettingSet<T>;
}

/** 初期デフォルト設定 */
export const defaultSetting: FilterSettingInterface = {
  pattern: "",
  useRegex: false,
  regex: null,
  criterion: "",
  marker: true,
  markerColor: "listil-custom-mark-yellow",
  invertMarkerColor: "listil-custom-mark-purple",
  highlight: false,
  grayOut: false,
  hide: false,
  invertMatch: false,
  narrow: false,
  includeHiddenText: false,
  includeAttributes: false,
  includeFormValues: false,
};
