import { createElementByHtml } from "@/Dom/createElementByHtml";

export function listilModal() {
  return createElementByHtml<HTMLDivElement>(/*html*/ `
      <div data-name="listil-modal" class="listil-modal listil-root">
        <div data-name="listil-modal-content" class="listil-modal-content">
          <div class="listil-modal-header">
            <h3 class="listil-modal-title">Advanced Filter Settings</h3>
            <button type="button" name="close-corner"
              class="listil-modal-close-corner"
              data-dandd-ignore="on"
              aria-label="Close">✕</button>
          </div>
          <div class="listil-modal-body" data-name="listil-modal-body">
            <div data-name="switch-setting-div"
              class="listil-switch-setting" data-dandd-ignore="on">
              <select name="setting-select"
                title="Active saved setting"></select>
              <button type="button" name="rename-setting"
                class="listil-rename-setting"
                title="Rename this setting"
                aria-label="Rename this setting"></button>
              <input name="setting-name" type="text"
                class="listil-setting-rename-input"
                hidden
                placeholder="Setting Name"
                title="Display name for this setting"
                aria-label="Display name for this setting">
              <button type="button" name="add-setting"
                title="Duplicate the current setting">Duplicate</button>
              <button type="button" name="save-settings"
                title="Save settings for this list">Save</button>
              <details class="listil-settings-more">
                <summary
                  title="More list settings actions"
                  aria-label="More list settings actions">⋯</summary>
                <div class="listil-settings-more-menu" role="menu">
                  <button type="button" name="copy-settings" role="menuitem"
                    title="Copy all profiles for this list to the clipboard as JSON">
                    Copy settings
                  </button>
                  <button type="button" name="paste-settings" role="menuitem"
                    title="Replace all profiles for this list from clipboard JSON">
                    Paste settings
                  </button>
                </div>
              </details>
            </div>
            <div data-name="listil-setting-list" class="listil-setting-list" data-dandd-ignore="on">
              <!-- Add dynamically -->
            </div>
            <div class="listil-modal-footer" data-dandd-ignore="on">
              <button name="add-filter">＋ Add Filter</button>
            </div>
          </div>
        </div>
      </div>
    `);
}
