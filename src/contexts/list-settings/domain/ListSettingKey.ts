export const KeyPrefix = {
  listSettings: "listSettings:",
} as const;

export function createListSettingKey(urlOrUrlPattern: string): string {
  return `${KeyPrefix.listSettings}${urlOrUrlPattern}`;
}

export type ParsedListSettingKey = {
  urlPattern: string;
  listId: string;
};

/**
 * `listSettings:{urlPattern}#{listId}` を分解する。
 * listId 側に `#` が無い前提で、末尾の `#` で分割する。
 */
export function parseListSettingKey(
  key: string
): ParsedListSettingKey | null {
  if (!key.startsWith(KeyPrefix.listSettings)) {
    return null;
  }
  const rest = key.slice(KeyPrefix.listSettings.length);
  const hashIdx = rest.lastIndexOf("#");
  if (hashIdx <= 0 || hashIdx === rest.length - 1) {
    return null;
  }
  return {
    urlPattern: rest.slice(0, hashIdx),
    listId: rest.slice(hashIdx + 1),
  };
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
