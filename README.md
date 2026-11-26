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

デバッグ用に Chrome for Testing を使う場合は、`.vscode/launch.json` の `Launch Chrome with Extension` を参照してください（`runtimeExecutable` は環境に合わせて変更）。

## 検証コマンド

```bash
npm run typecheck
npm test
npm run lint
npm run build:all
```

## ドキュメント

設計・バックログはリポジトリ内の `.note/`（ローカル用）を参照。
