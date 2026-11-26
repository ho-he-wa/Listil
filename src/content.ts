import { Logger } from "@/shared/infrastructure/logging/Logger";
import {
  addListilControlsToLists,
  cleanListilControls,
} from "@/ui/content/attachListControls";
import { startMutationObserverExperiment } from "@/ui/content/mutationObserverExperiment";
import { resolveEnabled } from "@/contexts/page-policy/application/ResolveEnabled";
import { GlobalSettingManager } from "@/contexts/global-settings/infrastructure/GlobalSettingRepository";
import { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { cleanUrl } from "@/shared/domain/CleanUrl";
import { PageSettingManager } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";

Logger.debug("[DEBUG] Content script loaded (mark.js version)");

/**
 * スタイル追加（将来の動的スタイル注入用に残す。現状は CSS ファイル側で完結）。
 */
function injectStyles(): void {
  const style = document.createElement("style");
  // NOTE : 基本的にcssファイルにスタイルを設定
  style.textContent = `
  `;
  document.head.appendChild(style);
}

const globalSettingManager = new GlobalSettingManager();
const pageSettingManager = new PageSettingManager();
const listSettingsSession = new ListSettingsSession();

/**
 * 初期化。設定を読み込み、コントロールを追加する。
 */
async function initialize(
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(36)} initialize`
) {
  Logger.time(timerName);
  // 将来 injectStyles を使う場合はここで呼ぶ
  void injectStyles;
  const globalSetting = await globalSettingManager.load();
  const pageSetting = await pageSettingManager.findByUrl(
    cleanUrl(location.href)
  );
  Logger.debug("loaded globalSetting: ", globalSetting);
  Logger.debug("loaded pageSetting: ", pageSetting);
  if (resolveEnabled(pageSetting, globalSetting)) {
    await addListilControlsToLists(listSettingsSession, skipReload);
  }
  Logger.timeEnd(timerName);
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
          await initialize();
          sendResponse({ success: true, data: {} });
        })();
        return true;
    }
  }
);

startMutationObserverExperiment(initialize);
