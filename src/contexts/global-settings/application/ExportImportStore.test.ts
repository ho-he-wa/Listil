import { describe, expect, it } from "vitest";
import { MemoryStorage } from "@/shared/infrastructure/storage/MemoryStorage";
import { ExportImportStore } from "./ExportImportStore";

describe("ExportImportStore", () => {
  it("exports and imports the whole store", async () => {
    const storage = new MemoryStorage();
    await storage.set({ a: 1, b: { c: true } });
    const store = new ExportImportStore(storage);

    const exported = await store.export();
    expect(exported).toEqual({ a: 1, b: { c: true } });

    const other = new MemoryStorage();
    const otherStore = new ExportImportStore(other);
    await otherStore.import(JSON.stringify(exported));
    expect(await other.get(null)).toEqual({ a: 1, b: { c: true } });
  });
});
