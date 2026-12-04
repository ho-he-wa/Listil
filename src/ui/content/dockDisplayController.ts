import { flashDockLabel, flashListFocus } from "./dockHost";
import type { ListController } from "./ListController";

/**
 * ドック上のコントロール展開状態（開閉表示とトグルボタンの属性）を全コントローラに同期する。
 */
export function syncDockControlsExpanded(
  controllers: Iterable<ListController>,
  controlsExpanded: boolean,
  advancedSessionActive: boolean
): void {
  const showControls = controlsExpanded && !advancedSessionActive;
  for (const controller of controllers) {
    const controls =
      controller.rootDiv.querySelector<HTMLElement>(".listil-controls");
    const toggleBtn = controller.rootDiv.querySelector<HTMLElement>(
      '[name="listil-onoff-toggle"]'
    );
    if (controls) {
      controls.style.display = showControls ? "" : "none";
    }
    if (toggleBtn) {
      toggleBtn.setAttribute(
        "aria-label",
        controlsExpanded ? "Hide Controls" : "Show Controls"
      );
      toggleBtn.classList.toggle("is-expanded", controlsExpanded);
    }
  }
}

/**
 * アクティブなリストのドックだけを表示し、Advanced 編集中は全ドックを隠す。
 */
export function syncDockVisibility(
  byId: ReadonlyMap<string, ListController>,
  activeId: string | undefined,
  advancedSessionActive: boolean
): void {
  for (const [id, controller] of byId) {
    controller.rootDiv.hidden = advancedSessionActive || id !== activeId;
  }
}

export function flashControllerDockLabel(
  controller: ListController | undefined
): void {
  const label = controller?.rootDiv.querySelector<HTMLElement>(
    '[data-name="listil-dock-label"]'
  );
  if (label) {
    flashDockLabel(label);
  }
}

export function flashControllerList(
  controller: ListController | undefined
): void {
  if (controller) {
    flashListFocus(controller.list);
  }
}
