type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isFormControl(el: Element): el is FormControl {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  );
}

/**
 * 指定要素配下の有効なフォーム要素を抽出する
 *
 * - ルート自身がフォーム要素なら含める
 * - name/id が無い要素も匿名キーで含める（値マッチ用）
 * - 同名がある場合は1つのみ抽出
 */
export function extractValidFormElements(
  root: Element,
  withDisabled: boolean = false
): Map<string, FormControl> {
  const collected: FormControl[] = [];
  if (isFormControl(root)) {
    collected.push(root);
  }
  root.querySelectorAll<HTMLElement>("input, select, textarea").forEach((el) => {
    if (isFormControl(el)) {
      collected.push(el);
    }
  });

  const result = new Map<string, FormControl>();
  let anonIndex = 0;
  collected.forEach((el) => {
    if (!withDisabled && el.disabled) {
      return;
    }
    if (
      el instanceof HTMLInputElement &&
      (el.type === "checkbox" || el.type === "radio") &&
      !el.checked
    ) {
      return;
    }
    const key = el.name || el.id || `__anon_${anonIndex++}`;
    if (!result.has(key)) {
      result.set(key, el);
    }
  });
  return result;
}
