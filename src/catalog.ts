import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";
import { PageSettingManager } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import {
  buildSettingsCatalog,
  filterCatalogGroups,
  type CatalogPageGroup,
} from "@/contexts/settings-catalog/application/buildSettingsCatalog";
import { resolveOpenUrl } from "@/contexts/settings-catalog/application/resolveOpenUrl";
import { notifyPageSettingChanged } from "@/ui/options/notifyPageSettingChanged";

const pageSettingManager = new PageSettingManager();
const listSettingRepository = new ListSettingRepository();

let allGroups: CatalogPageGroup[] = [];

function statusEl() {
  return document.getElementById("status") as HTMLDivElement;
}

function catalogEl() {
  return document.getElementById("catalog") as HTMLDivElement;
}

function searchEl() {
  return document.getElementById("search") as HTMLInputElement;
}

function setStatus(message: string, isError = false) {
  const el = statusEl();
  el.textContent = message;
  el.classList.toggle("error", isError);
}

async function loadCatalog() {
  const [pageSettings, listSettings] = await Promise.all([
    pageSettingManager.getAll(),
    listSettingRepository.getAll(),
  ]);
  allGroups = buildSettingsCatalog(pageSettings, listSettings);
  render();
}

function render() {
  const query = searchEl().value;
  const groups = filterCatalogGroups(allGroups, query);
  const root = catalogEl();
  root.replaceChildren();

  if (groups.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = query.trim()
      ? "検索に一致する設定がありません。"
      : "保存済みの設定はまだありません。";
    root.appendChild(empty);
    return;
  }

  for (const group of groups) {
    root.appendChild(renderGroup(group));
  }
}

function renderGroup(group: CatalogPageGroup): HTMLElement {
  const section = document.createElement("section");
  section.className = "group";

  const header = document.createElement("div");
  header.className = "group-header";

  const title = document.createElement("div");
  title.className = "group-title";
  title.textContent = group.urlPattern;

  const meta = document.createElement("div");
  meta.className = "meta";
  if (!group.pageSetting) {
    const orphan = document.createElement("span");
    orphan.className = "orphan";
    orphan.textContent = "ページ設定なし";
    meta.append(orphan, document.createTextNode(` · リスト ${group.lists.length}`));
  } else {
    meta.textContent = `リスト ${group.lists.length}`;
  }

  const actions = document.createElement("div");
  actions.className = "group-actions";

  if (group.pageSetting && group.pageSettingKey) {
    const label = document.createElement("label");
    label.className = "switch-label";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = group.pageSetting.enabled;
    toggle.addEventListener("change", () => {
      void onToggleEnabled(group, toggle.checked);
    });
    label.append(toggle, document.createTextNode("このパターンで有効"));
    actions.appendChild(label);
  }

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.textContent = "開く";
  openBtn.addEventListener("click", () => {
    void onOpen(group.urlPattern);
  });
  actions.appendChild(openBtn);

  const deletePageBtn = document.createElement("button");
  deletePageBtn.type = "button";
  deletePageBtn.textContent = group.pageSettingKey
    ? "ページ設定を削除"
    : "リストをまとめて削除";
  deletePageBtn.disabled =
    !group.pageSettingKey && group.lists.length === 0;
  deletePageBtn.addEventListener("click", () => {
    void onDeletePageGroup(group);
  });
  actions.appendChild(deletePageBtn);

  header.append(title, meta, actions);
  section.appendChild(header);

  if (group.lists.length > 0) {
    const details = document.createElement("details");
    details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = `リスト設定（${group.lists.length}）`;
    details.appendChild(summary);

    for (const list of group.lists) {
      const row = document.createElement("div");
      row.className = "list-row";

      const main = document.createElement("div");
      main.className = "list-main";
      const idLine = document.createElement("div");
      idLine.className = "list-id";
      idLine.textContent = list.name
        ? `${list.listId}（${list.name}）`
        : list.listId;
      const summaryLine = document.createElement("div");
      summaryLine.className = "meta";
      summaryLine.textContent = `セット ${list.filterSetCount} · ${list.criterionSummary}`;
      main.append(idLine, summaryLine);

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "削除";
      del.addEventListener("click", () => {
        void onDeleteList(list.storageKey);
      });

      row.append(main, del);
      details.appendChild(row);
    }
    section.appendChild(details);
  }

  return section;
}

async function onToggleEnabled(group: CatalogPageGroup, enabled: boolean) {
  if (!group.pageSettingKey || !group.pageSetting) {
    return;
  }
  const next: PageSetting = {
    ...group.pageSetting,
    enabled,
  };
  await pageSettingManager.save(group.pageSettingKey, next);
  await notifyPageSettingChanged(next);
  setStatus(
    enabled
      ? `有効にしました: ${group.urlPattern}`
      : `無効にしました: ${group.urlPattern}`
  );
  await loadCatalog();
}

async function onOpen(urlPattern: string) {
  const url = resolveOpenUrl(urlPattern);
  if (!url) {
    setStatus(
      "ワイルドカード付きなど、このパターンはそのまま開けません。",
      true
    );
    return;
  }
  await chrome.tabs.create({ url });
  setStatus(`タブを開きました: ${url}`);
}

async function onDeleteList(storageKey: string) {
  if (!confirm(`このリスト設定を削除しますか？\n${storageKey}`)) {
    return;
  }
  await listSettingRepository.remove(storageKey);
  setStatus(`削除しました: ${storageKey}`);
  await loadCatalog();
}

async function onDeletePageGroup(group: CatalogPageGroup) {
  if (group.pageSettingKey) {
    if (group.lists.length > 0) {
      const removeWithLists = confirm(
        `「${group.urlPattern}」を削除します。\n関連リスト設定 ${group.lists.length} 件も削除しますか？\n\nOK = ページ＋リストを削除\nキャンセル = 次の確認へ`
      );
      if (removeWithLists) {
        if (
          !confirm(
            `ページ設定とリスト ${group.lists.length} 件を削除します。よろしいですか？`
          )
        ) {
          return;
        }
        await pageSettingManager.remove(group.pageSettingKey);
        await listSettingRepository.removeByUrlPattern(group.urlPattern);
        setStatus(`ページとリスト設定を削除しました: ${group.urlPattern}`);
        await loadCatalog();
        return;
      }
      const pageOnly = confirm(
        "ページ設定だけ削除してリスト設定は残しますか？\nキャンセルで中止。"
      );
      if (!pageOnly) {
        return;
      }
      await pageSettingManager.remove(group.pageSettingKey);
      setStatus(`ページ設定を削除しました: ${group.urlPattern}`);
      await loadCatalog();
      return;
    }

    if (!confirm(`ページ設定「${group.urlPattern}」を削除しますか？`)) {
      return;
    }
    await pageSettingManager.remove(group.pageSettingKey);
    setStatus(`ページ設定を削除しました: ${group.urlPattern}`);
    await loadCatalog();
    return;
  }

  if (group.lists.length === 0) {
    return;
  }
  if (
    !confirm(
      `ページ設定なしのリスト設定 ${group.lists.length} 件を削除しますか？\n${group.urlPattern}`
    )
  ) {
    return;
  }
  await listSettingRepository.removeByUrlPattern(group.urlPattern);
  setStatus(`リスト設定を削除しました: ${group.urlPattern}`);
  await loadCatalog();
}

document.addEventListener("DOMContentLoaded", () => {
  searchEl().addEventListener("input", () => render());
  document.getElementById("reload")!.addEventListener("click", () => {
    void loadCatalog().then(() => setStatus("再読み込みしました。"));
  });
  void loadCatalog();
});
