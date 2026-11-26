/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AsyncQueue } from "@/Misc/AsyncQueue";
import { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import { ListControllerRegistry } from "./ListController";
import { startListDomObserver } from "./listDomObserver";

function makeLis(count: number): string {
  return Array.from({ length: count }, (_, i) => `<li>item ${i}</li>`).join("");
}

function installChromeStorageMock() {
  const data: Record<string, unknown> = {};
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: (
          keys: string | string[] | null,
          cb: (items: Record<string, unknown>) => void
        ) => {
          if (keys == null) {
            cb({ ...data });
            return;
          }
          const keyList = typeof keys === "string" ? [keys] : keys;
          const out: Record<string, unknown> = {};
          for (const k of keyList) {
            if (k in data) {
              out[k] = data[k];
            }
          }
          cb(out);
        },
        set: (items: Record<string, unknown>, cb?: () => void) => {
          Object.assign(data, items);
          cb?.();
        },
        remove: (keys: string | string[], cb?: () => void) => {
          const keyList = typeof keys === "string" ? [keys] : keys;
          for (const k of keyList) {
            delete data[k];
          }
          cb?.();
        },
      },
    },
  });
}

describe("ListControllerRegistry", () => {
  let registry: ListControllerRegistry;
  let session: ListSettingsSession;
  let main: HTMLElement;

  beforeEach(() => {
    installChromeStorageMock();
    document.body.innerHTML = "";
    main = document.createElement("main");
    document.body.appendChild(main);
    registry = new ListControllerRegistry();
    session = new ListSettingsSession();
  });

  afterEach(() => {
    registry.disposeAll();
    vi.unstubAllGlobals();
  });

  it("attach は冪等で listil-root が1つだけ", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    await registry.reconcile(session, { skipReload: true });

    expect(document.querySelectorAll(".listil-root")).toHaveLength(1);
    expect(registry.size()).toBe(1);
  });

  it("項目追加後の reapply で新規 li に効果が付く", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const controller = registry.getByElement(list)!;
    controller.listSetting.filterSettingSet.setting1.list = [
      {
        ...defaultSetting,
        marker: false,
        regex: /item 10/i,
        highlight: true,
        grayOut: true,
      },
    ];
    controller.reapply();

    const newLi = document.createElement("li");
    newLi.textContent = "item 10";
    list.appendChild(newLi);
    registry.reapplyList(list);

    expect(newLi.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("dispose で root 削除と効果クリア", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const controller = registry.getByElement(list)!;
    controller.listSetting.filterSettingSet.setting1.list = [
      {
        ...defaultSetting,
        marker: false,
        regex: /item 0/i,
        highlight: true,
      },
    ];
    controller.reapply();
    expect(list.querySelector(".listil-highlight-item")).toBeTruthy();

    registry.disposeAll();
    expect(document.querySelectorAll(".listil-root")).toHaveLength(0);
    expect(list.querySelector(".listil-highlight-item")).toBeNull();
    expect(registry.size()).toBe(0);
  });

  it("Hide List 後の dispose で display を復元する", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const controller = registry.getByElement(list)!;
    controller.toggleListVisibility();
    expect(list.style.display).toBe("none");
    registry.disposeAll();
    expect(list.style.display).toBe("");
  });
});

describe("listDomObserver", () => {
  beforeEach(() => {
    installChromeStorageMock();
    document.body.innerHTML = "";
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("追加 mutation 後に reconcile が走り遅延リストへ root が付く", async () => {
    const main = document.createElement("main");
    document.body.appendChild(main);
    const registry = new ListControllerRegistry();
    const session = new ListSettingsSession();
    const queue = new AsyncQueue();
    let monitoring = true;

    const stop = startListDomObserver({
      queue,
      registry,
      session,
      isMonitoring: () => monitoring,
    });

    const ul = document.createElement("ul");
    ul.innerHTML = makeLis(10);
    main.appendChild(ul);

    await vi.advanceTimersByTimeAsync(60);
    await queue.run(async () => undefined);

    expect(registry.size()).toBe(1);
    expect(document.querySelectorAll(".listil-root")).toHaveLength(1);

    monitoring = false;
    stop();
    registry.disposeAll();
  });
});
