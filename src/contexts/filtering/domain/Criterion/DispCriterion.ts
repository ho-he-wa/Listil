import { Logger } from "@/shared/infrastructure/logging/Logger";
import { CriterionInterface } from "./CriterionInterface";
import { CriterionUtility } from "./CriterionUtility";

export class DispCriterion implements CriterionInterface {
  public readonly hint;
  public readonly operator;
  public readonly value;
  private readonly hintRegExp;
  private readonly util = new CriterionUtility();

  public constructor(params: {
    hint: string;
    operator: string;
    value: string;
  }) {
    this.hint = params.hint;
    this.operator = params.operator;
    this.value = params.value;
    this.hintRegExp = DispCriterion.tryCreateRegExp(params.hint, "giu");
  }

  public static fromAtom(hint: string, operator: string, rhs: string) {
    return new this({
      hint,
      operator,
      value: rhs,
    });
  }

  public existsIn(element: HTMLElement): boolean {
    return !!this.findIn(element);
  }

  /**
   * ヒントピックのプレビュー用: 項目内でこのヒントに対応する要素（見出し＋値）を返す。
   */
  public findHintPreviewElements(element: HTMLElement): HTMLElement[] {
    const matchedDescendants = this.collectMatchedDescendants(element);
    if (matchedDescendants.length === 0) {
      if (this.isEligibleText(element)) {
        const selfText = element.textContent?.trim() ?? "";
        if (this.hintMatch(selfText)) {
          return [element];
        }
      }
      return [];
    }
    const label = matchedDescendants[0].el;
    const dt = label.closest("dt");
    if (dt instanceof HTMLElement && element.contains(dt)) {
      const result: HTMLElement[] = [dt];
      let sibling = dt.nextElementSibling;
      while (sibling) {
        const tag = sibling.tagName.toLowerCase();
        if (tag === "dt") {
          break;
        }
        if (
          tag === "dd" &&
          sibling instanceof HTMLElement &&
          this.isEligibleText(sibling)
        ) {
          result.push(sibling);
        }
        sibling = sibling.nextElementSibling;
      }
      return result;
    }
    const row = this.findFieldRow(label, element);
    if (row) {
      return [row];
    }
    return [label];
  }

  private collectMatchedDescendants(
    element: HTMLElement
  ): { text: string; el: HTMLElement }[] {
    return Array.from(element.querySelectorAll("*"))
      .filter((el) => el instanceof HTMLElement)
      .filter((el) => el.style.display !== "none") // 非表示は除外
      .filter((el) => !this.not_text_tags.includes(el.tagName.toLowerCase()))
      .map((el) => ({
        text: el.textContent?.trim() ?? "",
        el,
      }))
      .filter((item) => item.text.length >= 1 && item.text.length <= 200) // テキストなしは除外。またパフォーマンスを考慮して一定サイズ以上のテキストも除外(数値抽出の納得感も落ちるため)
      .filter((item) => this.hintMatch(item.text))
      .sort((a, b) => a.text.length - b.text.length);
  }

