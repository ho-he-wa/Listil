/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import {
  defaultSetting,
  type ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import {
  cancelCriterionHintPick,
  startCriterionHintPick,
} from "./criterionHintPick";
import { ListControllerRegistry } from "./ListControllerRegistry";

vi.mock("@/contexts/list-settings/application/CreateStorageKey", () => ({
  createListSettingStorageKey: vi.fn(async (listId: string) => `key:${listId}`),
}));

function buildList(id: string, itemCount = 12): HTMLUListElement {
  const ul = document.createElement("ul");
  ul.id = id;
  for (let i = 0; i < itemCount; i++) {
    const li = document.createElement("li");
    li.textContent = `Item ${i}`;
    ul.appendChild(li);
  }
  return ul;
}

function createFakeSession(): ListSettingsSession {
  const map = new Map<string, ListSettingInterface>();
  return {
    load: vi.fn(async () => {
      for (const ul of Array.from(document.querySelectorAll("ul[id]"))) {
        const key = `key:${ul.id}`;
        if (!map.has(key)) {
          map.set(key, {
            name: "default",
            listId: ul.id,
            filterSettingSet: {
              setting1: { name: "setting1", list: [{ ...defaultSetting }] },
            },
          });
        }
      }
    }),
    get: (key: string) => map.get(key),
  } as unknown as ListSettingsSession;
}

describe("ListControllerRegistry", () => {
  let registry: ListControllerRegistry;

  beforeEach(() => {
    document.body.innerHTML = "";
    registry = new ListControllerRegistry();
  });

  afterEach(() => {
    cancelCriterionHintPick();
    registry.disposeAll();
  });

  it("reconcile でリストを登録し、get / has / findManagedListAncestor で参照できる", async () => {
    const main = document.createElement("main");
    const ul1 = buildList("list-a");
    const ul2 = buildList("list-b");
    main.append(ul1, ul2);
    document.body.appendChild(main);

    const session = createFakeSession();
    await registry.reconcile(session);

    expect(registry.size()).toBe(2);
    expect(registry.has(ul1)).toBe(true);
    expect(registry.get("list-a")).toBeDefined();
    expect(registry.getByElement(ul2)).toBeDefined();
    expect(registry.findManagedListAncestor(ul1.querySelector("li")!)).toBe(ul1);
    expect(registry.getActiveId()).toBe("list-a");
  });

  it("setActive でアクティブなリストを切り替え、Advanced セッション中は切替を抑止する", async () => {
    const main = document.createElement("main");
    const ul1 = buildList("list-a");
    const ul2 = buildList("list-b");
    main.append(ul1, ul2);
    document.body.appendChild(main);

    await registry.reconcile(createFakeSession());
    expect(registry.getActiveId()).toBe("list-a");

    registry.setActive("list-b");
    expect(registry.getActiveId()).toBe("list-b");

    registry.beginAdvancedSession();
    expect(registry.isAdvancedSessionActive()).toBe(true);
    registry.setActive("list-a");
    expect(registry.getActiveId()).toBe("list-b");

    registry.endAdvancedSession();
    expect(registry.isAdvancedSessionActive()).toBe(false);
    registry.setActive("list-a");
    expect(registry.getActiveId()).toBe("list-a");
  });

  it("ピック中は setActive / requestHoverActivate によるリスト切替を抑止する", async () => {
    const main = document.createElement("main");
    const ul1 = buildList("list-a");
    const ul2 = buildList("list-b");
    main.append(ul1, ul2);
    document.body.appendChild(main);

    await registry.reconcile(createFakeSession());
    expect(registry.getActiveId()).toBe("list-a");

    startCriterionHintPick({ onPicked: vi.fn(), resolveHint: () => null });
    registry.setActive("list-b");
    expect(registry.getActiveId()).toBe("list-a");
    registry.requestHoverActivate("list-b");
    expect(registry.getActiveId()).toBe("list-a");

    cancelCriterionHintPick();
    registry.setActive("list-b");
    expect(registry.getActiveId()).toBe("list-b");
  });

  it("toggleControlsExpanded で展開状態をトグルする", async () => {
    const main = document.createElement("main");
    main.appendChild(buildList("list-a"));
    document.body.appendChild(main);

    await registry.reconcile(createFakeSession());
    expect(registry.isControlsExpanded()).toBe(false);

    expect(registry.toggleControlsExpanded()).toBe(true);
    expect(registry.isControlsExpanded()).toBe(true);

    expect(registry.toggleControlsExpanded()).toBe(false);
    expect(registry.isControlsExpanded()).toBe(false);
  });

  it("DOM から切り離されたリストを disposeDisconnected で解放する", async () => {
    const main = document.createElement("main");
    const ul1 = buildList("list-a");
    const ul2 = buildList("list-b");
    main.append(ul1, ul2);
    document.body.appendChild(main);

    await registry.reconcile(createFakeSession());
    expect(registry.size()).toBe(2);

    ul1.remove();
    registry.disposeDisconnected();

    expect(registry.size()).toBe(1);
    expect(registry.has(ul1)).toBe(false);
    expect(registry.has(ul2)).toBe(true);
    expect(registry.getActiveId()).toBe("list-b");
  });
});
