import { describe, expect, it } from "vitest";
import type { PageSettingRepositoryPort } from "@/contexts/page-policy/application/PageSettingRepositoryPort";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";
import { createListSettingStorageKey } from "./CreateStorageKey";

function fakePageRepo(
  byUrl: Record<string, PageSetting | undefined>
): PageSettingRepositoryPort {
  return {
    find: async () => undefined,
    findKeyByUrl: async () => undefined,
    findByUrl: async (url) => byUrl[url],
    findAllByUrl: async () => ({}),
    getKeys: async () => [],
    getAll: async () => ({}),
    save: async () => undefined,
    remove: async () => undefined,
  };
}

describe("createListSettingStorageKey", () => {
  it("uses page URL pattern when present", async () => {
    const key = await createListSettingStorageKey(
      "list-0",
      fakePageRepo({
        "https://example.com/page": {
          enabled: true,
          urlPattern: "https://example.com/*",
        },
      }),
      "https://example.com/page"
    );
    expect(key).toBe("listSettings:https://example.com/*#list-0");
  });

  it("falls back to cleaned href when no page setting", async () => {
    const key = await createListSettingStorageKey(
      "list-1",
      fakePageRepo({}),
      "https://example.com/page?q=1#hash"
    );
    expect(key).toBe("listSettings:https://example.com/page#list-1");
  });
});
