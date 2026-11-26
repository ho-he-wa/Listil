import { GlobalSetting } from "./GlobalSetting";
import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";

export const GLOBAL_SETTING_KEY = "globalSetting";

export class GlobalSettingManager {
  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {}

  public async load(): Promise<GlobalSetting> {
    const result = await this.storage.get<
      Record<string, GlobalSetting | undefined>
    >([GLOBAL_SETTING_KEY]);
    const setting = result[GLOBAL_SETTING_KEY];
    return setting ?? { enabled: true };
  }

  public async save(setting: GlobalSetting): Promise<void> {
    await this.storage.set({
      [GLOBAL_SETTING_KEY]: setting,
    });
  }

  /**
   * export all settings.
   */
  public async export() {
    return await this.storage.get(null);
  }

  /**
   * import settings.
   */
  public async import(text: string) {
    const json = JSON.parse(text) as Record<string, unknown>;
    await this.storage.set(json);
  }
}
