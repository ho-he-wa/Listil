import {
  copyFilterSettingSetToClipboard,
  pasteFilterSettingSetFromClipboard,
} from "@/contexts/list-settings/domain/filterSettingSetClipboard";
import type { FilterSettingSet } from "@/contexts/list-settings/domain/FilterSetting";

/**
 * 設定セットをクリップボードへコピーし、失敗時はアラートで通知する。
 */
export async function copySettingSetWithAlert(
  settingSet: FilterSettingSet
): Promise<void> {
  try {
    await copyFilterSettingSetToClipboard(settingSet);
  } catch (e) {
    alert(
      e instanceof Error
        ? e.message
        : "Failed to copy settings to the clipboard."
    );
  }
}

/**
 * クリップボードから設定セットを読み込み、ユーザー確認の上で返す。
 * 失敗・空・キャンセル時は null を返す。
 */
export async function pasteSettingSetWithConfirm(): Promise<FilterSettingSet | null> {
  let nextSet: FilterSettingSet;
  try {
    nextSet = await pasteFilterSettingSetFromClipboard();
  } catch (e) {
    alert(
      e instanceof Error
        ? e.message
        : "Failed to read settings from the clipboard."
    );
    return null;
  }

  if (Object.keys(nextSet).length === 0) {
    alert("Clipboard settings contain no profiles.");
    return null;
  }

  const confirmed = window.confirm(
    "Replace all profiles on this list with the clipboard settings?\nNothing will change if you cancel."
  );
  return confirmed ? nextSet : null;
}
