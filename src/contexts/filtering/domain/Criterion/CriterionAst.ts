/** 値の取り出し方 */
export type ExtractSpec =
  | { kind: "text" }
  | { kind: "value" }
  | { kind: "attr"; name: string };

/** 単一条件 atom（将来の AND/OR 式の葉） */
export type QueryAtom = {
  type: "query";
  selector: string;
  extract: ExtractSpec;
  operator: string;
  rhs: string;
};

export type DispAtom = {
  type: "disp";
  hint: string;
  operator: string;
  rhs: string;
};

export type CriterionAtom = QueryAtom | DispAtom;

/** 式。今は atom のみ。将来 and/or/group を足す */
export type CriterionExpr = {
  type: "atom";
  atom: CriterionAtom;
};
