/**
 * 有効/無効の優先順位: page → global → true
 */
export function resolveEnabled(
  pageSetting?: { enabled: boolean } | null,
  globalSetting?: { enabled: boolean } | null
): boolean {
  return pageSetting?.enabled ?? globalSetting?.enabled ?? true;
}
