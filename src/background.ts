// service worker は共有 chunk の import を避け、単体で動くようにする
chrome.runtime.onInstalled.addListener(() => {
  console.debug("[DEBUG] Extension installed");
});
