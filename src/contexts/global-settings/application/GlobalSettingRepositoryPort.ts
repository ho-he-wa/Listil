import type { GlobalSetting } from "../domain/GlobalSetting";

export interface GlobalSettingRepositoryPort {
  load(): Promise<GlobalSetting>;
  save(setting: GlobalSetting): Promise<void>;
}
