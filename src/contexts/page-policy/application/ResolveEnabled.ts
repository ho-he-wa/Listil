/**
 * 有効/無効: page → true（グローバル有効は使わない）
 */
export function resolveEnabled(
  pageSetting?: { enabled: boolean } | null
): boolean {
  return pageSetting?.enabled ?? true;
}
