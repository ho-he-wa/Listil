import {
  FilterSettingInterface,
  FilterSettingSet,
  SerializedFilterSettingInterface,
} from "./FilterSetting";

/**
 * 衝突時に使う一意キーを生成する。
 * Date.now() だけだと同一ミリ秒の複数衝突で上書きしうるため連番を付与する。
 */
function uniqueSettingKey(
  result: FilterSettingSet<unknown>,
  seq: number
): string {
  let candidate = `setting_${Date.now()}_${seq}`;
  let n = 0;
  while (candidate in result) {
    candidate = `setting_${Date.now()}_${seq}_${n++}`;
  }
  return candidate;
}

/**
 * フィルタ設定セットをマージする
 */
export function mergeFilterSettingSet<
  T extends FilterSettingInterface | SerializedFilterSettingInterface,
>(
  baseSet: FilterSettingSet<T>,
  overrideSet: Partial<FilterSettingSet<T>>
): FilterSettingSet<T> {
  const result: FilterSettingSet<T> = { ...baseSet };
  let collisionSeq = 0;

  for (const key of Object.keys(overrideSet)) {
    if (baseSet == null) {
      continue;
    }
    if (key in baseSet) {
      // NOTE : マージするとフィルタ設定が混ざってしまうので意図しないフィルタ設定となってしまう
      // キーが同じフィルタ設定セットがあるならば別のキーにしてコピー
      const uniqueKey = uniqueSettingKey(result, collisionSeq++);
      result[uniqueKey] = overrideSet[key]!;
      continue;
    }
    // overrideSet側にのみあるならば単純にコピー
    result[key] = overrideSet[key]!;
  }

  return result;
}
