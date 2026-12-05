import { createElementByHtml } from "@/Dom/createElementByHtml";
import { patternCriteriaHelpHtml } from "../patternCriteriaHelp";

export function listilModalSettingEditor() {
  return createElementByHtml(/*html*/ `
      <div class="listil-setting-editor">
        <h4 data-name="setting-no" class="listil-modal-setting-no"></h4>
        <fieldset data-name="control-set" class="listil-fieldset">
          <div data-name="top-row" class="listil-top-row listil-modal-top-row">
            <div class="listil-pattern-group">
              <input name="listil-pattern-input"
                form="not-exists"
                placeholder="Enter search criteria..."
                class="listil-modal-setting-input"
                title="Keyword by default; .* for regex; *@ / *~ special queries (? for examples)">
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
              <details class="listil-includes-menu">
                <summary
                  class="listil-includes-toggle"
                  title="Also match hidden text, attributes, or form values"
                  aria-label="Additional match targets (includes)">+</summary>
                <div class="listil-includes-popover">
                  <div class="listil-includes-popover-title">Also match (includes)</div>
                  <label class="listil-includes-option"
                    title="Also match text inside hidden elements">
                    <input type="checkbox" name="include-hidden-text"
                      form="not-exists"
                      class="listil-checkbox">
                    hidden
                  </label>
                  <label class="listil-includes-option"
                    title="Also match data-*, href, and src">
                    <input type="checkbox" name="include-attributes"
                      form="not-exists"
                      class="listil-checkbox">
                    attributes
                  </label>
                  <label class="listil-includes-option"
                    title="Also match input, select, and textarea values">
                    <input type="checkbox" name="include-form-values"
                      form="not-exists"
                      class="listil-checkbox">
                    form values
                  </label>
                </div>
              </details>
              ${patternCriteriaHelpHtml("advanced")}
              <button type="button" name="remove-filter"
                class="listil-remove-filter"
                title="Remove this filter"
                aria-label="Remove this filter">
                🗑
              </button>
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
            <label class="listil-effect-option">
              <!-- Select Color -->
              <!-- Replace dynamically -->
              <input type="hidden" name="marker-color" title="Color used for matching text and special-query matches" />
            </label>
            <label class="listil-effect-option">
              <!-- Select Color -->
              <!-- Replace dynamically -->
              <input type="hidden" name="invert-marker-color" title="Color used for matching text when Invert matching is on" />
            </label>
            <label class="listil-effect-option"
              title="Outline matching list items">
              <input type="checkbox" name="highlight"
                form="not-exists"
                class="listil-checkbox">
              Highlight
            </label>
          </div>

          <div class="listil-effects-row listil-effects-row-others">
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
      </div>
    `);
}


