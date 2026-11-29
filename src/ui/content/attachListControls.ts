import { Logger } from "@/shared/infrastructure/logging/Logger";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { listControllerRegistry } from "./ListControllerRegistry";

/**
 * 適格リストへコントロールを付与（既存はレジストリでスキップ）。
 */
export async function addListilControlsToLists(
  session: ListSettingsSession,
  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(
    36
  )} addListilControlsToLists`
): Promise<void> {
  Logger.time(timerName);
  await listControllerRegistry.reconcile(session, { skipReload });
  Logger.timeEnd(timerName);
}

/**
 * 全リストのコントロールとフィルタ効果を削除する。
 */
export function cleanListilControls(): void {
  listControllerRegistry.disposeAll();
}
