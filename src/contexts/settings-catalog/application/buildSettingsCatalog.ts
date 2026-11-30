import type { ListSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { parseListSettingKey } from "@/contexts/list-settings/domain/ListSettingKey";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";
import { PageSettingKeyManager } from "@/contexts/page-policy/domain/PageSettingKey";

export type CatalogListEntry = {
  storageKey: string;
  listId: string;
  name?: string;
  filterSetCount: number;
  criterionSummary: string;
};

export type CatalogPageGroup = {
  urlPattern: string;
  pageSettingKey: string | null;
  pageSetting: PageSetting | null;
  lists: CatalogListEntry[];
};

function summarizeCriteria(setting: ListSettingInterface): string {
  const parts: string[] = [];
  for (const set of Object.values(setting.filterSettingSet)) {
    for (const filter of set.list) {
      const text = (filter.pattern || filter.criterion || "").trim();
      if (text) {
        parts.push(text);
      }
    }
  }
  if (parts.length === 0) {
    return "(条件なし)";
  }
  const head = parts.slice(0, 2).join(" / ");
  return parts.length > 2 ? `${head} …` : head;
}

function toListEntry(
  storageKey: string,
  setting: ListSettingInterface,
  listId: string
): CatalogListEntry {
  return {
    storageKey,
    listId,
    name: setting.name,
    filterSetCount: Object.keys(setting.filterSettingSet).length,
    criterionSummary: summarizeCriteria(setting),
  };
}

/**
 * pageSetting と listSettings を URL パターン単位にまとめる。
 * 対応 pageSetting が無い listSettings もグループ化する。
 */
export function buildSettingsCatalog(
  pageSettings: Record<string, PageSetting>,
  listSettings: Record<string, ListSettingInterface>
): CatalogPageGroup[] {
  const groups = new Map<string, CatalogPageGroup>();

  const ensureGroup = (urlPattern: string): CatalogPageGroup => {
    let group = groups.get(urlPattern);
    if (!group) {
      const pageSettingKey = PageSettingKeyManager.createKey(urlPattern);
      const pageSetting = pageSettings[pageSettingKey] ?? null;
      group = {
        urlPattern,
        pageSettingKey: pageSetting ? pageSettingKey : null,
        pageSetting,
        lists: [],
      };
      // pageSetting の urlPattern がキーとずれる場合も拾う
      if (!pageSetting) {
        const byPattern = Object.entries(pageSettings).find(
          ([, s]) => s.urlPattern === urlPattern
        );
        if (byPattern) {
          group.pageSettingKey = byPattern[0];
          group.pageSetting = byPattern[1];
        }
      }
      groups.set(urlPattern, group);
    }
    return group;
  };

  for (const [key, setting] of Object.entries(pageSettings)) {
    const urlPattern = setting.urlPattern || key.replace(/^pageSetting:/, "");
    const group = ensureGroup(urlPattern);
    group.pageSettingKey = key;
    group.pageSetting = setting;
  }

  for (const [storageKey, setting] of Object.entries(listSettings)) {
    const parsed = parseListSettingKey(storageKey);
    if (!parsed) {
      continue;
    }
    const group = ensureGroup(parsed.urlPattern);
    group.lists.push(toListEntry(storageKey, setting, parsed.listId));
  }

  for (const group of groups.values()) {
    group.lists.sort((a, b) => a.listId.localeCompare(b.listId));
  }

  return [...groups.values()].sort((a, b) =>
    a.urlPattern.localeCompare(b.urlPattern)
  );
}

export function filterCatalogGroups(
  groups: CatalogPageGroup[],
  query: string
): CatalogPageGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return groups;
  }
  return groups
    .map((group) => {
      const pageHit = group.urlPattern.toLowerCase().includes(q);
      const lists = group.lists.filter(
        (list) =>
          pageHit ||
          list.listId.toLowerCase().includes(q) ||
          (list.name?.toLowerCase().includes(q) ?? false) ||
          list.criterionSummary.toLowerCase().includes(q)
      );
      if (pageHit) {
        return group;
      }
      if (lists.length === 0) {
        return null;
      }
      return { ...group, lists };
    })
    .filter((g): g is CatalogPageGroup => g != null);
}
