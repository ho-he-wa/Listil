import type { StoragePort } from "./StoragePort";

/**
 * テスト用のインメモリ StoragePort。
 */
export class MemoryStorage implements StoragePort {
  private readonly data = new Map<string, unknown>();

  public async get<T extends Record<string, unknown>>(
    keys?: string | string[] | null
  ): Promise<T> {
    if (keys === null || keys === undefined) {
      return Object.fromEntries(this.data.entries()) as T;
    }
    const keyList = Array.isArray(keys) ? keys : [keys];
    const result: Record<string, unknown> = {};
    for (const key of keyList) {
      if (this.data.has(key)) {
        result[key] = this.data.get(key);
      }
    }
    return result as T;
  }

  public async set(items: Record<string, unknown>): Promise<void> {
    for (const [key, value] of Object.entries(items)) {
      this.data.set(key, value);
    }
  }

  public async remove(keys: string | string[]): Promise<void> {
    const keyList = Array.isArray(keys) ? keys : [keys];
    for (const key of keyList) {
      this.data.delete(key);
    }
  }
}
