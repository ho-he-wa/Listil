export type DragAndDropOptions = {
  /** false ならドラッグ開始しない（状態ゲート用） */
  shouldStart?: (e: MouseEvent) => boolean;
  /** ignore 判定のあと、位置計算の前 */
  onDragStart?: (e: MouseEvent) => void;
  /**
   * 位置の持ち方。right-bottom は開閉で右下を固定したいドック向け。
   * 省略時は left-top。
   */
  anchor?: "left-top" | "right-bottom";
};

/**
 * ドラッグ・アンド・ドロップ
 * @param dAndDElement ドラッグ・アンド・ドロップの対象
 */
export function dragAndDrop(
  dAndDElement: HTMLElement,
  options: DragAndDropOptions = {}
) {
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;
  let applied = false;
  const anchor = options.anchor ?? "left-top";

  const onMouseDown = (e: MouseEvent) => {
    // ドラッグ・アンド・ドロップ抑制要素配下であれば何もしない
    const ignoreElements = Array.from(
      dAndDElement.querySelectorAll('[data-dandd-ignore="on"]')
    );
    if (
      e.target instanceof Node &&
      ignoreElements.some((ignore) => ignore.contains(e.target as Node))
    ) {
      return;
    }
    if (options.shouldStart && !options.shouldStart(e)) {
      return;
    }

    options.onDragStart?.(e);

    isDragging = true;
    dAndDElement.style.cursor = "grabbing";

    // NOTE : getBoundingClientRect() ... offsetLeft参照の代わり。スタイルやレイアウトの影響を受けにくく、より正確な位置を取得できる
    const rect = dAndDElement.getBoundingClientRect();
    if (anchor === "right-bottom") {
      offsetX = rect.right - e.clientX;
      offsetY = rect.bottom - e.clientY;
    } else {
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
    }
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    if (anchor === "right-bottom") {
      dAndDElement.style.right = `${window.innerWidth - e.clientX - offsetX}px`;
      dAndDElement.style.bottom = `${window.innerHeight - e.clientY - offsetY}px`;
    } else {
      dAndDElement.style.left = `${e.clientX - offsetX}px`;
      dAndDElement.style.top = `${e.clientY - offsetY}px`;
    }
  };

  const onMouseUp = () => {
    isDragging = false;
    dAndDElement.style.cursor = "grab";
  };

  return {
    /** 適用 */
    apply: () => {
      if (applied) {
        return;
      }
      // ドラッグ開始は対象要素に設定
      dAndDElement.addEventListener("mousedown", onMouseDown);
      // ドラッグ中・終了はドキュメント全体で検知（ドラッグ中にカーソルが外に出ても検出可能）
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
      // 初期カーソルを設定
      dAndDElement.style.cursor ||= "grab";
      applied = true;
    },
    /** 解除（remount 前に呼ぶ） */
    dispose: () => {
      if (!applied) {
        return;
      }
      dAndDElement.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      isDragging = false;
      applied = false;
    },
  };
}
