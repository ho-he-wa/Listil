import { controlsRoot } from "@/ui/content/views/controlsRoot";
import { ControlFactory } from "@/ui/content/ControlFactory";
import { findAncestorWithId } from "@/Dom/findAncestorWithId";
import { isComputedInvisible } from "@/Dom/isComputedInvisible";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { findContentContainers } from "@/contexts/list-detection/application/FindLists";
import { ListFinder } from "@/contexts/list-detection/application/ListFinder";
import {
  addPseudoType,
  PseudoType,
} from "@/contexts/list-detection/domain/PseudoType";
import { resolveEnabled } from "@/contexts/page-policy/application/ResolveEnabled";
import { GlobalSettingManager } from "@/contexts/global-settings/infrastructure/GlobalSettingRepository";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import {
  FilterSettingInterface,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import { AsyncQueue } from "@/Misc/AsyncQueue";
import { cleanUrl } from "@/shared/domain/CleanUrl";
import { PageSettingManager } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";

console.log("[DEBUG] Content script loaded (mark.js version)");

/**
 * スタイル追加（mark.js用、表示制御用）
 */
function injectStyles(): void {
  const style = document.createElement("style");
  // NOTE : 基本的にcssファイルにスタイルを設定
  style.textContent = `
  `;
  document.head.appendChild(style);
}

/**
 * idを付加する。既にidがある場合はスキップ。
 */
function assignIdToListElements(root: Element = document.body) {
  const targets = root.querySelectorAll<HTMLElement>(
    `ul, ol, table, [data-pseudotype="${PseudoType.list}"]`
  );
  const groupCounters = new Map<string, number>();
  targets.forEach((el) => {
    if (el.id) {
      return;
    }
    // 最も近い id を持つ祖先要素を探す
    const ancestor = findAncestorWithId(el);
    const ancestorId = ancestor ? ancestor.id : undefined;
    el.setAttribute("data-listil-group", ancestorId ?? "");
    // group 用に連番管理
    const groupPrefix = `listil-${ancestorId ?? ""}`;
    const count = groupCounters.get(groupPrefix) ?? 0;
    const newId = `${groupPrefix}-list-${count}`;
    groupCounters.set(groupPrefix, count + 1);
    // idを設定
    el.id = newId;
  });
}

const listSettings = new Map<
  string,
  ListSettingInterface<FilterSettingInterface>
>();

/**
 * リスト設定のロード
 * @param skipReload 設定リロードをスキップするか否か (true:スキップする、false:スキップしない(強制))
 */
async function loadListSettings(
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(36)} loadListSettings`
) {
  console.time(timerName);
  const contentContainers = findContentContainers();
  const finder = new ListFinder(contentContainers);
  const lists = finder.findLists();
  console.timeEnd(timerName);

  for (const list of lists) {
    // 保存済のリスト設定をロードする。なければデフォルト設定を用いる。既にロードしている場合は基本的に設定リロードはスキップする(オプション次第)
    const key = await createListSettingStorageKey(list.id);
    if (listSettings.get(key) == null || !skipReload) {
      // ストレージから復元。0件であればデフォルト設定を使う。
      const defaultListSetting = {
        name: "xxxxx",
        listId: list.id,
        filterSettingSet: {
          setting1: {
            name: "setting1",
            list: [defaultSetting],
          },
        },
      };
      const wkListSetting = await new ListSettingRepository().restore(key);
      listSettings.set(key, {
        ...defaultListSetting,
        ...(wkListSetting ?? {}),
      });
    }
  }
}

/**
 * トグルボタンとUI追加
 */
async function addListilControlsToLists(
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(
    36
  )} addListilControlsToLists`
) {
  console.time(timerName);
  injectStyles();
  console.timeLog(timerName);
  const contentContainers = findContentContainers();
  contentContainers.forEach((container) => {
    addPseudoType(container);
  });
  contentContainers.forEach((container) => {
    assignIdToListElements(container);
  });
  console.timeLog(timerName);
  const finder = new ListFinder(contentContainers);
  const lists = finder.findLists();
  console.timeLog(timerName);

  await loadListSettings(skipReload);

  lists.forEach(async (list: HTMLElement, index: number) => {
    // listil-root作成済であればスキップする。ただし設定リロードありの場合はスキップなし。スキップはMutationObserverによる再描画を想定したものである。
    const existingListSettingId = list.dataset.listSettingId;
    if (skipReload && existingListSettingId) {
      const prev = list.previousElementSibling;
      if (prev && prev.classList.contains("listil-root")) {
        console.log(
          `Skipped creation of listil-root: a listil-root element has already been created for ${existingListSettingId}.`
        );
        return;
      }
    }

    const listSettingId = `list-${index}`;
    list.dataset.listSettingId = listSettingId;

    // listSettingsに設定がなければデータを追加。リロードはオプション次第
    const key = await createListSettingStorageKey(list.id);
    const listSetting = listSettings.get(key);
    if (listSetting == null) {
      throw new Error("the listSetting is undefined.");
    }
    const restoredSettingList = listSetting?.filterSettingSet["setting1"];
    restoredSettingList.list = (
      restoredSettingList.list.length > 0
        ? restoredSettingList.list
        : [defaultSetting]
    ).map((setting) => {
      // データ仕様変更を考慮してデフォルト設定とマージ
      return { ...defaultSetting, ...setting };
    });
    console.log(`[DEBUG]`, `Loaded setting`, restoredSettingList);

    const rootDiv = controlsRoot();

    const controls = await new ControlFactory().createFilterControls(
      list,
      listSetting
    );
    controls.style.display = "none";
    rootDiv.appendChild(controls);

    let listVisible = true;
    const toggleListBtn = rootDiv.querySelector(
      '[name="listil-showhide-toggle"]'
    )!;
    toggleListBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      listVisible = !listVisible;
      list.style.display = listVisible ? "" : "none";
      toggleListBtn.textContent = listVisible ? "Hide List" : "Show List";
    });

    let controlsVisible = false;
    const toggleControlsBtn = rootDiv.querySelector(
      '[name="listil-onoff-toggle"]'
    )!;
    toggleControlsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      controlsVisible = !controlsVisible;
      controls.style.display = controlsVisible ? "" : "none";
      toggleControlsBtn.textContent = controlsVisible
        ? "Hide Controls"
        : "Show Controls";
    });

    const parentOfList = list.parentNode!;
    parentOfList.insertBefore(rootDiv, list);

    // リストのフィルターを適用
    new ListFilter(list, restoredSettingList).apply();
  });
  console.timeEnd(timerName);
}

