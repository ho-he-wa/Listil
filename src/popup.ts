// popup.ts

import { ChromeTab } from "@/Chrome/ChromeTab";
import { migrateKeysOnPatternChange } from "@/contexts/list-settings/application/MigrateKeysOnPatternChange";
import { resolveEnabled } from "@/contexts/page-policy/application/ResolveEnabled";
import { cleanUrl } from "@/shared/domain/CleanUrl";
import { LikeExp } from "@/shared/domain/UrlPattern";
import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import { PageSettingKeyManager } from "@/contexts/page-policy/domain/PageSettingKey";
import { PageSettingManager } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";

function getCurrentTabUrl(): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      const tab = tabs[0];
      if (tab && tab.url) {
        resolve(tab.url);
      } else {
        reject("No active tab found.");
      }
    });
  });
}

function createKey(urlPattern: string) {
  return PageSettingKeyManager.createKey(urlPattern);
}

class ThisDocument {
  currentUrlDisp() {
    return document.getElementById("current-url") as HTMLElement;
  }
  matchedPatternsDisp() {
    return document.getElementById("matched-patterns") as HTMLElement;
  }
  enabledToggle() {
    return document.getElementById("enabled-in-page") as HTMLInputElement;
  }
  patternInput() {
    return document.getElementById("url-pattern") as HTMLInputElement;
  }
  oldPatternHidden() {
    return document.getElementById("old-url-pattern") as HTMLInputElement;
  }
  statusDisplay() {
    return document.getElementById("pattern-status") as HTMLDivElement;
  }
  globalBtn() {
    return document.getElementById("global-settings-btn") as HTMLButtonElement;
  }
  catalogBtn() {
    return document.getElementById("catalog-settings-btn") as HTMLButtonElement;
  }
  showDockBtn() {
    return document.getElementById("show-dock-btn") as HTMLButtonElement;
  }
  matchedPatternTemplate() {
    return document.getElementById(
      "matched-pattern-template"
    ) as HTMLTemplateElement;
  }
  /** @deprecated typo alias — prefer matchedPatternTemplate */
  matchedatternTemplate() {
    return this.matchedPatternTemplate();
  }
  updateMatchedPatternsDisp(matchedSettings: { [k: string]: PageSetting }) {
    this.createMatchedPatternElements(matchedSettings).forEach((element) =>
      this.matchedPatternsDisp().appendChild(element)
    );
  }
  createMatchedPatternElements(matchedSettings: {
    [k: string]: PageSetting;
  }) {
    if (Object.values(matchedSettings).length === 0) {
      const newPatternElement = this.createMatchedPattern("(新規)");
      return [newPatternElement];
    }
    return Object.values(matchedSettings).map((setting) =>
      this.createMatchedPattern(setting.urlPattern)
    );
  }
  createMatchedPattern(text: string) {
    const newPatternElement = this.matchedPatternTemplate().content.cloneNode(
      true
    ) as HTMLElement;
    const item = newPatternElement.querySelector(".matched-pattern-item")!;
    item.textContent = text;
    return newPatternElement;
  }
  formValues(): PageSetting {
    return {
      enabled: this.enabledToggle().checked,
      urlPattern: this.patternInput().value,
    };
  }
}

