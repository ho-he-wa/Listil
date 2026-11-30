import { createElementByHtml } from "@/Dom/createElementByHtml";
import { patternCriteriaHelpHtml } from "./patternCriteriaHelp";

/** リスト上フィルタの基本コントロール HTML */
export function filterControlsTemplate(): HTMLElement {
  return createElementByHtml(/*html*/ `
      <div class="listil-controls">
        <fieldset class="listil-fieldset">
          <div class="listil-top-row">
            <div class="listil-pattern-group">
              <input name="listil-pattern-input"
                form="not-exists"
                placeholder="Enter search criteria..."
                class="listil-regex-input"
                title="Plain-text keyword by default; turn on .* for regex. Special methods: Advanced ?">
              <button type="button" name="listil-selection-paste"
                form="not-exists"
                class="listil-selection-paste"
                title="Paste the current page selection into the criteria field"
                aria-label="Paste selection into criteria"></button>
              <button type="button" name="listil-selection-pick"
                form="not-exists"
                class="listil-selection-pick"
                title="Pick from page: select a range (click-word is an Options setting)"
                aria-label="Pick text from page"
                aria-pressed="false"></button>
              <button type="button" name="listil-use-regex"
                form="not-exists"
                class="listil-use-regex"
                title="Use regular expression"
                aria-label="Use regular expression"
                aria-pressed="false">.*</button>
              ${patternCriteriaHelpHtml("basic")}
            </div>
            <span data-name="listil-pattern-error"
              class="listil-validation-error" style="display: none;">
                Invalid pattern.
            </span>
            <label style="margin-right:8px;"
              title="Show items that do not match the criteria">
              <input type="checkbox" name="invert-matching"
                form="not-exists"
                class="listil-checkbox"
                style="margin-right:4px;">
              invert matching
            </label>
          </div>

          <label style="margin-right:8px;"
            title="Mark matching text or matched elements">
            <input type="checkbox" name="marker"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Marker
          </label>
          <label style="margin-right:8px;"
            title="Outline matching list items">
            <input type="checkbox" name="highlight"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Highlight
          </label>
          <label style="margin-right:8px;"
            title="GrayOut items that match none of the filters">
            <input type="checkbox" name="grayout-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            GrayOut others
          </label>
          <label style="margin-right:8px;"
            title="Narrow items that match none of the filters">
            <input type="checkbox" name="narrow-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Narrow others
          </label>
          <label style="margin-right:8px;"
            title="Hide items that match none of the filters">
            <input type="checkbox" name="hide-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Hide others
          </label>
        </fieldset>
        <div class="listil-actions-row">
          <button type="button" name="listil-showhide-toggle"
            form="not-exists"
            title="Show or hide this list on the page">
            Hide List
          </button>
          <button type="button" name="listil-advanced-button"
            form="not-exists"
            title="Edit multiple filters and marker colors">
            Advanced
          </button>
          <div class="listil-save-group">
            <button type="button" name="listil-save-button"
              form="not-exists"
              title="Save settings for this list">
              Save
            </button>
            <select name="listil-setting-select" form="not-exists"
              title="Active saved setting"></select>
          </div>
        </div>
      </div>
    `);
}

/** 設定セットの select を再構築する */
export function rebuildSettingSelect(
  select: HTMLSelectElement,
  filterSettingSet: Record<string, { name?: string }>,
  selectedKey: string
): void {
  select.length = 0;
  for (const key in filterSettingSet) {
    const option = document.createElement("option");
    option.value = key;
    option.text = filterSettingSet[key].name || key;
    select.appendChild(option);
  }
  select.value = selectedKey;
}
