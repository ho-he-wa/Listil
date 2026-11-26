import type { PageSetting } from "../domain/PageSetting";

export interface PageSettingRepositoryPort {
  find(key: string): Promise<PageSetting | undefined>;
  findKeyByUrl(url: string): Promise<string | undefined>;
  findByUrl(url: string): Promise<PageSetting | undefined>;
  findAllByUrl(url: string): Promise<Record<string, PageSetting>>;
  getKeys(): Promise<string[]>;
  getAll(): Promise<Record<string, PageSetting>>;
  save(key: string, data: PageSetting | object): Promise<void>;
  remove(key: string): Promise<void>;
}
