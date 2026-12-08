import { isCriterionHintPickActive } from "./criterionHintPick";
import { isCriterionSelectorPickActive } from "./criterionSelectorPick";
import { isSelectionPickModeActive } from "./selectionPickMode";

/** 文字列選択 / *~ / *@ のいずれかのピック中（リスト切替ロック用） */
export function isListilPickSessionActive(): boolean {
  return (
    isSelectionPickModeActive() ||
    isCriterionHintPickActive() ||
    isCriterionSelectorPickActive()
  );
}
