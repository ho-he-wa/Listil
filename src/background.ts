import { Logger } from "@/shared/infrastructure/logging/Logger";
chrome.runtime.onInstalled.addListener(() => {
  Logger.debug("[DEBUG] Extension installed");
});