  public findIn(element: HTMLElement): HTMLElement | undefined {
    Logger.debug(`DispCriterion.findIn(...)`);
    if (element instanceof HTMLTableRowElement) {
      // table要素に遡り、thを検索。this.hintが部分一致するthの列順番を導出。element(=tr)のうち該当する列順番を抽出して評価する。
      const targetColIndex = this.matchedThIndex(element);
      if (targetColIndex >= 0) {
        const existsInTr = this.pickTdAt(element, targetColIndex);
        if (existsInTr) {
          return existsInTr;
        }
      }
      // thに見つからない場合は後続のtr以外と同じ処理へ
    }
    // element配下でthis.hintが部分一致する要素を抽出。その親要素を評価する。
    const matchedDescendants = this.collectMatchedDescendants(element);
    const fieldRows = new Set<HTMLElement>();
    for (const item of matchedDescendants) {
      const row = this.findFieldRow(item.el, element);
      if (row) {
        fieldRows.add(row);
      }
    }
    for (const item of matchedDescendants) {
      // 複数の欄を束ねるコンテナ（欄の行より外側や dl 全体）は、別欄の数字を拾うため評価しない
      if (this.isMultiFieldContainer(item.el, fieldRows)) {
        continue;
      }
      Logger.debug("not td", item.text);
      if (this.matchValue(item.text)) {
        Logger.debug("matched:", item.text);
        // マーカーは値の要素に付ける（テーブルのセルと揃える）。値の要素がなければ一致した要素全体。
        return this.valueElementIn(item.el) ?? item.el;
      }
    }
    // 子孫にヒントを含む要素がなければ、項目自身の直下テキストを評価する（例: <li>Cafe D Distance 1.0km</li>）
    if (matchedDescendants.length === 0 && this.isEligibleText(element)) {
      const selfText = element.textContent?.trim() ?? "";
      if (this.hintMatch(selfText) && this.matchValue(selfText)) {
        return element;
      }
    }
    // テーブル行は列経路で評価済みのため、親戚評価は行わない
    if (element instanceof HTMLTableRowElement) {
      return undefined;
    }
    return this.findRelativeMatch(
      element,
      matchedDescendants.map((item) => item.el)
    );
  }

