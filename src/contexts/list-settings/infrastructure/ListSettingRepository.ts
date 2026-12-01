import { LikeExp } from "@/shared/domain/UrlPattern";
import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";
import type { ListSettingRepositoryPort } from "../application/ListSettingRepositoryPort";
import {
  type ListSettingInterface,
  type SerializedFilterSettingInterface,
} from "../domain/FilterSetting";
import {
  createListSettingKey,
  KeyPrefix,
  rewriteListSettingKey,
} from "../domain/ListSettingKey";
import { mergeListSettings } from "../domain/mergeListSettings";
import {
  deserializeListSetting,
  serializeListSetting,
} from "../domain/serializeFilterSetting";

export class ListSettingRepository implements ListSettingRepositoryPort {
  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {}

  /**
   * 保存
   */
  public async save(
    key: string,
    setting: ListSettingInterface
  ): Promise<void> {
    const serialized = serializeListSetting(setting);
    await this.storage.set({ [key]: serialized });
    Logger.info(`[listil] Saved list setting for ${key}`);
  }

  /**
   * 復元
   */
  public async restore(key: string): Promise<ListSettingInterface | null> {
    const result = await this.storage.get<
      Record<string, ListSettingInterface<SerializedFilterSettingInterface>>
    >([key]);
    if (result[key]) {
      try {
        return deserializeListSetting(result[key]);
      } catch (e) {
        Logger.warn("[Listil] 保存データのデシリアライズ失敗", e);
        return null;
      }
    }
    return null;
  }

  /**
   * 全リスト設定を列挙する（デシリアライズ済み）
   */
  public async getAll(): Promise<Record<string, ListSettingInterface>> {
    const record = await this.storage.get<
      Record<string, ListSettingInterface<SerializedFilterSettingInterface>>
    >(null);
    const result: Record<string, ListSettingInterface> = {};
    for (const [key, value] of Object.entries(record)) {
      if (!key.startsWith(KeyPrefix.listSettings) || value == null) {
        continue;
      }
      try {
        result[key] = deserializeListSetting(value);
      } catch (e) {
        Logger.warn("[Listil] 保存データのデシリアライズ失敗", key, e);
      }
    }
    return result;
  }

  public async remove(key: string): Promise<void> {
    if (!key.startsWith(KeyPrefix.listSettings)) {
      throw new Error(`Not a listSettings key: ${key}`);
    }
    await this.storage.remove(key);
  }

  /**
   * 同一 URL パターン配下の listSettings をすべて削除する。
   * @returns 削除したキー数
   */
  public async removeByUrlPattern(urlPattern: string): Promise<number> {
    const prefix = `${KeyPrefix.listSettings}${urlPattern}#`;
    const entries = await this.getEntriesByPredicate((key) =>
      key.startsWith(prefix)
    );
    for (const [key] of entries) {
      await this.storage.remove(key);
    }
    return entries.length;
  }

  public async changeKeys(oldUrlPattern: string, newUrlPattern: string) {
    const oldKeyRegex = LikeExp.of(
      `${KeyPrefix.listSettings}${oldUrlPattern}#*`
    ).toRegExp();
    const entries = await this.getEntriesByPredicate((key) => {
      return key.match(oldKeyRegex) !== null;
    });
    if (entries.length === 0) {
      Logger.warn(`No keys matched for pattern: "${oldUrlPattern}"`);
      return;
    }
    for (const [oldKey] of entries) {
      const newKey = rewriteListSettingKey(
        oldKey,
        oldUrlPattern,
        newUrlPattern
      );
      // キー重複時はデータを統合する（残りのキー移行は継続する）
      if (await this.exists(newKey)) {
        const oldRecord = await this.get(oldKey);
        const newRecord = await this.get(newKey);
        const merged = mergeListSettings(oldRecord[oldKey], newRecord[newKey]);
        await this.storage.remove(oldKey);
        await this.storage.set({ [newKey]: merged });
        continue;
      }
      await this.replaceKey(oldKey, newKey);
    }
  }

  public static createKey(urlOrUrlPattern: string) {
    return createListSettingKey(urlOrUrlPattern);
  }

  private async getEntriesByPredicate(
    predicate: (key: string, value?: unknown) => boolean
  ) {
    const record = await this.storage.get<
      Record<string, ListSettingInterface>
    >(null);
    return Object.entries(record)
      .filter(([key, _]) => key.startsWith(KeyPrefix.listSettings))
      .filter(([key, value]) => predicate(key, value));
  }

  private async replaceKey(oldKey: string, newKey: string): Promise<void> {
    const record = await this.get(oldKey);
    if (!(oldKey in record)) {
      Logger.warn("The key is not found in a storage.", oldKey, record);
      throw new Error(`The key"${oldKey}" is not found.`);
    }
    const value = record[oldKey];
    await this.storage.remove(oldKey);
    await this.storage.set({ [newKey]: value });
  }

  private async exists(key: string): Promise<boolean> {
    const record = await this.get(key);
    return key in record;
  }

  private async get(key: string) {
    if (!key.startsWith(KeyPrefix.listSettings)) {
      return {};
    }
    return await this.storage.get<Record<string, ListSettingInterface>>(key);
  }
}
