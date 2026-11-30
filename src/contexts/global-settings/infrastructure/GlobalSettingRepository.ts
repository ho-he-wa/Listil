import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";
import type { GlobalSettingRepositoryPort } from "../application/GlobalSettingRepositoryPort";
import {
  GLOBAL_SETTING_KEY,
  type GlobalSetting,
} from "../domain/GlobalSetting";
import { ExportImportStore } from "../application/ExportImportStore";

export class GlobalSettingRepository implements GlobalSettingRepositoryPort {
  private readonly exportImportStore: ExportImportStore;

  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {
    this.exportImportStore = new ExportImportStore(storage);
  }

  public async load(): Promise<GlobalSetting> {
    const result = await this.storage.get<
      Record<string, GlobalSetting | undefined>
    >([GLOBAL_SETTING_KEY]);
    // 旧 { enabled } 等は型に含めず、将来用の空オブジェクトとして扱う
    return (result[GLOBAL_SETTING_KEY] as GlobalSetting | undefined) ?? {};
  }

  public async save(setting: GlobalSetting): Promise<void> {
    await this.storage.set({
      [GLOBAL_SETTING_KEY]: setting,
    });
  }

  /** store 全体の export（互換のため Repository からも委譲） */
  public async export() {
    return await this.exportImportStore.export();
  }

  /** store 全体の import（互換のため Repository からも委譲） */
  public async import(text: string) {
    await this.exportImportStore.import(text);
  }
}

/** 互換エイリアス */
export { GlobalSettingRepository as GlobalSettingManager };
export { GLOBAL_SETTING_KEY };
