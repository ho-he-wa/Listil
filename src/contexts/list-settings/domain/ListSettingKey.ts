export const KeyPrefix = {
  listSettings: "listSettings:",
} as const;

export function createListSettingKey(urlOrUrlPattern: string): string {
  return `${KeyPrefix.listSettings}${urlOrUrlPattern}`;
}
