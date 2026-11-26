import type { ListSettingRepositoryPort } from "./ListSettingRepositoryPort";

/**
 * URL パターン変更に伴い、リスト設定ストレージキーを移行する。
 */
export async function migrateKeysOnPatternChange(
  repository: ListSettingRepositoryPort,
  oldUrlPattern: string,
  newUrlPattern: string
): Promise<void> {
  await repository.changeKeys(oldUrlPattern, newUrlPattern);
}
