import { dragAndDrop } from "@/Dom/dragAndDrop";
import {
  beginDockHostDragPosition,
  ensureDockHost,
  resetDockHostPosition,
} from "./dockHost";

let disposeDockDrag: (() => void) | undefined;

/**
 * ドックホストを掴んで動かす（畳み／展開どちらも可）。
 * フィルタ入力などは data-dandd-ignore。Hide 中・Details 中は shouldStart で拒否。
 */
export function ensureDockHostDrag(canDrag: () => boolean): void {
  const host = ensureDockHost();
  if (host.dataset.listilDockDragBound === "1") {
    return;
  }
  host.dataset.listilDockDragBound = "1";
  const dnd = dragAndDrop(host, {
    anchor: "right-bottom",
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
