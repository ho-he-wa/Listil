/**
 * Listil 自身の DOM 書き込み中は MutationObserver を無視するための抑制カウンタ。
 */
let suppressDepth = 0;

export function isListDomObserverSuppressed(): boolean {
  return suppressDepth > 0;
}

export function runIgnoringListDomObserver<T>(fn: () => T): T {
  suppressDepth += 1;
  try {
    return fn();
  } finally {
    suppressDepth -= 1;
  }
}

export async function runIgnoringListDomObserverAsync<T>(
  fn: () => Promise<T>
): Promise<T> {
  suppressDepth += 1;
  try {
    return await fn();
  } finally {
    suppressDepth -= 1;
  }
}
