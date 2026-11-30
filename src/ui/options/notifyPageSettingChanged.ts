import type { PageSetting } from "@/contexts/page-policy/domain/PageSetting";
import { LikeExp } from "@/shared/domain/UrlPattern";
import { cleanUrl } from "@/shared/domain/CleanUrl";

/**
 * マッチするタブへ enabled_changed を送り、可能なら即時反映する。
 */
export async function notifyPageSettingChanged(
  pageSetting: PageSetting
): Promise<void> {
  const pattern = pageSetting.urlPattern;
  const tabs = await chrome.tabs.query({});
  const matcher = LikeExp.of(pattern).toRegExp();

  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id == null || !tab.url) {
        return;
      }
      let url: string;
      try {
        url = cleanUrl(tab.url);
      } catch {
        return;
      }
      if (!url.match(matcher)) {
        return;
      }
      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: "enabled_changed",
          data: pageSetting,
        });
      } catch {
        // コンテンツスクリプト未注入など
      }
    })
  );
}
