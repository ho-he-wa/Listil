import { dragAndDrop } from "@/Dom/dragAndDrop";
import {
  beginDockHostDragPosition,
  ensureDockHost,
  resetDockHostPosition,
} from "./dockHost";

let disposeDockDrag: (() => void) | undefined;

/**
 * 畳みドック（コントローラ非表示）だけホストを掴んで動かす。
 * 展開中・Hide 中・Details 中は shouldStart で拒否する。
 */
export function ensureDockHostDrag(canDrag: () => boolean): void {
  const host = ensureDockHost();
  if (host.dataset.listilDockDragBound === "1") {
    return;
  }
  host.dataset.listilDockDragBound = "1";
  const dnd = dragAndDrop(host, {
    shouldStart: (e) => e.button === 0 && canDrag(),
    onDragStart: () => {
      beginDockHostDragPosition(host);
    },
  });
  dnd.apply();
  disposeDockDrag = () => {
    dnd.dispose();
    delete host.dataset.listilDockDragBound;
    disposeDockDrag = undefined;
  };
}

export function disposeDockHostDrag(): void {
  disposeDockDrag?.();
  resetDockHostPosition();
}