/**
 * トグルボタンとUIを削除。フィルタによるスタイルもクリア
 */
function cleanListilControls() {
  const contentContainers = findContentContainers();
  const finder = new ListFinder(contentContainers);
  const lists = finder.findLists();

  lists.forEach(async (list: HTMLElement, index: number) => {
    // リストのスタイルをクリア。クリアのみなのでダミー設定でフィルターを適用
    const dummySettingList = {
      name: "setting1",
      list: [defaultSetting],
    };
    new ListFilter(list, dummySettingList).clear();
  });

  const elements = document.querySelectorAll('[class~="listil-root"]');
  elements.forEach((el) => el.remove());
}

const globalSettingManager = new GlobalSettingManager();
const pageSettingManager = new PageSettingManager();

/**
 * 初期化。設定を読み込み、コントロールを追加する。
 */
async function initialize(
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(36)} initialize`
) {
  console.time(timerName);
  const globalSetting = await globalSettingManager.load();
  const pageSetting = await pageSettingManager.findByUrl(
    cleanUrl(location.href)
  );
  console.log("DEBUG", "loaded globalSetting: ", globalSetting);
  console.log("DEBUG", "loaded pageSetting: ", pageSetting);
  if (resolveEnabled(pageSetting, globalSetting)) {
    await addListilControlsToLists(skipReload);
  }
  console.timeEnd(timerName);
}

// --- 実行 ---
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => initialize());
} else {
  initialize();
}

chrome.runtime.onMessage.addListener(
  (message: { type: string; data: PageSetting }, sender, sendResponse) => {
    // NOTE: 非同期で応答する場合、リスナー内で return true; が必要
    switch (message.type) {
      case "enabled_changed":
        if (message.data.enabled) {
          (async () => {
            await initialize();
            sendResponse({ success: true, data: {} });
          })();
          // 非同期応答のために通信チャネルを維持
          return true;
        } else {
          cleanListilControls();
          sendResponse({ success: true, data: {} });
        }
        break;
      case "url_pattern_changed":
        (async () => {
          cleanListilControls();
          // 初期化・コントロールを追加
          await initialize();
          sendResponse({ success: true, data: {} });
        })();
        return true;
    }
  }
);

const monitorByMutationObserver = false;
// MutationObserverで再描画を監視 (Reactサイト用)
// NOTE : 試験的機能。今のところ実用的ではない。再描画に合わせてコントロールを再追加することはできているがまだ実用可能とはいえない。
// BUG : フィルタ適用でコントロールが増殖したり、リスト全体が表示されなくなることがある
// NOTE : manifest.jsonで `"run_at": "document_idle"` (Reactの初期レンダリングが完了した後にスクリプトを実行) を設定すること。
if (monitorByMutationObserver) {
  const isListilElement = (node: HTMLElement) => {
    if (node.matches('[class*="listil-"]')) {
      return true;
    }
    return false;
  };
  const insideOfListilListItem = (node: HTMLElement) => {
    const closestListItem = node.closest("[data-ignore]");
    if (closestListItem) {
      return closestListItem;
    }
    return undefined;
  };
  const insideOfListilList = (node: HTMLElement) => {
    const closestList = node.closest("data-list-setting-id");
    if (closestList) {
      return closestList;
    }
    return undefined;
  };
  window.addEventListener("load", () => {
    let cnt = 0;
    document.body.dataset.listilCnt = `${cnt}`;
    const queue = new AsyncQueue();
    const mutationCallback = async (mutationsList: MutationRecord[]) =>
      queue.run(async () => {
        let shouldRefresh = false;
        for (const mutation of mutationsList) {
          console.log("DEBUG", "mutation", mutation.target.nodeName, mutation);
          const preFiltered = Array.from(mutation.addedNodes)
            .filter((node) => node instanceof HTMLElement)
            .filter((node) => node.nodeType === Node.ELEMENT_NODE)
            .filter((node) => node.firstChild);
          for (const node of preFiltered) {
            console.log("DEBUG", "mutation node", node.nodeName, node);
            if (!(node.firstChild instanceof HTMLElement)) {
              continue;
            }
            if (isComputedInvisible(node)) {
              // 非表示部分の変化は影響がないので無視
              console.log("DEBUG", "This element is invisible.");
              continue;
            }
            if (isListilElement(node)) {
              // Listil要素であれば無視
              console.log("DEBUG", "This element is inside a Listil element.");
              continue;
            }
            if (insideOfListilListItem(node)) {
              // コントロール設定済のListilリストの要素配下であれば無視
              console.log(
                "DEBUG",
                "This element is inside a list item element with Listil controls."
              );
              continue;
            }
            const closestList = insideOfListilList(node);
            if (closestList) {
              // コントロール設定済のListilリストの追加要素配下であればpseudoTypeを設定
              console.log(
                "DEBUG",
                "This element is inside a list element with Listil controls. But inside a new list element."
              );
              addPseudoType(closestList.parentElement!);
              continue;
            }
            if (node.querySelector('[class*="listil-"]')) {
              // [ ] この判定の理由不明。不要であれば削除する
              console.log("DEBUG", "This element is ......................");
              continue;
            }
            if (node.querySelector("[data-listil-checked]")) {
              console.log("DEBUG", "This Element has already checked.");
              continue;
            }
            console.log(
              "DEBUG",
              "This element requires a refresh.",
              node.tagName
            );
            node.firstChild.dataset.listilChecked = "checked";
            shouldRefresh = true;
            break;
          }
        }
        if (shouldRefresh && document.body.dataset.listilCnt === `${cnt}`) {
          cnt++;
          // コントロールを削除
          console.log(
            "DEBUG",
            " DOM change detected. Executing cleanup and re-add controls...",
            cnt
          );
          cleanListilControls();
          // 初期化・コントロールを追加
          await initialize(true);
          document.body.dataset.listilCnt = `${cnt}`;
        }
      });
    const observer = new MutationObserver(mutationCallback);
    observer.observe(document.body, {
      /** 子要素の追加・削除を監視 (true:監視する) */
      childList: true,
      /** その要素の中のすべての子孫（ネストした要素全部）も監視 (true:監視する) */
      subtree: true,
      /** 属性の変更も検知 (true:検知する) */
      attributes: false,
    });
  });
}
