/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "./CriterionFactory";
import { DispCriterion } from "./DispCriterion";

describe("DispCriterion の現行挙動（特性テスト）", () => {
  const factory = new CriterionFactory();

  it("ヒントと値が同じ要素にあれば、その要素を返す", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>事業所名：商事</div>`;
    const c = factory.create("*~事業所名 *= 商事");
    expect(c.findIn(root)?.textContent).toBe("事業所名：商事");
  });

  it("子孫のうちヒントを含み値に合う要素のうち、値だけを持つ要素を返す（マーカーはテーブルのセルと同じく値に付く）", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div class="field"><span class="l">職種</span><span class="v">旅館</span></div>`;
    const c = factory.create("*~職種 *= 旅館");
    expect(c.findIn(root)).toBe(root.querySelector(".v"));
  });

  it("ラベルと値が分かれた div の組では、値の要素を返す（行全体は返さない）", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="pair"><span class="key">distance</span><span class="val">2.0km</span></div>
      <div class="pair"><span class="key">distance</span><span class="val">2.5km</span></div>
    `;
    const c = factory.create("*~distance = 2.5km");
    expect(c.findIn(root)).toBe(root.querySelectorAll(".val")[1]);
  });

  it("値が子要素に分かれていなければ、一致した要素全体を返す", () => {
    const root = document.createElement("div");
    root.innerHTML = `<li>Distance 2.5km</li>`;
    const c = factory.create("*~distance *= 2.5km");
    expect(c.findIn(root)).toBe(root.querySelector("li"));
  });

  it("ラベルと値が別の欄にある場合は当たらない（別欄ガード）", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="field"><span>職種</span><span>-</span></div>
      <div class="field"><span>承認</span><span>旅館</span></div>
    `;
    const c = factory.create("*~職種 = 旅館");
    expect(c.findIn(root)).toBeUndefined();
  });

  it("ヒントを含んでも値に合わなければ undefined", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>価格 120円</div>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(root)).toBeUndefined();
  });

  it("display:none の要素自身は候補から外れるが、親のテキストには含まれて当たる（現行）", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div><span style="display:none">価格 80円</span></div>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(root)).toBe(root.querySelector("div"));
  });

  it("ヒントは大文字小文字を区別しない", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>Price 80</div>`;
    const c = factory.create("*~price *= 80");
    expect(c.findIn(root)?.textContent).toBe("Price 80");
  });

  describe("カード型（ラベルと値が別要素）の親戚評価", () => {
    const field = (label: string, value: string) =>
      `<div class="field"><span class="field-label">${label}</span><span class="field-val">${value}</span></div>`;

    it("同じ欄のラベルに対する値を返す（兄弟）", () => {
      const root = document.createElement("div");
      root.innerHTML = field("職種", "旅館") + field("賃金", "1,300円");
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)).toBe(root.querySelector(".field-val"));
    });

    it("別の欄の値には当たらない（承認の旅館に職種で当たらない）", () => {
      const root = document.createElement("div");
      root.innerHTML = `
        <div class="field"><span class="field-label">職種</span><span class="field-val">-</span></div>
        <div class="field"><span class="field-label">承認</span><span class="field-val">旅館</span></div>
      `;
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)).toBeUndefined();
    });

    it("値のない欄は、別の欄の同じ値に当たらない", () => {
      const root = document.createElement("div");
      root.innerHTML = `
        <div class="field"><span class="field-label">職種</span></div>
        <div class="field"><span class="field-label">承認</span><span class="field-val">旅館</span></div>
      `;
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)).toBeUndefined();
    });

    it("ラベルが一段深く包まれていても値に届く", () => {
      const root = document.createElement("div");
      root.innerHTML = `
        <div class="field"><div><span class="field-label">職種</span></div><div><span class="field-val">旅館</span></div></div>
        <div class="field"><div><span class="field-label">賃金</span></div><div><span class="field-val">1,300円</span></div></div>
      `;
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)?.textContent).toBe("旅館");
    });

    it("欄の中にバッジがあっても値に届く", () => {
      const root = document.createElement("div");
      root.innerHTML = `
        <div class="field"><span class="field-label">職種</span><span class="badge">新</span><span class="field-val">旅館</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">1,300円</span></div>
      `;
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)?.textContent).toBe("旅館");
    });

    it("数値比較でも別の欄の値には当たらない", () => {
      const root = document.createElement("div");
      root.innerHTML = field("賃金", "120円") + field("在庫", "80円");
      const c = factory.create("*~賃金 <= 100円");
      expect(c.findIn(root)).toBeUndefined();
    });

    it("欄が1つだけで同じ型の繰り返しがなければ当たらない（従来どおり）", () => {
      const root = document.createElement("div");
      root.innerHTML = field("職種", "旅館");
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(root)).toBeUndefined();
    });

    it("繰り返しのないラベルと値の組は、通常のリストの項目でも当たらない（従来どおり）", () => {
      const ul = document.createElement("ul");
      ul.innerHTML = `<li><div><span>職種</span><span>旅館</span></div></li>`;
      const li = ul.querySelector("li") as HTMLElement;
      const c = factory.create("*~職種 = 旅館");
      expect(c.findIn(li)).toBeUndefined();
    });

    it("同じ欄に候補が複数あれば、ラベルより前は除き、ラベルの後ろの最初を返す", () => {
      const root = document.createElement("div");
      root.innerHTML = `
        <div class="field"><span>販売中</span><span class="field-label">状態</span><span>販売中</span><span>在庫なし</span></div>
        <div class="field"><span class="field-label">在庫</span><span>在庫あり</span></div>
      `;
      const spans = root.querySelectorAll<HTMLElement>(".field > span");
      const c = factory.create("*~状態 = 販売中");
      expect(c.findIn(root)).toBe(spans[2]);
    });
  });

  describe("findHintPreviewElements（ヒントピックのプレビュー対象）", () => {
    it("li の span にラベルと値が同居していれば、その span を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `<li><span>Cafe A</span> <span>Distance 2.0km</span></li>`;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("distance", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([
        li.querySelectorAll("span")[1],
      ]);
    });

    it("li 直下テキストのみ（子要素なし）なら li 自身を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `<li>Cafe D Distance 1.0km</li>`;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("distance", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([li]);
    });

    it("カード型では、ヒントに一致する欄の行（.field: 見出し＋値）を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `
        <li class="card">
          <div class="card-body">
            <div class="field"><span class="field-label">職種</span><span class="field-val">旅館</span></div>
            <div class="field"><span class="field-label">求人数</span><span class="field-val">3名</span></div>
          </div>
        </li>
      `;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("求人数", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([
        li.querySelectorAll(".field")[1],
      ]);
    });

    it("div の組（.pair）では、ヒントに一致する .pair（キー＋値）を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `
        <li>
          <div class="pair"><div class="key">name</div><div class="val">Shop 1</div></div>
          <div class="pair"><div class="key">distance</div><div class="val">2.0km</div></div>
        </li>
      `;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("distance", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([
        li.querySelectorAll(".pair")[1],
      ]);
    });

    it("dl では、ヒントに一致する dt と次の dt までの dd を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `
        <li>
          <dl>
            <dt>name</dt><dd>Shop 1</dd>
            <dt>distance</dt><dd>2.0km</dd>
          </dl>
        </li>
      `;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("distance", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([
        li.querySelectorAll("dt")[1],
        li.querySelectorAll("dd")[1],
      ]);
    });

    it("ヒントに一致しない項目では空配列を返す", () => {
      const host = document.createElement("ul");
      host.innerHTML = `<li><span>Cafe J</span> <span>No match here</span></li>`;
      const li = host.querySelector("li") as HTMLElement;
      const c = DispCriterion.fromAtom("distance", "*=", "");
      expect(c.findHintPreviewElements(li)).toEqual([]);
    });
  });

  describe("カード・dl・直下テキストでの数値比較（回帰テスト）", () => {
    function card(jobCount: string, wage: string): HTMLElement {
      const host = document.createElement("div");
      host.innerHTML = `
        <li class="card">
          <div class="card-body">
            <div class="field"><span class="field-label">職種</span><span class="field-val">旅館</span></div>
            <div class="field"><span class="field-label">賃金</span><span class="field-val">${wage}</span></div>
            <div class="field"><span class="field-label">求人数</span><span class="field-val">${jobCount}</span></div>
          </div>
        </li>
      `;
      return host.querySelector("li") as HTMLElement;
    }

    function dlShop(name: string, distance: string): HTMLElement {
      const host = document.createElement("div");
      host.innerHTML = `
        <li>
          <dl>
            <dt>name</dt><dd>${name}</dd>
            <dt>distance</dt><dd>${distance}</dd>
          </dl>
        </li>
      `;
      return host.querySelector("li") as HTMLElement;
    }

    it("カード: 求人数 1名 の項目は、賃金 1,300円 に引かれて *~求人数 >= 3 に当たらない", () => {
      const item = card("1名", "1,300円");
      expect(DispCriterion.fromAtom("求人数", ">=", "3").findIn(item)).toBeUndefined();
    });

    it("カード: 求人数 5名 の項目は当たり、マーカーは求人数の値の要素に付く", () => {
      const item = card("5名", "1,300円");
      const found = DispCriterion.fromAtom("求人数", ">=", "3").findIn(item);
      expect(found?.classList.contains("field-val")).toBe(true);
      expect(found?.textContent).toBe("5名");
    });

    it("dl: 距離 3.0km の店は、name の Shop 2 に引かれて *~distance <= 2.5km に当たらない", () => {
      const item = dlShop("Shop 2", "3.0km");
      expect(DispCriterion.fromAtom("distance", "<=", "2.5km").findIn(item)).toBeUndefined();
    });

    it("dl: 距離 2.0km / 1.0km の店は *~distance <= 2.5km に当たる", () => {
      expect(
        DispCriterion.fromAtom("distance", "<=", "2.5km").findIn(dlShop("Shop 2", "2.0km"))
      ).toBeDefined();
      expect(
        DispCriterion.fromAtom("distance", "<=", "2.5km").findIn(dlShop("Shop 3", "1.0km"))
      ).toBeDefined();
    });

    it("直下テキストに値がある li も *~distance <= 2.5km に当たる", () => {
      const host = document.createElement("div");
      host.innerHTML = "<li>Cafe D Distance 1.0km</li>";
      const item = host.querySelector("li") as HTMLElement;
      expect(DispCriterion.fromAtom("distance", "<=", "2.5km").findIn(item)).toBeDefined();
    });

    it("入れ子テーブルで外側テーブルの列位置が内側テーブルの td にずれない", () => {
      const host = document.createElement("div");
      host.innerHTML = `
        <table id="outer">
          <thead>
            <tr><th>詳細</th><th>価格</th></tr>
          </thead>
          <tbody>
            <tr id="row1">
              <td>
                <table id="inner">
                  <tbody><tr><td>999</td><td>888</td></tr></tbody>
                </table>
              </td>
              <td id="outer-price">500</td>
            </tr>
          </tbody>
        </table>
      `;
      const row = host.querySelector("#row1") as HTMLElement;
      const found = DispCriterion.fromAtom("価格", "=", "500").findIn(row);
      expect(found?.id).toBe("outer-price");
    });

    it("thead 内の td も見出しセルとして認識する", () => {
      const host = document.createElement("div");
      host.innerHTML = `
        <table>
          <thead>
            <tr><td>名前</td><td>価格</td></tr>
          </thead>
          <tbody>
            <tr id="row1"><td>りんご</td><td id="price-td">300</td></tr>
          </tbody>
        </table>
      `;
      const row = host.querySelector("#row1") as HTMLElement;
      const found = DispCriterion.fromAtom("価格", "<=", "500").findIn(row);
      expect(found?.id).toBe("price-td");
    });
  });

  describe("日付比較（*~ 欄型・結合テキスト）", () => {
    const fieldItem = (date: string) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div class="field"><span class="field-label">公開日</span><span class="field-val">${date}</span></div>
        <div class="field"><span class="field-label">名称</span><span class="field-val">X</span></div>`;
      return li;
    };

    it("欄の値要素だけで暦日比較する", () => {
      const c = factory.create("*~公開日 <= 2024-06-01");
      expect(c.findIn(fieldItem("2024-01-15"))?.textContent).toBe("2024-01-15");
      expect(c.findIn(fieldItem("2024-06-01"))?.textContent).toBe("2024-06-01");
      expect(c.findIn(fieldItem("2024年4月1日"))?.textContent).toBe(
        "2024年4月1日"
      );
      expect(c.findIn(fieldItem("2024-07-15"))).toBeUndefined();
    });

    it("ヒントと日付が同一テキストでも年だけの数値比較に落とさない", () => {
      const root = document.createElement("div");
      root.innerHTML = `<div>公開日 2024-07-15</div>`;
      const c = factory.create("*~公開日 <= 2024-06-01");
      expect(c.findIn(root)).toBeUndefined();
    });

    it("between で欄の日付帯に当たる／外れを分ける", () => {
      const c = factory.create(
        "*~公開日 between (2024-01-01, 2024-06-01)"
      );
      expect(c.findIn(fieldItem("2024-03-15"))?.textContent).toBe("2024-03-15");
      expect(c.findIn(fieldItem("2024-01-01"))?.textContent).toBe("2024-01-01");
      expect(c.findIn(fieldItem("2024-06-01"))?.textContent).toBe("2024-06-01");
      expect(c.findIn(fieldItem("2024-07-15"))).toBeUndefined();
    });
  });
});
