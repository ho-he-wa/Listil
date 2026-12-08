const DOCK_HOST_ID = "listil-dock-host";

const LABEL_FLASH_CLASS = "listil-dock-label-flash";
let labelFlashTimer: number | undefined;
let listFocusTimer: number | undefined;
/** ピック中など、タイマーで消さないリスト強調 */
let listFocusHeld: HTMLElement | null = null;

export function ensureDockHost(): HTMLElement {
  let host = document.getElementById(DOCK_HOST_ID);
  if (host) {
    return host;
  }
  host = document.createElement("div");
  host.id = DOCK_HOST_ID;
  host.className = "listil-dock-host";
  (document.body ?? document.documentElement).appendChild(host);
  return host;
}

export function removeDockHostIfEmpty(): void {
  const host = document.getElementById(DOCK_HOST_ID);
  if (host && host.childElementCount === 0) {
    host.remove();
  }
}

/**
 * 初回ドラッグ時: 現在の見た目位置を right/bottom に固定し、left/top を外す。
 * 開閉で右下コーナーが動かないようにする。
 */
export function beginDockHostDragPosition(host: HTMLElement = ensureDockHost()): void {
  if (host.style.right && host.style.bottom && host.style.left === "auto") {
    return;
  }
  const rect = host.getBoundingClientRect();
  host.style.right = `${window.innerWidth - rect.right}px`;
  host.style.bottom = `${window.innerHeight - rect.bottom}px`;
  host.style.left = "auto";
  host.style.top = "auto";
}

/** CSS 既定の右下に戻す（設定には保存しない） */
export function resetDockHostPosition(
  host: HTMLElement | null = document.getElementById(DOCK_HOST_ID)
): void {
  if (!host) {
    return;
  }
  host.style.left = "";
  host.style.top = "";
  host.style.right = "";
  host.style.bottom = "";
}

/** ドックのリスト名を短く光らせて、対象切替を気づきやすくする */
export function flashDockLabel(label: HTMLElement): void {
  if (labelFlashTimer !== undefined) {
    window.clearTimeout(labelFlashTimer);
    labelFlashTimer = undefined;
  }
  document.querySelectorAll("." + LABEL_FLASH_CLASS).forEach((el) => {
    el.classList.remove(LABEL_FLASH_CLASS);
  });

  const start = () => {
    // 再表示直後でも 0% キーフレームが効くよう、描画後に付ける
    label.classList.remove(LABEL_FLASH_CLASS);
    void label.offsetWidth;
    label.classList.add(LABEL_FLASH_CLASS);
    labelFlashTimer = window.setTimeout(() => {
      label.classList.remove(LABEL_FLASH_CLASS);
      labelFlashTimer = undefined;
    }, 1200);
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(start);
  });
}

function clearListFocusClass(): void {
  document.querySelectorAll(".listil-list-focus").forEach((el) => {
    el.classList.remove("listil-list-focus");
  });
}

/** ピック中など、解除まで対象リストを強調し続ける */
export function holdListFocus(list: HTMLElement): void {
  if (listFocusTimer !== undefined) {
    window.clearTimeout(listFocusTimer);
    listFocusTimer = undefined;
  }
  clearListFocusClass();
  list.classList.add("listil-list-focus");
  listFocusHeld = list;
}

/** holdListFocus を外す。list を渡したときはそのリストを持っているときだけ外す */
export function releaseListFocus(list?: HTMLElement): void {
  if (list && listFocusHeld !== list) {
    return;
  }
  if (listFocusHeld) {
    listFocusHeld.classList.remove("listil-list-focus");
    listFocusHeld = null;
  }
}

/** コントローラ操作中に対象リスト本体を短く強調する（hold 中は触らない） */
export function flashListFocus(list: HTMLElement): void {
  if (listFocusHeld) {
    return;
  }
  if (listFocusTimer !== undefined) {
    window.clearTimeout(listFocusTimer);
    listFocusTimer = undefined;
  }
  clearListFocusClass();
  list.classList.add("listil-list-focus");
  listFocusTimer = window.setTimeout(() => {
    list.classList.remove("listil-list-focus");
    listFocusTimer = undefined;
  }, 1200);
}