  private isMultiFieldContainer(
    el: HTMLElement,
    fieldRows: Set<HTMLElement>
  ): boolean {
    if (el.tagName.toLowerCase() === "dl") {
      return true;
    }
    for (const row of fieldRows) {
      if (el !== row && el.contains(row)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 一致した要素の子孫のうち、値だけを持つ最も短い要素（ヒントを含む要素は除く）。
   * 例: `<div class="pair"><span>distance</span><span>2.5km</span></div>` → 2.5km の span
   */
  private valueElementIn(container: HTMLElement): HTMLElement | undefined {
    let best: HTMLElement | undefined;
    let bestLength = Number.POSITIVE_INFINITY;
    for (const el of Array.from(container.querySelectorAll<HTMLElement>("*"))) {
      if (!this.isEligibleText(el)) {
        continue;
      }
      const text = el.textContent?.trim() ?? "";
      if (this.hintMatch(text) || !this.matchValue(text)) {
        continue;
      }
      if (text.length < bestLength) {
        best = el;
        bestLength = text.length;
      }
    }
    return best;
  }

  /**
   * ラベル（ヒント要素）と値が別要素の欄を探す。
   * ラベルの親から上へ遡り、同じ型の兄弟が2つ以上ある最も上の要素を欄の行とみなす。
   * 行が見つからなければ当たらない（項目全体へは広げない）。
   */
  private findRelativeMatch(
    item: HTMLElement,
    labels: HTMLElement[]
  ): HTMLElement | undefined {
    for (const label of labels) {
      const ddMatch = this.findDefinitionValue(label, item);
      if (ddMatch) {
        return ddMatch;
      }
      const row = this.findFieldRow(label, item);
      if (!row) {
        continue;
      }
      for (const el of Array.from(row.querySelectorAll<HTMLElement>("*"))) {
        if (!this.isAfterLabel(label, el)) {
          continue;
        }
        if (!this.isEligibleText(el)) {
          continue;
        }
        if (this.matchValue(el.textContent?.trim() ?? "")) {
          return el;
        }
      }
    }
    return undefined;
  }

  /** `<dt>` ラベルに対応する後続 `<dd>`（次の `<dt>` まで）から値に一致する要素を返す */
  private findDefinitionValue(
    label: HTMLElement,
    item: HTMLElement
  ): HTMLElement | undefined {
    const dt = label.closest("dt");
    if (!dt || !item.contains(dt)) {
      return undefined;
    }
    let sibling = dt.nextElementSibling;
    while (sibling) {
      const tag = sibling.tagName.toLowerCase();
      if (tag === "dt") {
        break;
      }
      if (
        tag === "dd" &&
        sibling instanceof HTMLElement &&
        this.isEligibleText(sibling) &&
        this.matchValue(sibling.textContent?.trim() ?? "")
      ) {
        return sibling;
      }
      sibling = sibling.nextElementSibling;
    }
    return undefined;
  }

  /** ラベルから上へ遡り、同じ型の兄弟が2つ以上ある最も上の要素（項目の内側に限る） */
  private findFieldRow(
    label: HTMLElement,
    item: HTMLElement
  ): HTMLElement | undefined {
    let row: HTMLElement | undefined;
    let current: HTMLElement | null = label.parentElement;
    while (current && current !== item && item.contains(current)) {
      if (this.hasRepeatedSibling(current)) {
        row = current;
      }
      current = current.parentElement;
    }
    return row;
  }

  private hasRepeatedSibling(el: HTMLElement): boolean {
    const parent = el.parentElement;
    if (!parent) {
      return false;
    }
    const sameType = Array.from(parent.children).filter(
      (child) =>
        child.tagName === el.tagName && child.className === el.className
    );
    return sameType.length >= 2;
  }

  /** ラベルより後ろにあり、ラベル自身の子孫ではない要素 */
  private isAfterLabel(label: HTMLElement, el: HTMLElement): boolean {
    return (
      el !== label &&
      !label.contains(el) &&
      (label.compareDocumentPosition(el) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
        0
    );
  }

  /** 非表示・対象外タグ・テキスト長の条件を満たすか（子孫評価と同じ条件） */
  private isEligibleText(el: HTMLElement): boolean {
    if (el.style.display === "none") {
      return false;
    }
    if (this.not_text_tags.includes(el.tagName.toLowerCase())) {
      return false;
    }
    const length = el.textContent?.trim().length ?? 0;
    return length >= 1 && length <= 200;
  }

  private not_text_tags = [
    "style",
    "script",
    "template",
    // media
    "img",
    "audio",
    "video",
    "track",
    "source",
    // 埋め込み
    "object",
    "embed",
    "iframe",
    "canvas",
    "picture",
    "map",
    "area",
  ];

  private pickTdAt(
    tr: HTMLTableRowElement,
    targetColIndex: number
  ): HTMLTableCellElement | undefined {
    const tdList = Array.from(tr.querySelectorAll("td"));
    const targetTd = tdList[targetColIndex] ?? undefined;
    if (!targetTd) {
      return undefined;
    }
    Logger.debug("td", targetTd.textContent);
    if (!this.matchValue(targetTd.textContent?.trim() ?? "")) {
      Logger.debug("not matched:", targetTd.textContent);
      return undefined;
    }
    Logger.debug("matched:", targetTd.textContent);
    return tdList[targetColIndex];
  }

  private matchedThIndex(element: HTMLElement): number {
    if (!(element instanceof HTMLTableRowElement)) {
      return -3;
    }
    const tr = element;
    const table = tr.closest("table");
    if (!table) {
      return -2;
    }
    // theadがあれば、その最初のtrを使用。theadがない場合は、最初のtrをヘッダーとする（tbodyを除く）
    const thead = table.querySelector("thead");
    const headerRow = thead?.querySelector("tr") ?? table.querySelector("tr");
    if (!headerRow) {
      return -4;
    }
    // 3. this.hint に部分一致する列インデックスを探す
    const thList = Array.from(headerRow.querySelectorAll("th"));
    const targetColIndex = thList.findIndex((th) =>
      this.hintMatch(th.textContent)
    );
    return targetColIndex;
  }

  public matchValue(value: string): boolean {
    return this.util.match(value, this.operator, this.value);
  }

  private hintMatch(text: string | undefined) {
    if (this.hintRegExp) {
      return text?.match(this.hintRegExp) ?? false;
    }
    return text?.includes(this.hint) ?? false;
  }

  private static tryCreateRegExp(pattern: string, flags: string) {
    try {
      return new RegExp(pattern, flags);
    } catch (e) {
      if (e instanceof SyntaxError) {
        return undefined;
      }
      throw e;
    }
  }
}
