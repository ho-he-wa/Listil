import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { Logger } from "@/shared/infrastructure/logging/Logger";
import { AsyncQueue } from "@/Misc/AsyncQueue";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import type { ListControllerRegistry } from "./ListControllerRegistry";
import { isListDomObserverSuppressed } from "./listDomObserverGuard";

/**
 * 即切り用。問題があれば false に戻す。
 */
export const LIST_DOM_OBSERVER_ENABLED = true;

export type ListDomObserverDeps = {
  queue: AsyncQueue;
  registry: ListControllerRegistry;
  session: ListSettingsSession;
  /** false のとき mutation を無視（ページ無効時） */
  isMonitoring: () => boolean;
};

function isListilUiNode(node: HTMLElement): boolean {
  if (node.id === "listil-dock-host") {
    return true;
  }
  if (node.classList.contains("listil-root")) {
    return true;
  }
  if (node.classList.contains("listil-td-inner")) {
    return true;
  }
  if (node.closest("#listil-dock-host, .listil-root")) {
    return true;
  }
  return false;
}

/**
 * 遅延描画・More 向けの差分 reconcile / reapply。
 */
export function startListDomObserver(deps: ListDomObserverDeps): () => void {
  if (!LIST_DOM_OBSERVER_ENABLED) {
    return () => undefined;
  }

  const { queue, registry, session, isMonitoring } = deps;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let pending: MutationRecord[] = [];

  const flush = () => {
    const batch = pending;
    pending = [];
    debounceTimer = null;
    if (batch.length === 0) {
      return;
    }
    void queue.run(async () => {
      if (!isMonitoring() || isListDomObserverSuppressed()) {
        return;
      }

      const listsToReapply = new Set<HTMLElement>();
      const addedByList = new Map<HTMLElement, HTMLElement[]>();
      let needReconcile = false;

      const noteAddedInList = (list: HTMLElement, added: HTMLElement) => {
        listsToReapply.add(list);
        const bucket = addedByList.get(list);
        if (bucket) {
          bucket.push(added);
        } else {
          addedByList.set(list, [added]);
        }
      };

      for (const mutation of batch) {
        for (const added of Array.from(mutation.addedNodes)) {
          if (added instanceof HTMLElement) {
            if (isListilUiNode(added)) {
              continue;
            }
            const managed = registry.findManagedListAncestor(added);
            if (managed) {
              noteAddedInList(managed, added);
              continue;
            }
            // 管理外の要素追加 → 新規リストの可能性
            needReconcile = true;
            continue;
          }
          // Text 等: 管理中リスト内の行内容変更だけ見る。
          // ページ全体のテキスト差し替えで reconcile しない（回帰防止）。
          const parent =
            added.parentElement instanceof HTMLElement
              ? added.parentElement
              : null;
          if (!parent || isListilUiNode(parent)) {
            continue;
          }
          const managed = registry.findManagedListAncestor(parent);
          if (managed) {
            noteAddedInList(managed, parent);
          }
        }

        for (const removed of Array.from(mutation.removedNodes)) {
          if (!(removed instanceof HTMLElement)) {
            continue;
          }
          if (removed.dataset?.listilOwned === "1" || removed.querySelector?.(
            '[data-listil-owned="1"]'
          )) {
            needReconcile = true;
          }
        }
      }

      registry.disposeDisconnected();

      for (const list of listsToReapply) {
        if (list.isConnected && registry.has(list)) {
          const added = addedByList.get(list) ?? [];
          const dirty = ListFilter.dirtyItemsFromAdded(list, added);
          Logger.debug("[listDomObserver] reapply", list.id, dirty.length);
          registry.reapplyList(list, dirty);
        }
      }

      if (needReconcile) {
        Logger.debug("[listDomObserver] reconcile");
        await registry.reconcile(session, { skipReload: true });
      }
    });
  };

  const observer = new MutationObserver((mutations) => {
    if (!isMonitoring() || isListDomObserverSuppressed()) {
      return;
    }
    pending.push(...mutations);
    if (debounceTimer != null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(flush, 50);
  });

  const startObserving = () => {
    if (!document.body) {
      return;
    }
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
    });
  };

  if (document.body) {
    startObserving();
  } else {
    window.addEventListener("DOMContentLoaded", startObserving, {
      once: true,
    });
  }

  return () => {
    if (debounceTimer != null) {
      clearTimeout(debounceTimer);
    }
    observer.disconnect();
  };
}
