import { LikeExp } from "@/shared/domain/UrlPattern";
import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";
import type { ListSettingRepositoryPort } from "../application/ListSettingRepositoryPort";
import {
  defaultSetting,
  type FilterSettingInterface,
  type FilterSettingSet,
  type ListSettingInterface,
  type SerializedFilterSettingInterface,
} from "../domain/FilterSetting";
import {
  createListSettingKey,
  KeyPrefix,
  rewriteListSettingKey,
} from "../domain/ListSettingKey";
import { mergeListSettings } from "../domain/mergeListSettings";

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
    const serialized = this.serializeListSetting(setting);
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
        return this.deserializeListSetting(result[key]);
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
        result[key] = this.deserializeListSetting(value);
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

  /**
   * 設定のシリアライズ（ListSettingInterface → JSON）
   */
  private serializeListSetting(
    setting: ListSettingInterface
  ): ListSettingInterface<SerializedFilterSettingInterface> {
    const serializedFilterSettingSet: FilterSettingSet<SerializedFilterSettingInterface> =
      {};
    for (const key in setting.filterSettingSet) {
      serializedFilterSettingSet[key] = {
        name: setting.filterSettingSet[key].name ?? undefined,
        list: setting.filterSettingSet[key].list.map(
          this.serializeFilterSetting
        ),
      };
    }
    return {
      name: setting.name,
      listId: setting.listId,
      filterSettingSet: serializedFilterSettingSet,
    };
  }

  /**
   * 設定のデシリアライズ（JSON → ListSettingInterface）
   */
  private deserializeListSetting(
    serialized: ListSettingInterface<SerializedFilterSettingInterface>
  ): ListSettingInterface {
    const deserializedFilterSettingSet: FilterSettingSet = {};
    for (const key in serialized.filterSettingSet) {
      const filterSetting = serialized.filterSettingSet[key];
      deserializedFilterSettingSet[key] = {
        name: filterSetting.name ?? undefined,
        list: Array.isArray(filterSetting.list)
          ? filterSetting.list.map(this.deserializeFilterSetting)
          : [],
      };
    }
    return {
      ...serialized,
      filterSettingSet: deserializedFilterSettingSet,
    };
  }

  /**
   * 個別フィルタ設定のシリアライズ
   */
  private serializeFilterSetting(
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
  private deserializeFilterSetting(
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
      useRegex:
        serialized.useRegex ?? Boolean(serialized.regexSource),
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
