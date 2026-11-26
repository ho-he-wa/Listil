export const KeyPrefix = {
  listSettings: "listSettings:",
} as const;

export function createListSettingKey(urlOrUrlPattern: string): string {
  return `${KeyPrefix.listSettings}${urlOrUrlPattern}`;
}

/**
 * listSettings:{urlPattern}#{listId} 形式のキーで、URL パターン部分だけを差し替える。
 * 部分文字列 replace による誤置換を避ける。
 */
export function rewriteListSettingKey(
  oldKey: string,
  oldUrlPattern: string,
  newUrlPattern: string
): string {
  const oldPrefix = `${KeyPrefix.listSettings}${oldUrlPattern}#`;
  if (!oldKey.startsWith(oldPrefix)) {
    throw new Error(
      `Key "${oldKey}" does not start with expected prefix "${oldPrefix}"`
    );
  }
  const listId = oldKey.slice(oldPrefix.length);
  return `${KeyPrefix.listSettings}${newUrlPattern}#${listId}`;
}
