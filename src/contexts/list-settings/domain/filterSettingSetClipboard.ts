import type {
  FilterSettingSet,
  SerializedFilterSettingInterface,
} from "./FilterSetting";
import {
  deserializeFilterSettingSet,
  serializeFilterSettingSet,
} from "./serializeFilterSetting";

export const FILTER_SETTING_SET_CLIPBOARD_FORMAT =
  "listil.filterSettingSet" as const;
export const FILTER_SETTING_SET_CLIPBOARD_VERSION = 1 as const;

export type FilterSettingSetClipboardPayload = {
  format: typeof FILTER_SETTING_SET_CLIPBOARD_FORMAT;
  version: typeof FILTER_SETTING_SET_CLIPBOARD_VERSION;
  filterSettingSet: FilterSettingSet<SerializedFilterSettingInterface>;
};

export function encodeFilterSettingSetClipboard(
  filterSettingSet: FilterSettingSet
): string {
  const payload: FilterSettingSetClipboardPayload = {
    format: FILTER_SETTING_SET_CLIPBOARD_FORMAT,
    version: FILTER_SETTING_SET_CLIPBOARD_VERSION,
    filterSettingSet: serializeFilterSettingSet(filterSettingSet),
  };
  return JSON.stringify(payload);
}

export function decodeFilterSettingSetClipboard(
  text: string
): FilterSettingSet {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Clipboard is not valid JSON.");
  }
  if (!isFilterSettingSetClipboardPayload(parsed)) {
    throw new Error("Clipboard is not Listil filter settings.");
  }
  return deserializeFilterSettingSet(parsed.filterSettingSet);
}

function isFilterSettingSetClipboardPayload(
  value: unknown
): value is FilterSettingSetClipboardPayload {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    record.format === FILTER_SETTING_SET_CLIPBOARD_FORMAT &&
    record.version === FILTER_SETTING_SET_CLIPBOARD_VERSION &&
    record.filterSettingSet != null &&
    typeof record.filterSettingSet === "object"
  );
}

export async function copyFilterSettingSetToClipboard(
  filterSettingSet: FilterSettingSet,
  writeText: (text: string) => Promise<void> = (text) =>
    navigator.clipboard.writeText(text)
): Promise<void> {
  await writeText(encodeFilterSettingSetClipboard(filterSettingSet));
}

export async function pasteFilterSettingSetFromClipboard(
  readText: () => Promise<string> = () => navigator.clipboard.readText()
): Promise<FilterSettingSet> {
  const text = await readText();
  return decodeFilterSettingSetClipboard(text);
}
