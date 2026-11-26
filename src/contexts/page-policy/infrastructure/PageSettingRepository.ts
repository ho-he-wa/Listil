import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";
import type { PageSettingRepositoryPort } from "../application/PageSettingRepositoryPort";
import { PageSettingKeyManager } from "../domain/PageSettingKey";
import type { PageSetting } from "../domain/PageSetting";

export class PageSettingRepository implements PageSettingRepositoryPort {
  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {}

  public async find(key: string) {
    const allSettings = await this.getAll();
    return allSettings[key] ?? undefined;
  }
  public async findKeyByUrl(url: string) {
    const matchedSettings = await this.findAllByUrl(url);
    if (Object.values(matchedSettings).length === 0) {
      return undefined;
    }
    return Object.keys(matchedSettings)[0];
  }
  public async findByUrl(url: string) {
    const matchedSettings = await this.findAllByUrl(url);
    if (Object.values(matchedSettings).length === 0) {
      return undefined;
    }
    return Object.values(matchedSettings)[0];
  }
  public async findAllByUrl(url: string) {
    const allSettings = await this.getAll();
    const matchedKeys = new PageSettingKeyManager(
      Object.keys(allSettings)
    ).findKeys(url);
    const entries = Object.fromEntries(
      Object.entries(allSettings).filter(([key]) => matchedKeys.includes(key))
    );
    return entries;
  }
  public async getKeys() {
    const allSettings = await this.getAll();
    return Object.keys(allSettings);
  }
  public async getAll(): Promise<Record<string, PageSetting>> {
    const items = await this.storage.get<Record<string, PageSetting>>(null);
    const settings: Record<string, PageSetting> = {};
    for (const key in items) {
      if (!PageSettingKeyManager.isPageSettingKey(key)) {
        continue;
      }
      settings[key] = items[key];
    }
    return settings;
  }
  public async save(key: string, data: PageSetting | object): Promise<void> {
    await this.storage.set({
      [key]: data,
    });
    Logger.info("保存", key, data);
  }
  public async remove(key: string): Promise<void> {
    await this.storage.remove(key);
  }
}

/** 互換エイリアス */
export { PageSettingRepository as PageSettingManager };
