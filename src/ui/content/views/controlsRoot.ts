import { createElementByHtml } from "@/Dom/createElementByHtml";

export function controlsRoot() {
  return createElementByHtml(/*html*/ `
      <div class="listil-root listil-dock">
        <div class="listil-toggle-button-div">
          <button type="button" name="listil-onoff-toggle"
            form="not-exists"
            class="listil-controls-toggle"
            data-dandd-ignore="on"
            title="Show or hide filter controls"
            aria-label="Show Controls"></button>
          <span class="listil-dock-label" data-name="listil-dock-label"
            title="Drag to move the dock (collapsed). Expanding resets to the default corner."></span>
          <button type="button" name="listil-hide-dock"
            class="listil-dock-hide"
            data-dandd-ignore="on"
            title="Hide the dock until this page is reloaded. Show it again from the Listil popup."
            aria-label="Hide dock">Hide</button>
        </div>
        <!-- Add dynamically -->
      </div>
    `);
}
