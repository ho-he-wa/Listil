/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/Dom/dragAndDrop", () => ({
  dragAndDrop: () => ({ apply: vi.fn(), dispose: vi.fn() }),
}));

vi.mock("@/Dom/colorSelect", () => ({
  colorClassSelect: () => ({ apply: vi.fn() }),
}));
import { AsyncQueue } from "@/Misc/AsyncQueue";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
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

  it("通常コントローラはリスト直前ではなく dock host に付く", async () => {
    main.innerHTML = `<ul>${makeLis(10)}</ul>`;
    await registry.reconcile(session);
    const list = main.querySelector("ul")!;
    const root = document.querySelector(".listil-root.listil-dock");
    expect(root).not.toBeNull();
    expect(root!.parentElement?.id).toBe("listil-dock-host");
    expect(list.previousElementSibling).not.toBe(root);
  });

  it("複数リストではホバーでドック対象が切り替わり、外れても維持する", async () => {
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

    expect(rootA.hidden || rootB.hidden).toBe(true);
    expect(rootA.hidden && rootB.hidden).toBe(false);

    listB.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listB.id);
    expect(rootB.hidden).toBe(false);
    expect(rootA.hidden).toBe(true);

    listB.dispatchEvent(new Event("pointerleave"));
    expect(registry.getActiveId()).toBe(listB.id);
    expect(rootB.hidden).toBe(false);

    listA.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listA.id);
    expect(rootA.hidden).toBe(false);
    expect(rootB.hidden).toBe(true);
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

    listB.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listB.id);
    await Promise.resolve();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(labelB.classList.contains("listil-dock-label-flash")).toBe(true);
    expect(labelA.classList.contains("listil-dock-label-flash")).toBe(false);

    listA.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listA.id);
    await Promise.resolve();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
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

    listB.dispatchEvent(new Event("pointerenter"));
    expect(rootB.hidden).toBe(false);
    expect(controlsB.style.display).toBe("");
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

    listB.dispatchEvent(new Event("pointerenter"));
    expect(registry.getActiveId()).toBe(listB.id);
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
