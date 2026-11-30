import type { ListSettingInterface } from "../domain/FilterSetting";

export interface ListSettingRepositoryPort {
  save(key: string, setting: ListSettingInterface): Promise<void>;
  restore(key: string): Promise<ListSettingInterface | null>;
  getAll(): Promise<Record<string, ListSettingInterface>>;
  remove(key: string): Promise<void>;
  removeByUrlPattern(urlPattern: string): Promise<number>;
  changeKeys(oldUrlPattern: string, newUrlPattern: string): Promise<void>;
}
