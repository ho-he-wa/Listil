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
