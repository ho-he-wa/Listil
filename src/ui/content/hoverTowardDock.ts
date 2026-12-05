export type Point = { x: number; y: number };

/** 手ブレとみなす移動量の下限（これ未満は向き判定しない） */
export const HOVER_MOVE_NOISE_PX = 4;

/**
 * prev→curr の移動が target に近づく向きか。
 * 移動量が noisePx 未満なら false（ノイズ）。
 */
export function isMoveTowardPoint(
  prev: Point,
  curr: Point,
  target: Point,
  noisePx: number = HOVER_MOVE_NOISE_PX
): boolean {
  const moveX = curr.x - prev.x;
  const moveY = curr.y - prev.y;
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen < noisePx) {
    return false;
  }

  const toX = target.x - curr.x;
  const toY = target.y - curr.y;
  const toLen = Math.hypot(toX, toY);
  if (toLen < noisePx) {
    // すでに目標付近：これ以上の「向かう」移動は目標上とみなす
    return true;
  }

  // 移動ベクトルと目標方向の内積が正なら近づく成分あり
  return moveX * toX + moveY * toY > 0;
}
