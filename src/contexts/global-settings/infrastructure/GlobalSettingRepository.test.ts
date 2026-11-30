import { describe, expect, it } from "vitest";
import { MemoryStorage } from "@/shared/infrastructure/storage/MemoryStorage";
import { GlobalSettingRepository } from "./GlobalSettingRepository";

describe("GlobalSettingRepository", () => {
  it("loads empty object when missing", async () => {
    const repo = new GlobalSettingRepository(new MemoryStorage());
    expect(await repo.load()).toEqual({});
  });

  it("saves and loads pickClickWord", async () => {
    const storage = new MemoryStorage();
    const repo = new GlobalSettingRepository(storage);
    await repo.save({ pickClickWord: true });
    expect(await repo.load()).toEqual({ pickClickWord: true });

    await repo.save({ pickClickWord: false });
    expect(await repo.load()).toEqual({ pickClickWord: false });
  });

  it("ignores legacy enabled and unknown fields", async () => {
    const storage = new MemoryStorage();
    await storage.set({
      globalSetting: { enabled: false, pickClickWord: true, other: 1 },
    });
    const repo = new GlobalSettingRepository(storage);
    expect(await repo.load()).toEqual({ pickClickWord: true });
  });
});
