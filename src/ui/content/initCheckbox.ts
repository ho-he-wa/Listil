/**
 * チェックボックス初期化（ControlFactory / Advanced 共通）
 */
export function initCheckbox(
  checkbox: HTMLInputElement,
  checked: boolean,
  onChange: (checked: boolean) => void
): void {
  checkbox.checked = checked;
  checkbox.addEventListener("change", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    onChange(checkbox.checked);
  });
}
