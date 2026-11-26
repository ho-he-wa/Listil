import type { StoragePort } from "./StoragePort";

export class ChromeLocalStorage implements StoragePort {
  public get<T extends Record<string, unknown>>(
    keys?: string | string[] | null
  ): Promise<T> {
    return new Promise((resolve) => {
      if (keys === null || keys === undefined) {
        chrome.storage.local.get(null, (items) => {
          resolve(items as T);
        });
        return;
      }
      chrome.storage.local.get(keys, (items) => {
        resolve(items as T);
      });
    });
  }

  public set(items: Record<string, unknown>): Promise<void> {
    return new Promise((resolve) => {
      chrome.storage.local.set(items, () => resolve());
    });
  }

  public remove(keys: string | string[]): Promise<void> {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, () => resolve());
    });
  }
}
