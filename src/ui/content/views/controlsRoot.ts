import { createElementByHtml } from "@/Dom/createElementByHtml";

export function controlsRoot() {
  return createElementByHtml(/*html*/ `
      <div class="listil-root listil-dock">
        <div class="listil-toggle-button-div">
          <span class="listil-dock-label" data-name="listil-dock-label"></span>
          <button type="button" name="listil-onoff-toggle"
            form="not-exists"
            class="listil-toggle-button">
              Show Controls
          </button>
          <button type="button" name="listil-showhide-toggle"
            form="not-exists"
            class="listil-toggle-button">
              Hide List
          </button>
        </div>
        <!-- Add dynamically -->
      </div>
    `);
}