function validateUrlPattern(
  url: string,
  urlPattern: string
): string | undefined {
  if (urlPattern.trim() === "") {
    return undefined;
  }
  const schemeHostMatch = urlPattern.match(/^([a-z][a-z0-9+.-]*):\/\/([^/]*)/i);
  if (!schemeHostMatch) {
    return "Bad. Invalid URL pattern format.";
  }
  const scheme = schemeHostMatch[1];
  const host = schemeHostMatch[2];
  if (scheme !== "file") {
    const trimmedHost = host.trim();
    const isOnlyWildcardHost = trimmedHost === "*" || trimmedHost === "*.";
    if (isOnlyWildcardHost || trimmedHost === "") {
      return "Bad. Host must not be only a wildcard or empty.";
    }
  }
  const likeExp = LikeExp.of(`*${urlPattern}*`);
  if (!url.match(likeExp.toRegExp())) {
    return "Bad. This url pattern is not matched the current url.";
  }
  const countSlashes = (str: string): number => (str.match(/\//g) || []).length;
  const urlSlashCount = countSlashes(url);
  const patternSlashCount = countSlashes(urlPattern);
  if (urlSlashCount !== patternSlashCount) {
    return `Bad. The number of "/" in pattern (${patternSlashCount}) does not match the URL (${urlSlashCount}).`;
  }
  return undefined;
}

document.addEventListener("DOMContentLoaded", async () => {
  const thisDocument = new ThisDocument();

  try {
    const pageSettingManager = new PageSettingManager();
    const currentUrl = cleanUrl(await getCurrentTabUrl());
    const matchedSettings = await pageSettingManager.findAllByUrl(currentUrl);
    const matchedSetting = await pageSettingManager.findByUrl(currentUrl);

    const urlPattern = matchedSetting?.urlPattern || currentUrl;

    thisDocument.currentUrlDisp().textContent = currentUrl;
    thisDocument.updateMatchedPatternsDisp(matchedSettings);

    thisDocument.oldPatternHidden().value = urlPattern;

    const statusDisplay = thisDocument.statusDisplay();
    statusDisplay.textContent = null;

    const patternInput = thisDocument.patternInput();
    patternInput.value = urlPattern;
    patternInput.disabled =
      Object.values(matchedSettings).length > 1 ? true : false;
    patternInput.addEventListener("change", async () => {
      const valErr = validateUrlPattern(currentUrl, patternInput.value.trim());
      if (valErr) {
        statusDisplay.textContent = valErr;
        statusDisplay.style.color = "red";
        return;
      }
      statusDisplay.textContent = "OK";
      statusDisplay.style.color = "green";
      // 保存
      const newUrlPattern = patternInput.value.trim() || cleanUrl(currentUrl);
      const keyToSave = createKey(newUrlPattern);
      pageSettingManager.remove(
        createKey(thisDocument.oldPatternHidden().value)
      );
      pageSettingManager.save(keyToSave, thisDocument.formValues());
      // リスト設定のキーを変更する
      const listRepo = new ListSettingRepository();
      await migrateKeysOnPatternChange(
        listRepo,
        thisDocument.oldPatternHidden().value,
        newUrlPattern
      );
      // 旧パターンを隠しフィールドに格納
      thisDocument.oldPatternHidden().value = newUrlPattern;
      // タブにメッセージ送信
      const chromeTab = await ChromeTab.asyncCurrentTab();
      chromeTab.sendData(
        "url_pattern_changed",
        thisDocument.formValues(),
        undefined,
        (response, lastError) => {
          console.error("送信失敗:", lastError.message);
        }
      );
    });

    const enabledToggle = thisDocument.enabledToggle();
    enabledToggle.checked = resolveEnabled(matchedSetting);
    enabledToggle.addEventListener("change", async () => {
      // 保存
      const foundKey = await pageSettingManager.findKeyByUrl(currentUrl);
      const keyToSave = foundKey ?? createKey(currentUrl);
      pageSettingManager.save(keyToSave, thisDocument.formValues());
      // タブにメッセージ送信
      const chromeTab = await ChromeTab.asyncCurrentTab();
      chromeTab.sendData(
        "enabled_changed",
        thisDocument.formValues(),
        undefined,
        (response, lastError) => {
          console.error("送信失敗:", lastError.message);
        }
      );
    });

    thisDocument.globalBtn().addEventListener("click", () => {
      chrome.runtime.openOptionsPage();
    });
    thisDocument.catalogBtn().addEventListener("click", () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("catalog.html") });
    });
    thisDocument.showDockBtn().addEventListener("click", async () => {
      const chromeTab = await ChromeTab.asyncCurrentTab();
      chromeTab.sendData(
        "show_dock_ui",
        {},
        undefined,
        (_response, lastError) => {
          console.error("送信失敗:", lastError.message);
        }
      );
    });
  } catch (error) {
    console.error(error);
    const display = document.getElementById("test-display");
    if (display) {
      display.textContent = "現在のタブ情報を取得できませんでした。";
    }
  }
});
