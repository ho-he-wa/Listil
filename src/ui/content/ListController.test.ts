/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/Dom/dragAndDrop", () => ({
  dragAndDrop: (_el: unknown, _opts?: unknown) => ({
    apply: vi.fn(),
    dispose: vi.fn(),
  }),
}));

vi.mock("@/Dom/colorSelect", () => ({
  colorClassSelect: () => ({ apply: vi.fn() }),
}));
import { AsyncQueue } from "@/Misc/AsyncQueue";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import {
  HOVER_ACTIVATE_MS,
  ListControllerRegistry,
} from "./ListController";
import { startListDomObserver } from "./listDomObserver";

function makeLis(count: number): string {
  return Array.from({ length: count }, (_, i) => `<li>item ${i}</li>`).join("");
}

/** 切替ホバーの滞留を進める（fake timers 前提） */
async function advanceHoverActivate(): Promise<void> {
  await vi.advanceTimersByTimeAsync(HOVER_ACTIVATE_MS);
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

  it("通常コントローラはリスト直前ではなく dock host に付く", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const root = document.querySelector(".listil-root.listil-dock");
    expect(root).not.toBeNull();
    expect(root!.parentElement?.id).toBe("listil-dock-host");
    expect(list.previousElementSibling).not.toBe(root);
  });

  it("複数リストではホバー滞留後にドック対象が切り替わり、外れても維持する", async () => {
    main.innerHTML = `
      <ul id="a">${makeLis(10)}</ul>
      <ul id="b">${makeLis(10)}</ul>
    `;
    // assignListIds が id を付ける前に固定したいので、検出後に参照する
    await registry.reconcile(session);
    expect(registry.size()).toBe(2);

    const lists = Array.from(main.querySelectorAll("ul"));
    expect(lists).toHaveLength(2);
    const [listA, listB] = lists;
    const rootA = registry.getByElement(listA)!.rootDiv;
    const rootB = registry.getByElement(listB)!.rootDiv;
    const initialActive = registry.getActiveId();

    expect(rootA.hidden || rootB.hidden).toBe(true);
    expect(rootA.hidden && rootB.hidden).toBe(false);

    vi.useFakeTimers();
    try {
      listB.dispatchEvent(new Event("pointerenter"));
      expect(registry.getActiveId()).toBe(initialActive);
      await advanceHoverActivate();
      expect(registry.getActiveId()).toBe(listB.id);
      expect(rootB.hidden).toBe(false);
      expect(rootA.hidden).toBe(true);

      listB.dispatchEvent(new Event("pointerleave"));
      expect(registry.getActiveId()).toBe(listB.id);
      expect(rootB.hidden).toBe(false);

      listA.dispatchEvent(new Event("pointerenter"));
      expect(registry.getActiveId()).toBe(listB.id);
      await advanceHoverActivate();
      expect(registry.getActiveId()).toBe(listA.id);
      expect(rootA.hidden).toBe(false);
      expect(rootB.hidden).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ホバーが滞留前に離れたらドック対象は切り替わらない", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    const activeBefore = registry.getActiveId();
    expect(activeBefore).toBe(listA.id);

    vi.useFakeTimers();
    try {
      listB.dispatchEvent(new Event("pointerenter"));
      listB.dispatchEvent(new Event("pointerleave"));
      await advanceHoverActivate();
      expect(registry.getActiveId()).toBe(listA.id);
      expect(registry.getByElement(listA)!.rootDiv.hidden).toBe(false);
      expect(registry.getByElement(listB)!.rootDiv.hidden).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ドックへ向かう pointermove 中は切替滞留が延びる", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    expect(registry.getActiveId()).toBe(listA.id);

    const dockRoot = registry.getByElement(listA)!.rootDiv;
    dockRoot.getBoundingClientRect = () =>
      ({
        x: 900,
        y: 680,
        left: 900,
        top: 680,
        right: 1020,
        bottom: 720,
        width: 120,
        height: 40,
        toJSON() {
          return {};
        },
      }) as DOMRect;

    vi.useFakeTimers();
    try {
      listB.dispatchEvent(new Event("pointerenter"));

      // ドック（右下）へ向かう移動を滞留未満の間隔で繰り返す
      for (let i = 0; i < 5; i++) {
        const x = 200 + i * 80;
        const y = 400 + i * 40;
        document.dispatchEvent(
          new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true })
        );
        await vi.advanceTimersByTimeAsync(HOVER_ACTIVATE_MS - 50);
        expect(registry.getActiveId()).toBe(listA.id);
      }

      // 移動を止めれば通常の滞留で切替
      await advanceHoverActivate();
      expect(registry.getActiveId()).toBe(listB.id);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ドックに pointerenter すると対象リストを強調する", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const root = registry.getByElement(list)!.rootDiv;

    expect(list.classList.contains("listil-list-focus")).toBe(false);
    root.dispatchEvent(new Event("pointerenter"));
    expect(list.classList.contains("listil-list-focus")).toBe(true);
  });

  it("Advanced を開くと対象リストを強調する", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    const rootA = registry.getByElement(listA)!.rootDiv;
    const showBtn = rootA.querySelector<HTMLButtonElement>(
      '[name="listil-onoff-toggle"]'
    )!;
    showBtn.click();

    listA.classList.remove("listil-list-focus");
    const advancedBtn = rootA.querySelector<HTMLButtonElement>(
      '[name="listil-advanced-button"]'
    )!;
    advancedBtn.click();
    expect(listA.classList.contains("listil-list-focus")).toBe(true);
    expect(listB.classList.contains("listil-list-focus")).toBe(false);

    listA.classList.remove("listil-list-focus");
    const modal = document.body.querySelector<HTMLElement>(
      '[data-name="listil-modal"]'
    )!;
    modal.dispatchEvent(new Event("pointerenter"));
    expect(listA.classList.contains("listil-list-focus")).toBe(true);
  });

  it("リスト切替時にドックのリスト名を強調する", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    const rootA = registry.getByElement(listA)!.rootDiv;
    const rootB = registry.getByElement(listB)!.rootDiv;
    const labelA = rootA.querySelector('[data-name="listil-dock-label"]')!;
    const labelB = rootB.querySelector('[data-name="listil-dock-label"]')!;
    expect(labelA.textContent).toBe("List 1");
    expect(labelB.textContent).toBe("List 2");

    // rAF 付きの flash と fake timers が噛み合わないので、滞留は実時間で待つ
    listB.dispatchEvent(new Event("pointerenter"));
    await new Promise((resolve) => setTimeout(resolve, HOVER_ACTIVATE_MS));
    expect(registry.getActiveId()).toBe(listB.id);
    await Promise.resolve();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    expect(labelB.classList.contains("listil-dock-label-flash")).toBe(true);
    expect(labelA.classList.contains("listil-dock-label-flash")).toBe(false);

    listA.dispatchEvent(new Event("pointerenter"));
    await new Promise((resolve) => setTimeout(resolve, HOVER_ACTIVATE_MS));
    expect(registry.getActiveId()).toBe(listA.id);
    await Promise.resolve();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    expect(labelA.classList.contains("listil-dock-label-flash")).toBe(true);
  });

  it("Show Controls は全ドック共通で展開・維持される", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    const rootA = registry.getByElement(listA)!.rootDiv;
    const rootB = registry.getByElement(listB)!.rootDiv;
    const controlsA = rootA.querySelector<HTMLElement>(".listil-controls")!;
    const controlsB = rootB.querySelector<HTMLElement>(".listil-controls")!;
    const btnA = rootA.querySelector<HTMLElement>(
      '[name="listil-onoff-toggle"]'
    )!;

    expect(controlsA.style.display).toBe("none");
    expect(controlsB.style.display).toBe("none");

    btnA.click();
    expect(registry.isControlsExpanded()).toBe(true);
    expect(controlsA.style.display).toBe("");
    expect(controlsB.style.display).toBe("");
    expect(btnA.getAttribute("aria-label")).toBe("Hide Controls");
    expect(
      rootB
        .querySelector('[name="listil-onoff-toggle"]')!
        .getAttribute("aria-label")
    ).toBe("Hide Controls");

    vi.useFakeTimers();
    try {
      listB.dispatchEvent(new Event("pointerenter"));
      await advanceHoverActivate();
      expect(rootB.hidden).toBe(false);
      expect(controlsB.style.display).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Advanced 表示中はホバー切替せずドック全体を隠す", async () => {
    main.innerHTML = `
      <ul>${makeLis(10)}</ul>
      <ul>${makeLis(10)}</ul>
    `;
    await registry.reconcile(session);
    const lists = Array.from(main.querySelectorAll("ul"));
    const [listA, listB] = lists;
    const rootA = registry.getByElement(listA)!.rootDiv;
    const controlsA = rootA.querySelector<HTMLElement>(".listil-controls")!;
    const showBtn = rootA.querySelector<HTMLButtonElement>(
      '[name="listil-onoff-toggle"]'
    )!;
    showBtn.click();
    expect(controlsA.style.display).toBe("");

    const advancedBtn = rootA.querySelector<HTMLButtonElement>(
      '[name="listil-advanced-button"]'
    )!;
    advancedBtn.click();
    expect(registry.isAdvancedSessionActive()).toBe(true);
    expect(rootA.hidden).toBe(true);
    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).not.toBeNull();

    const activeBefore = registry.getActiveId();
    expect(activeBefore).toBe(listA.id);
    listB.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listA.id);
    expect(rootA.hidden).toBe(true);

    document.body
      .querySelector<HTMLButtonElement>('button[name="close-corner"]')!
      .click();
    expect(registry.isAdvancedSessionActive()).toBe(false);
    expect(rootA.hidden).toBe(false);
    expect(controlsA.style.display).toBe("");
    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).toBeNull();

    vi.useFakeTimers();
    try {
      listB.dispatchEvent(new Event("pointerenter"));
      await advanceHoverActivate();
      expect(registry.getActiveId()).toBe(listB.id);
    } finally {
      vi.useRealTimers();
    }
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
    controller.applyFull();

    const newLi = document.createElement("li");
    newLi.textContent = "item 10";
    list.appendChild(newLi);
    registry.reapplyList(
      list,
      ListFilter.dirtyItemsFromAdded(list, [newLi])
    );

    expect(newLi.classList.contains("listil-highlight-item")).toBe(true);
  });

  it("行内更新の dirty reapply でマッチ結果が入れ替わる", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const controller = registry.getByElement(list)!;
    controller.listSetting.filterSettingSet.setting1.list = [
      {
        ...defaultSetting,
        marker: false,
        regex: /item 0\b/i,
        highlight: true,
        grayOut: true,
      },
    ];
    controller.applyFull();

    const first = list.querySelector("li")!;
    expect(first.classList.contains("listil-highlight-item")).toBe(true);

    first.textContent = "item 99";
    registry.reapplyList(list, [first]);

    expect(first.classList.contains("listil-highlight-item")).toBe(false);
    expect(first.classList.contains("listil-grayout")).toBe(true);
  });

  it("Hide でドックホストを隠し、showDockUi で戻す（非保存）", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const host = document.getElementById("listil-dock-host")!;
    const hideBtn = document.querySelector<HTMLButtonElement>(
      '[name="listil-hide-dock"]'
    )!;
    expect(hideBtn.title).toMatch(/popup/i);
    hideBtn.click();
    expect(host.hidden).toBe(true);
    expect(registry.isDockUiHidden()).toBe(true);
    registry.showDockUi();
    expect(host.hidden).toBe(false);
    expect(registry.isDockUiHidden()).toBe(false);
  });

  it("展開↔畳みでもドラッグ位置（right/bottom）を維持する", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const host = document.getElementById("listil-dock-host")!;
    host.style.right = "80px";
    host.style.bottom = "90px";
    host.style.left = "auto";
    host.style.top = "auto";
    expect(registry.isControlsExpanded()).toBe(false);
    registry.toggleControlsExpanded();
    expect(registry.isControlsExpanded()).toBe(true);
    expect(host.style.right).toBe("80px");
    expect(host.style.bottom).toBe("90px");
    registry.toggleControlsExpanded();
    expect(registry.isControlsExpanded()).toBe(false);
    expect(host.style.right).toBe("80px");
    expect(host.style.bottom).toBe("90px");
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
    controller.applyFull();
    expect(list.querySelector(".listil-highlight-item")).toBeTruthy();

    registry.disposeAll();
    expect(document.querySelectorAll(".listil-root")).toHaveLength(0);
    expect(list.querySelector(".listil-highlight-item")).toBeNull();
    expect(registry.size()).toBe(0);
  });

  it("dispose で list の display を構築時の値に戻す", async () => {
    main.innerHTML = `<ul style="display: flex">${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    expect(list.style.display).toBe("flex");
    list.style.display = "none";
    registry.disposeAll();
    expect(list.style.display).toBe("flex");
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

  it("リスト外の Text 追加では reconcile しない", async () => {
    const main = document.createElement("main");
    document.body.appendChild(main);
    const registry = new ListControllerRegistry();
    const session = new ListSettingsSession();
    const queue = new AsyncQueue();

    const stop = startListDomObserver({
      queue,
      registry,
      session,
      isMonitoring: () => true,
    });

    const ul = document.createElement("ul");
    ul.innerHTML = makeLis(10);
    main.appendChild(ul);
    await vi.advanceTimersByTimeAsync(60);
    await queue.run(async () => undefined);
    expect(registry.size()).toBe(1);

    const reconcileSpy = vi.spyOn(registry, "reconcile");
    const reapplySpy = vi.spyOn(registry, "reapplyList");
    main.appendChild(document.createTextNode("outside-text"));
    await vi.advanceTimersByTimeAsync(60);
    await queue.run(async () => undefined);

    expect(reconcileSpy).not.toHaveBeenCalled();
    expect(reapplySpy).not.toHaveBeenCalled();

    stop();
    registry.disposeAll();
  });

  it("リスト内の Text 差し替えでは reapply する", async () => {
    const main = document.createElement("main");
    document.body.appendChild(main);
    const registry = new ListControllerRegistry();
    const session = new ListSettingsSession();
    const queue = new AsyncQueue();

    const stop = startListDomObserver({
      queue,
      registry,
      session,
      isMonitoring: () => true,
    });

    const ul = document.createElement("ul");
    ul.innerHTML = makeLis(10);
    main.appendChild(ul);
    await vi.advanceTimersByTimeAsync(60);
    await queue.run(async () => undefined);

    const list = main.querySelector("ul")!;
    const controller = registry.getByElement(list)!;
    controller.listSetting.filterSettingSet.setting1.list = [
      {
        ...defaultSetting,
        marker: false,
        regex: /item 0\b/i,
        highlight: true,
        grayOut: true,
      },
    ];
    controller.applyFull();

    const reapplySpy = vi.spyOn(registry, "reapplyList");
    const first = list.querySelector("li")!;
    first.textContent = "item 99";
    await vi.advanceTimersByTimeAsync(60);
    await queue.run(async () => undefined);

    expect(reapplySpy).toHaveBeenCalled();
    expect(first.classList.contains("listil-highlight-item")).toBe(false);
    expect(first.classList.contains("listil-grayout")).toBe(true);

    stop();
    registry.disposeAll();
  });
});
