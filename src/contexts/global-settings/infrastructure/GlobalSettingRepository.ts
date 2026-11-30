import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";
import type { GlobalSettingRepositoryPort } from "../application/GlobalSettingRepositoryPort";
import {
  GLOBAL_SETTING_KEY,
  type GlobalSetting,
} from "../domain/GlobalSetting";
import { ExportImportStore } from "../application/ExportImportStore";

function normalizeGlobalSetting(raw: unknown): GlobalSetting {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const record = raw as Record<string, unknown>;
  const setting: GlobalSetting = {};
  if (record.pickClickWord === true) {
    setting.pickClickWord = true;
  } else if (record.pickClickWord === false) {
    setting.pickClickWord = false;
  }
  return setting;
}

export class GlobalSettingRepository implements GlobalSettingRepositoryPort {
  private readonly exportImportStore: ExportImportStore;

  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {
    this.exportImportStore = new ExportImportStore(storage);
  }

  public async load(): Promise<GlobalSetting> {
    const result = await this.storage.get<Record<string, unknown>>([
      GLOBAL_SETTING_KEY,
    ]);
    return normalizeGlobalSetting(result[GLOBAL_SETTING_KEY]);
  }

  public async save(setting: GlobalSetting): Promise<void> {
    await this.storage.set({
      [GLOBAL_SETTING_KEY]: normalizeGlobalSetting(setting),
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
