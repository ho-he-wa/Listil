# 開発者向け

Listil をビルド・検証・拡張として読み込むための手順です。利用者向けの概要は [README.md](../README.md)、機能一覧は [reference.md](./reference.md) を参照してください。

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

テスターに zip で配る場合は `npm run package` で `release/` に zip を作ります。手順は [test-distribution.md](./test-distribution.md) を参照してください。

## 検証コマンド

```bash
npm run typecheck
npm test
npm run lint
npm run build:all
```

## デバッグ起動

デバッグ用に Chrome for Testing を使う場合は、`.vscode/launch.json` の `Launch Chrome with Extension` を参照してください（`runtimeExecutable` は環境に合わせて変更）。

簡易起動は `npm run dev:browser` です。事前に次が必要です。

1. `npm run build:all`
2. フィクスチャ用 HTTP サーバ（例: `e2e/fixtures` を `http://127.0.0.1:5180/` で配信）
3. 必要なら `LISTIL_DEMO_URL` で初期 URL を指定（例: `http://127.0.0.1:5180/criterion-check.html`。未指定時の既定 URL はリポジトリ同梱のフィクスチャではないので、手元で配信している URL を渡す）

CDP は既定で `http://127.0.0.1:9222` です。E2E ヘルパは `e2e/lib/cdp.mjs` にあります。

### 主要フィクスチャ

| ファイル | 用途 |
|---|---|
| `e2e/fixtures/criterion-check.html` | キーワード／`*~` 条件・カード／テーブルの確認 |
| `e2e/fixtures/nested-check.html` | 入れ子リスト／テーブルの扱い |
| `e2e/fixtures/temporal-check.html` | 日付・時刻・日時の比較 |
| `e2e/fixtures/aria-check.html` | ARIA 系の一覧検出 |

## 入れ子の扱い

リストやテーブルの中に、別のリストやテーブルがある場合の動作です。

- 内側も独立した対象になります。内側の要素が 10 件以上あれば、内側だけを絞り込めます。
- 外側の判定には内側の文字も含まれます。内側のどれかに一致すると、外側の項目（行）も一致します。
- 内側の要素が 10 件未満のときは、独立した対象になりません。外側の項目の一部として扱われます。

注意:

- 外側テーブルの列を指す特殊条件（`*~列名 ...`）は、各行の直下セルだけで列位置を決めます。内側テーブルのセルにはずれません。
- 通常キーワードの強調は、一致した文字の位置に付きます。外側の行が内側の文字で一致した場合、強調は内側のセルに付きます。

検証用フィクスチャは `e2e/fixtures/nested-check.html` です。

## 特殊検索（開発メモ）

条件欄が `*` で始まるとき、特殊検索です。形と意味は [reference.md](./reference.md)、具体例は拡張 UI の Advanced `?` を参照してください。

日付・時刻の確認用フィクスチャは `e2e/fixtures/temporal-check.html` です。

## 関連

- 利用者向け README: [../README.md](../README.md)
- 利用者向け機能リファレンス: [reference.md](./reference.md)
- テスト配布（zip）: [test-distribution.md](./test-distribution.md)
