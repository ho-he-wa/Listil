import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/Dom/dragAndDrop", () => ({
  dragAndDrop: () => ({ apply: vi.fn() }),
}));

vi.mock("@/Dom/colorSelect", () => ({
  colorClassSelect: () => ({ apply: vi.fn() }),
}));

import { AdvancedSettingsModal } from "./AdvancedSettingsModal";
import type {
  FilterSettingInterface,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";

function makeListSetting(): ListSettingInterface<FilterSettingInterface> {
  return {
    listId: "list-1",
    filterSettingSet: {
      setting1: {
        name: "Default",
        list: [{ ...defaultSetting, regex: /foo/ }],
      },
    },
  };
}

describe("AdvancedSettingsModal", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("右上と下部の閉じるボタンでモーダルを閉じる", () => {
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", vi.fn());
    modal.open();

    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).not.toBeNull();
    expect(
      document.body.querySelector('[data-name="listil-overlay"]')
    ).toBeNull();

    const corner = document.body.querySelector<HTMLButtonElement>(
      'button[name="close-corner"]'
    )!;
    corner.click();
    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).toBeNull();

    modal.open();
    const close = document.body.querySelector<HTMLButtonElement>(
      'button[name="close"]'
    )!;
    close.click();
    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).toBeNull();
  });
});
