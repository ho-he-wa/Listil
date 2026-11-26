import { Logger } from "@/shared/infrastructure/logging/Logger";
import { findContentContainers } from "@/contexts/list-detection/application/FindLists";
import { ListFinder } from "@/contexts/list-detection/application/ListFinder";
import {
  defaultSetting,
  type FilterSettingInterface,
  type ListSettingInterface,
} from "../domain/FilterSetting";
import { ListSettingRepository } from "../infrastructure/ListSettingRepository";
import { createListSettingStorageKey } from "./CreateStorageKey";

const DEFAULT_LIST_SETTING_NAME = "default";

/**
 * ページ上のリスト設定キャッシュ（content セッション用）
 */
export class ListSettingsSession {
  private readonly listSettings = new Map<
    string,
    ListSettingInterface<FilterSettingInterface>
  >();

  public get(
    key: string
  ): ListSettingInterface<FilterSettingInterface> | undefined {
    return this.listSettings.get(key);
  }

  public async load(
    skipReload: boolean = false,
    timerName = `[DEBUG][TIMER]${Math.random().toString(36)} loadListSettings`
  ): Promise<void> {
    Logger.time(timerName);
    const contentContainers = findContentContainers();
    const finder = new ListFinder(contentContainers);
    const lists = finder.findLists();
    Logger.timeEnd(timerName);

    for (const list of lists) {
      const key = await createListSettingStorageKey(list.id);
      if (this.listSettings.get(key) == null || !skipReload) {
        const defaultListSetting: ListSettingInterface = {
          name: DEFAULT_LIST_SETTING_NAME,
          listId: list.id,
          filterSettingSet: {
            setting1: {
              name: "setting1",
              list: [defaultSetting],
            },
          },
        };
        const wkListSetting = await new ListSettingRepository().restore(key);
        this.listSettings.set(key, {
          ...defaultListSetting,
          ...(wkListSetting ?? {}),
        });
      }
    }
  }
}
