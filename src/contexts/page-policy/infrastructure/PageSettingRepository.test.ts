import { describe, expect, it } from "vitest";
import { MemoryStorage } from "@/shared/infrastructure/storage/MemoryStorage";
import { PageSettingKeyManager } from "../domain/PageSettingKey";
import { PageSettingRepository } from "./PageSettingRepository";

describe("PageSettingRepository", () => {
  it("saves and finds by URL pattern", async () => {
    const storage = new MemoryStorage();
    const repo = new PageSettingRepository(storage);
    const key = PageSettingKeyManager.createKey("https://example.com/*");
    await repo.save(key, {
      enabled: true,
      urlPattern: "https://example.com/*",
    });

    const found = await repo.findByUrl("https://example.com/page");
    expect(found?.urlPattern).toBe("https://example.com/*");
    expect(found?.enabled).toBe(true);
  });

  it("ignores non pageSetting keys", async () => {
    const storage = new MemoryStorage();
    await storage.set({ globalSetting: { enabled: false } });
    const repo = new PageSettingRepository(storage);
    expect(await repo.getAll()).toEqual({});
  });
});
