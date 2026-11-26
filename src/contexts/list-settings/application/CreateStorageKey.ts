import { cleanUrl } from "@/shared/domain/CleanUrl";
import { PageSettingRepository } from "@/contexts/page-policy/infrastructure/PageSettingRepository";
import type { PageSettingRepositoryPort } from "@/contexts/page-policy/application/PageSettingRepositoryPort";
import { KeyPrefix } from "../domain/ListSettingKey";

/**
 * リスト設定の保存キーを生成する。
 * ページの URL パターンが無ければ、現在 URL（クエリ・ハッシュ除去）をパターンとして用いる。
 */
export async function createListSettingStorageKey(
  listId: string,
  pageSettingRepo: PageSettingRepositoryPort = new PageSettingRepository(),
  href: string = location.href
): Promise<string> {
  const pageSetting = await pageSettingRepo.findByUrl(href);
  const wkUrl =
    KeyPrefix.listSettings + (pageSetting?.urlPattern ?? cleanUrl(href));
  return `${wkUrl}#${listId}`;
}
