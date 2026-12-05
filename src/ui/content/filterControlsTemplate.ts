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
              <button type="button" name="listil-clipboard-paste"
                form="not-exists"
                class="listil-clipboard-paste"
                title="Paste from clipboard into the criteria field"
                aria-label="Paste from clipboard"></button>
              <button type="button" name="listil-selection-pick"
                form="not-exists"
                class="listil-selection-pick"
                title="Pick from page: select a range (click-word is an Options setting)"
                aria-label="Pick text from page"
                aria-pressed="false"></button>
              <span class="listil-criterion-pick-split">
                <button type="button" name="listil-criterion-hint-pick"
                  form="not-exists"
                  class="listil-criterion-hint-pick"
                  title="Label (*~): click a column header or word"
                  aria-label="Build *~ criterion from a clicked label"
                  aria-pressed="false"></button>
                <button type="button" name="listil-criterion-pick-menu"
                  form="not-exists"
                  class="listil-criterion-pick-menu-toggle"
                  title="More criterion pick modes"
                  aria-label="More criterion pick modes"
                  aria-haspopup="menu"
                  aria-expanded="false">▾</button>
                <div class="listil-criterion-pick-menu" hidden role="menu">
                  <button type="button" role="menuitem"
                    name="listil-criterion-pick-selector"
                    class="listil-criterion-pick-menu-item"
                    title="Pick an element for CSS selector (*@)">
                    Selector <code>*@</code>
                  </button>
                </div>
              </span>
              <button type="button" name="listil-use-regex"
                form="not-exists"
                class="listil-use-regex"
                title="Use regular expression"
                aria-label="Use regular expression"
                aria-pressed="false">.*</button>
              <button type="button" name="listil-invert-match"
                form="not-exists"
                class="listil-invert-match"
                title="Invert matching: target items that do not match"
                aria-label="Invert matching"
                aria-pressed="false"></button>
              ${patternCriteriaHelpHtml("basic")}
            </div>
            <span data-name="listil-pattern-error"
              class="listil-validation-error" style="display: none;">
                Invalid pattern.
            </span>
          </div>

          <div class="listil-effects-row">
            <label class="listil-effect-option"
              title="Mark matching text or matched elements">
              <input type="checkbox" name="marker"
                form="not-exists"
                class="listil-checkbox">
              Marker
            </label>
            <label class="listil-effect-option"
              title="Outline matching list items">
              <input type="checkbox" name="highlight"
                form="not-exists"
                class="listil-checkbox">
              Highlight
            </label>
            <label class="listil-effect-option"
              title="GrayOut items that match none of the filters">
              <input type="checkbox" name="grayout-others"
                form="not-exists"
                class="listil-checkbox">
              GrayOut others
            </label>
            <label class="listil-effect-option"
              title="Narrow items that match none of the filters">
              <input type="checkbox" name="narrow-others"
                form="not-exists"
                class="listil-checkbox">
              Narrow others
            </label>
            <label class="listil-effect-option"
              title="Hide items that match none of the filters">
              <input type="checkbox" name="hide-others"
                form="not-exists"
                class="listil-checkbox">
              Hide others
            </label>
          </div>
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
