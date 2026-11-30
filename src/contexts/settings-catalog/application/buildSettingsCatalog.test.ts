import { describe, expect, it } from "vitest";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type { ListSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import {
  buildSettingsCatalog,
  filterCatalogGroups,
} from "./buildSettingsCatalog";

function list(
  listId: string,
  criterion: string
): ListSettingInterface {
  return {
    listId,
    filterSettingSet: {
      setting1: {
        list: [{ ...defaultSetting, pattern: criterion, criterion }],
      },
    },
  };
}

describe("buildSettingsCatalog", () => {
  it("groups page and list settings by url pattern", () => {
    const groups = buildSettingsCatalog(
      {
        "pageSetting:https://a.com/*": {
          enabled: true,
          urlPattern: "https://a.com/*",
        },
      },
      {
        "listSettings:https://a.com/*#list-0": list("list-0", "foo"),
        "listSettings:https://orphan.com/#list-1": list("list-1", "bar"),
      }
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].urlPattern).toBe("https://a.com/*");
    expect(groups[0].pageSetting?.enabled).toBe(true);
    expect(groups[0].lists).toHaveLength(1);
    expect(groups[0].lists[0].criterionSummary).toBe("foo");

    expect(groups[1].urlPattern).toBe("https://orphan.com/");
    expect(groups[1].pageSetting).toBeNull();
    expect(groups[1].lists[0].listId).toBe("list-1");
  });

  it("includes page settings that have no lists", () => {
    const groups = buildSettingsCatalog(
      {
        "pageSetting:https://empty.com/": {
          enabled: false,
          urlPattern: "https://empty.com/",
        },
      },
      {}
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].lists).toEqual([]);
    expect(groups[0].pageSetting?.enabled).toBe(false);
  });
});

describe("filterCatalogGroups", () => {
  it("filters by pattern, listId, or criterion", () => {
    const groups = buildSettingsCatalog(
      {
        "pageSetting:https://a.com/": {
          enabled: true,
          urlPattern: "https://a.com/",
        },
        "pageSetting:https://b.com/": {
          enabled: true,
          urlPattern: "https://b.com/",
        },
      },
      {
        "listSettings:https://a.com/#x": list("x", "needle"),
        "listSettings:https://b.com/#y": list("y", "other"),
      }
    );

    expect(filterCatalogGroups(groups, "b.com")).toHaveLength(1);
    expect(filterCatalogGroups(groups, "needle")[0].urlPattern).toBe(
      "https://a.com/"
    );
    expect(filterCatalogGroups(groups, "y")[0].lists[0].listId).toBe("y");
  });
});
