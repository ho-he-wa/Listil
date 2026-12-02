import { createElementByHtml } from "@/Dom/createElementByHtml";

export function controlsRoot() {
  return createElementByHtml(/*html*/ `
      <div class="listil-root listil-dock">
        <div class="listil-toggle-button-div">
          <button type="button" name="listil-onoff-toggle"
            form="not-exists"
            class="listil-controls-toggle"
            title="Show or hide filter controls"
            aria-label="Show Controls"></button>
          <span class="listil-dock-label" data-name="listil-dock-label"></span>
        </div>
        <!-- Add dynamically -->
      </div>
    `);
}
