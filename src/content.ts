import { Logger } from "@/shared/infrastructure/logging/Logger";
import { AsyncQueue } from "@/Misc/AsyncQueue";
import {
  addListilControlsToLists,
  cleanListilControls,
} from "@/ui/content/attachListControls";
import { listControllerRegistry } from "@/ui/content/ListController";
import { startListDomObserver } from "@/ui/content/listDomObserver";
import { resolveEnabled } from "@/contexts/page-policy/application/ResolveEnabled";
import { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { cleanUrl } from "@/shared/domain/CleanUrl";
import { PageSettingManager } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";

Logger.debug("[DEBUG] Content script loaded");

const pageSettingManager = new PageSettingManager();
const listSettingsSession = new ListSettingsSession();
const contentQueue = new AsyncQueue();
let pageMonitoring = false;

/**
 * 初期化。設定を読み込み、コントロールを追加する。
 */
async function initialize(
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(36)} initialize`
): Promise<void> {
  await contentQueue.run(async () => {
    Logger.time(timerName);
    const pageSetting = await pageSettingManager.findByUrl(
      cleanUrl(location.href)
    );
    Logger.debug("loaded pageSetting: ", pageSetting);
    const enabled = resolveEnabled(pageSetting);
    if (enabled) {
      await addListilControlsToLists(listSettingsSession, skipReload);
      pageMonitoring = true;
    } else {
      pageMonitoring = false;
      cleanListilControls();
    }
    Logger.timeEnd(timerName);
  });
}

// --- 実行 ---
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void initialize();
  });
} else {
  void initialize();
}

chrome.runtime.onMessage.addListener(
  (
    message: { type: string; data?: PageSetting | Record<string, never> },
    sender,
    sendResponse
  ) => {
    // NOTE: 非同期で応答する場合、リスナー内で return true; が必要
    switch (message.type) {
      case "enabled_changed":
        if (message.data && "enabled" in message.data && message.data.enabled) {
          void (async () => {
            await initialize();
            sendResponse({ success: true, data: {} });
          })();
          return true;
        } else {
          void contentQueue.run(async () => {
            pageMonitoring = false;
            cleanListilControls();
          });
          sendResponse({ success: true, data: {} });
        }
        break;
      case "url_pattern_changed":
        void (async () => {
          await contentQueue.run(async () => {
            pageMonitoring = false;
            cleanListilControls();
          });
          await initialize();
          sendResponse({ success: true, data: {} });
        })();
        return true;
      case "show_dock_ui":
        listControllerRegistry.showDockUi();
        sendResponse({ success: true, data: {} });
        break;
    }
  }
);

startListDomObserver({
  queue: contentQueue,
  registry: listControllerRegistry,
  session: listSettingsSession,
  isMonitoring: () => pageMonitoring,
});
