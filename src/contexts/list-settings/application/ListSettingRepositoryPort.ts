import type { ListSettingInterface } from "../domain/FilterSetting";

export interface ListSettingRepositoryPort {
  save(key: string, setting: ListSettingInterface): Promise<void>;
  restore(key: string): Promise<ListSettingInterface | null>;
  changeKeys(oldUrlPattern: string, newUrlPattern: string): Promise<void>;
}
