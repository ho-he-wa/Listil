import { ChromeLocalStorage } from "@/shared/infrastructure/storage/ChromeLocalStorage";
import type { StoragePort } from "@/shared/infrastructure/storage/StoragePort";

/**
 * chrome.storage.local 全体のエクスポート / インポート。
 * グローバル設定に限らず store 全体が対象である点を明示する。
 */
export class ExportImportStore {
  public constructor(
    private readonly storage: StoragePort = new ChromeLocalStorage()
  ) {}

  public async export(): Promise<Record<string, unknown>> {
    return await this.storage.get(null);
  }

  public async import(text: string): Promise<void> {
    const json = JSON.parse(text) as Record<string, unknown>;
    await this.storage.set(json);
  }
}
