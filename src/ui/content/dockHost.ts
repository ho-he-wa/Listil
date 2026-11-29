const DOCK_HOST_ID = "listil-dock-host";

let focusTimer: number | undefined;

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

export function flashListFocus(list: HTMLElement): void {
  if (focusTimer !== undefined) {
    window.clearTimeout(focusTimer);
    focusTimer = undefined;
  }
  document.querySelectorAll(".listil-list-focus").forEach((el) => {
    el.classList.remove("listil-list-focus");
  });
  list.classList.add("listil-list-focus");
  focusTimer = window.setTimeout(() => {
    list.classList.remove("listil-list-focus");
    focusTimer = undefined;
  }, 1200);
}
