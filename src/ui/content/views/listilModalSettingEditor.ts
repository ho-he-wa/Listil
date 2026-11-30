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
              ${patternCriteriaHelpHtml("advanced")}
            </div>
            <span data-name="listil-pattern-error"
              class="listil-validation-error" style="display: none;">
                Invalid pattern.
            </span>
            <label class="listil-modal-invert-label"
              title="Show items that do not match the criteria">
              <input type="checkbox" name="invert-matching"
                form="not-exists"
                class="listil-checkbox">
              invert matching
            </label>
          </div>
          <div class="listil-includes-row"
            title="Also match beyond visible text (regex only; special queries ignore these)">
            <span class="listil-includes-label">includes</span>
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

          <label style="margin-right:8px;"
            title="Mark matching text or matched elements">
            <input type="checkbox" name="marker"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Marker
          </label>
          <label style="margin-right:8px;">
            <!-- Select Color -->
            <!-- Replace dynamically -->
            <input type="hidden" name="marker-color" title="Color used for matching text and special-query matches" />
          </label>
          <label style="margin-right:8px;">
            <!-- Select Color -->
            <!-- Replace dynamically -->
            <input type="hidden" name="invert-marker-color" title="Color used for non-matching text and special-query matches" />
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
          <button name="remove-filter" title="Remove this filter">
            🗑
          </button>
        </fieldset>
      </div>
    `);
}


