import { Logger } from "@/shared/infrastructure/logging/Logger";
import {
  defaultSetting,
  type FilterSettingInterface,
  type FilterSettingSet,
  type ListSettingInterface,
  type SerializedFilterSettingInterface,
} from "./FilterSetting";

/**
 * 個別フィルタ設定のシリアライズ
 */
export function serializeFilterSetting(
  setting: FilterSettingInterface
): SerializedFilterSettingInterface {
  return {
    pattern: setting.pattern,
    useRegex: setting.useRegex,
    regexSource: setting.regex ? setting.regex.source : null,
    regexFlags: setting.regex ? setting.regex.flags : null,
    criterion: setting.criterion,
    marker: setting.marker,
    markerColor: setting.markerColor,
    invertMarkerColor: setting.invertMarkerColor,
    highlight: setting.highlight,
    grayOut: setting.grayOut,
    hide: setting.hide,
    invertMatch: setting.invertMatch,
    narrow: setting.narrow,
    includeHiddenText: setting.includeHiddenText,
    includeAttributes: setting.includeAttributes,
    includeFormValues: setting.includeFormValues,
  };
}

/**
 * 個別フィルタ設定のデシリアライズ
 */
export function deserializeFilterSetting(
  serialized: SerializedFilterSettingInterface
): FilterSettingInterface {
  let regex: RegExp | null = null;
  try {
    if (serialized.regexSource && serialized.regexFlags !== null) {
      regex = new RegExp(serialized.regexSource, serialized.regexFlags);
    }
  } catch (e) {
    Logger.error("[listil] 正規表現の復元に失敗しました", e);
    throw e;
  }
  return {
    pattern:
      serialized.pattern ??
      serialized.criterion ??
      serialized.regexSource ??
      "",
    // 旧データは正規表現前提だったので、regexSource がある場合は useRegex 既定 true
    useRegex: serialized.useRegex ?? Boolean(serialized.regexSource),
    regex,
    criterion: serialized.criterion,
    marker: serialized.marker,
    markerColor: serialized.markerColor ?? defaultSetting.markerColor,
    invertMarkerColor:
      serialized.invertMarkerColor ?? defaultSetting.invertMarkerColor,
    highlight: serialized.highlight,
    grayOut: serialized.grayOut,
    hide: serialized.hide,
    invertMatch: serialized.invertMatch,
    narrow: serialized.narrow,
    includeHiddenText:
      serialized.includeHiddenText ?? defaultSetting.includeHiddenText,
    includeAttributes:
      serialized.includeAttributes ?? defaultSetting.includeAttributes,
    includeFormValues:
      serialized.includeFormValues ?? defaultSetting.includeFormValues,
  };
}

/**
 * フィルタ設定セットのシリアライズ
 */
export function serializeFilterSettingSet(
  filterSettingSet: FilterSettingSet
): FilterSettingSet<SerializedFilterSettingInterface> {
  const serialized: FilterSettingSet<SerializedFilterSettingInterface> = {};
  for (const key in filterSettingSet) {
    serialized[key] = {
      name: filterSettingSet[key].name ?? undefined,
      list: filterSettingSet[key].list.map(serializeFilterSetting),
    };
  }
  return serialized;
}

/**
 * フィルタ設定セットのデシリアライズ
 */
export function deserializeFilterSettingSet(
  serialized: FilterSettingSet<SerializedFilterSettingInterface>
): FilterSettingSet {
  const deserialized: FilterSettingSet = {};
  for (const key in serialized) {
    const filterSetting = serialized[key];
    deserialized[key] = {
      name: filterSetting.name ?? undefined,
      list: Array.isArray(filterSetting.list)
        ? filterSetting.list.map(deserializeFilterSetting)
        : [],
    };
  }
  return deserialized;
}

/**
 * リスト設定のシリアライズ（ListSettingInterface → JSON）
 */
export function serializeListSetting(
  setting: ListSettingInterface
): ListSettingInterface<SerializedFilterSettingInterface> {
  return {
    name: setting.name,
    listId: setting.listId,
    filterSettingSet: serializeFilterSettingSet(setting.filterSettingSet),
  };
}

/**
 * リスト設定のデシリアライズ（JSON → ListSettingInterface）
 */
export function deserializeListSetting(
  serialized: ListSettingInterface<SerializedFilterSettingInterface>
): ListSettingInterface {
  return {
    ...serialized,
    filterSettingSet: deserializeFilterSettingSet(serialized.filterSettingSet),
  };
}
