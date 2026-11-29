const DOCK_HOST_ID = "listil-dock-host";

const LABEL_FLASH_CLASS = "listil-dock-label-flash";
let labelFlashTimer: number | undefined;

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
