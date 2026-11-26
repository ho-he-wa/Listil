import { Logger } from "@/shared/infrastructure/logging/Logger";
import { isComputedInvisible } from "@/Dom/isComputedInvisible";
import { addPseudoType } from "@/contexts/list-detection/domain/PseudoType";
import { AsyncQueue } from "@/Misc/AsyncQueue";
import { cleanListilControls } from "./attachListControls";

/**
 * MutationObserver による再描画監視（試験的。既定 OFF）。
 * 将来の SPA 対応用に残している。
 */
export function startMutationObserverExperiment(
  initialize: (skipReload?: boolean) => Promise<void>
): void {
  // 試験用に ON。実用化前はコントロール増殖などの既知問題あり。
  const monitorByMutationObserver = true;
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
      const closestList = node.closest("[data-list-setting-id]");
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
            Logger.debug("mutation", mutation.target.nodeName, mutation);
            const preFiltered = Array.from(mutation.addedNodes)
              .filter((node) => node instanceof HTMLElement)
              .filter((node) => node.nodeType === Node.ELEMENT_NODE)
              .filter((node) => node.firstChild);
            for (const node of preFiltered) {
              Logger.debug("mutation node", node.nodeName, node);
              if (!(node.firstChild instanceof HTMLElement)) {
                continue;
              }
              if (isComputedInvisible(node)) {
                Logger.debug("This element is invisible.");
                continue;
              }
              if (isListilElement(node)) {
                Logger.debug("This element is inside a Listil element.");
                continue;
              }
              if (insideOfListilListItem(node)) {
                Logger.debug(
                  "This element is inside a list item element with Listil controls."
                );
                continue;
              }
              const closestList = insideOfListilList(node);
              if (closestList) {
                Logger.debug(
                  "This element is inside a list element with Listil controls. But inside a new list element."
                );
                addPseudoType(closestList.parentElement!);
                continue;
              }
              if (node.querySelector('[class*="listil-"]')) {
                // [ ] この判定の理由不明。不要であれば削除する
                Logger.debug("This element is ......................");
                continue;
              }
              if (node.querySelector("[data-listil-checked]")) {
                Logger.debug("This Element has already checked.");
                continue;
              }
              Logger.debug("This element requires a refresh.", node.tagName);
              node.firstChild.dataset.listilChecked = "checked";
              shouldRefresh = true;
              break;
            }
          }
          if (shouldRefresh && document.body.dataset.listilCnt === `${cnt}`) {
            cnt++;
            Logger.debug(
              " DOM change detected. Executing cleanup and re-add controls...",
              cnt
            );
            cleanListilControls();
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
}
