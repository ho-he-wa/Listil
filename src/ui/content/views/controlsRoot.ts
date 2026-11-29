import { createElementByHtml } from "@/Dom/createElementByHtml";

export function controlsRoot() {
  return createElementByHtml(/*html*/ `
      <div class="listil-root listil-dock">
        <div class="listil-toggle-button-div">
          <span class="listil-dock-label" data-name="listil-dock-label"></span>
          <button type="button" name="listil-onoff-toggle"
            form="not-exists"
            class="listil-toggle-button"
            title="Show or hide filter controls">
              Show Controls
          </button>
        </div>
        <!-- Add dynamically -->
      </div>
    `);
}
