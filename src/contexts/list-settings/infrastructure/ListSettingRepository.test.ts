import { describe, expect, it } from "vitest";
import { MemoryStorage } from "@/shared/infrastructure/storage/MemoryStorage";
import { defaultSetting } from "../domain/FilterSetting";
import type { ListSettingInterface } from "../domain/FilterSetting";
import { ListSettingRepository } from "./ListSettingRepository";

function listSetting(
  listId: string,
  name = "setting1"
): ListSettingInterface {
  return {
    name,
    listId,
    filterSettingSet: {
      setting1: {
        name: "setting1",
        list: [{ ...defaultSetting, regex: /foo/i }],
      },
    },
  };
}

describe("ListSettingRepository.getAll/remove", () => {
  it("lists all listSettings keys", async () => {
    const storage = new MemoryStorage();
    const repo = new ListSettingRepository(storage);
    await repo.save(
      "listSettings:https://example.com/*#list-0",
      listSetting("list-0")
    );
    await storage.set({ "pageSetting:https://example.com/*": { enabled: true } });

    const all = await repo.getAll();
    expect(Object.keys(all)).toEqual([
      "listSettings:https://example.com/*#list-0",
    ]);
    expect(all["listSettings:https://example.com/*#list-0"].listId).toBe(
      "list-0"
    );
  });

  it("removes one key and by url pattern", async () => {
    const storage = new MemoryStorage();
    const repo = new ListSettingRepository(storage);
    await storage.set({
      "listSettings:https://example.com/*#list-0": listSetting("list-0"),
      "listSettings:https://example.com/*#list-1": listSetting("list-1"),
      "listSettings:https://other.com/*#list-0": listSetting("list-0", "other"),
    });

    await repo.remove("listSettings:https://example.com/*#list-0");
    expect(
      (await storage.get(null))["listSettings:https://example.com/*#list-0"]
    ).toBeUndefined();

    const removed = await repo.removeByUrlPattern("https://example.com/*");
    expect(removed).toBe(1);
    const all = await storage.get(null);
    expect(all["listSettings:https://example.com/*#list-1"]).toBeUndefined();
    expect(all["listSettings:https://other.com/*#list-0"]).toBeTruthy();
  });
});

describe("ListSettingRepository.changeKeys", () => {
  it("rewrites all matching keys for a URL pattern", async () => {
    const storage = new MemoryStorage();
    const repo = new ListSettingRepository(storage);
    await storage.set({
      "listSettings:https://example.com/*#list-0": listSetting("list-0"),
      "listSettings:https://example.com/*#list-1": listSetting("list-1"),
      "listSettings:https://other.com/*#list-0": listSetting("list-0", "other"),
    });

    await repo.changeKeys("https://example.com/*", "https://example.com/app/*");

    const all = await storage.get(null);
    expect(all["listSettings:https://example.com/*#list-0"]).toBeUndefined();
    expect(all["listSettings:https://example.com/*#list-1"]).toBeUndefined();
    expect(all["listSettings:https://example.com/app/*#list-0"]).toBeTruthy();
    expect(all["listSettings:https://example.com/app/*#list-1"]).toBeTruthy();
    expect(all["listSettings:https://other.com/*#list-0"]).toBeTruthy();
  });

  it("does not partially replace overlapping URL patterns", async () => {
    const storage = new MemoryStorage();
    const repo = new ListSettingRepository(storage);
    await storage.set({
      "listSettings:https://example.com/foo#list-0": listSetting("list-0"),
      "listSettings:https://example.com/foobar#list-0": listSetting(
        "list-0",
        "longer"
      ),
    });

    await repo.changeKeys("https://example.com/foo", "https://example.com/x");

    const all = await storage.get(null);
    expect(all["listSettings:https://example.com/x#list-0"]).toBeTruthy();
    expect(
      all["listSettings:https://example.com/foobar#list-0"]
    ).toBeTruthy();
    expect(all["listSettings:https://example.com/xbar#list-0"]).toBeUndefined();
  });

  it("merges on collision and continues migrating remaining keys", async () => {
    const storage = new MemoryStorage();
    const repo = new ListSettingRepository(storage);
    const oldA = listSetting("list-0", "old-a");
    const existing = listSetting("list-0", "existing");
    existing.filterSettingSet.setting2 = {
      name: "setting2",
      list: [{ ...defaultSetting, regex: /bar/i }],
    };
    await storage.set({
      "listSettings:https://a.com/*#list-0": oldA,
      "listSettings:https://b.com/*#list-0": existing,
      "listSettings:https://a.com/*#list-1": listSetting("list-1"),
    });

    await repo.changeKeys("https://a.com/*", "https://b.com/*");

    const all = await storage.get(null);
    expect(all["listSettings:https://a.com/*#list-0"]).toBeUndefined();
    expect(all["listSettings:https://a.com/*#list-1"]).toBeUndefined();
    const merged = all[
      "listSettings:https://b.com/*#list-0"
    ] as ListSettingInterface;
    expect(merged.filterSettingSet.setting1).toBeTruthy();
    expect(merged.filterSettingSet.setting2).toBeTruthy();
    expect(all["listSettings:https://b.com/*#list-1"]).toBeTruthy();
  });
});
