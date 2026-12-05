# Listil

Chrome 拡張（Manifest V3）。Web ページ上のリスト（`ul` / `ol` / `table` / 疑似リスト）に対して、正規表現または特殊条件でマッチし、ハイライト・マーカー・グレーアウト・高さ制限・非表示を適用します。

## 必要条件

- Node.js 18+
- npm

## セットアップ

```bash
npm install
```

## ビルド

ポップアップ／background／dashboard と content script は Vite 設定が分かれています。拡張として読み込むときは両方ビルドしてください。

```bash
npm run build:all
```

成果物は `dist/` に出力されます（`public/manifest.json` などもコピーされます）。

開発中のウォッチビルド:

```bash
npm run dev
```

## Chrome への読み込み

1. `npm run build:all`
2. Chrome で `chrome://extensions`
3. 「デベロッパーモード」を ON
4. 「パッケージ化されていない拡張機能を読み込む」で `dist/` を選択

テスターに zip で配る場合は `npm run package` で `release/` に zip を作ります。手順は [docs/test-distribution.md](docs/test-distribution.md) を参照してください。

デバッグ用に Chrome for Testing を使う場合は、`.vscode/launch.json` の `Launch Chrome with Extension` を参照してください（`runtimeExecutable` は環境に合わせて変更）。

## 検証コマンド

```bash
npm run typecheck
npm test
npm run lint
npm run build:all
```

## 入れ子の扱い

リストやテーブルの中に、別のリストやテーブルがある場合の動作です。

- 内側も独立した対象になります。内側の要素が 10 件以上あれば、内側だけを絞り込めます。
- 外側の判定には内側の文字も含まれます。内側のどれかに一致すると、外側の項目（行）も一致します。
- 内側の要素が 10 件未満のときは、独立した対象になりません。外側の項目の一部として扱われます。

注意:

- 外側テーブルの列を指す特殊条件（`*~列名 ...`）は、各行の直下セルだけで列位置を決めます。内側テーブルのセルにはずれません。
- 通常キーワードの強調は、一致した文字の位置に付きます。外側の行が内側の文字で一致した場合、強調は内側のセルに付きます。

検証用フィクスチャは `e2e/fixtures/nested-check.html` です。

## 特殊検索（概要）

条件欄が `*` で始まるとき、特殊検索です。詳細な例は拡張 UI の Advanced `?` を参照してください。

- `*~ヒント 演算子 値` — 画面上のラベル／列見出しから値を照合（例: `*~Distance <= 2.5km`）
- `*@セレクタ extract 演算子 値` — CSS セレクタで要素を選び text / value / attr を照合（例: `*@span.price text <= 100`）
- 演算子: `=` `*=` `!=` `<` `<=` `>` `>=` `in (…)` `between (lo, hi)`（閉区間）
- 比較できる値: 数値と単位（同次元のみ）、日付・時刻・日時（同種のみ。相対表記やタイムゾーン付きは非対応）

日付・時刻の確認用フィクスチャは `e2e/fixtures/temporal-check.html` です。

## ドキュメント

設計・バックログはリポジトリ内の `.note/`（ローカル用）を参照。
