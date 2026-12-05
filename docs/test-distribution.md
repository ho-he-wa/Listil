# テスト配布

Chrome / Edge のテスターに、拡張機能を zip で渡して手動で読み込んでもらう手順です。ストアは使いません。

## 1. zip を作る

```bash
npm run package
```

- `npm run build:all` を実行したあと、`release/listil-<version>.zip` を作ります。`<version>` は `public/manifest.json` の `version` です。
- 実行前に `dist/` を削除して作り直します。`vite.config.ts` は `emptyOutDir: false` のため、削除しないと古いビルドが残ります。`npm run dev`（watch）を動かしている間は実行しないでください。
- zip の直下に `manifest.json` が来るので、展開したフォルダをそのまま読み込めます。
- zip には `*.map`（ソースマップ）も入ります。
- `release/` は git 管理外です（`.gitignore`）。

## 2. テスターへの案内

テスターには次の手順を伝えます。

1. zip を任意の場所に展開します。展開したフォルダは、読み込んだあとも削除しないでください。
2. Chrome は `chrome://extensions`、Edge は `edge://extensions` を開きます。
3. 「デベロッパー モード」を ON にします。
4. 「パッケージ化されていない拡張機能を読み込む」を押し、展開したフォルダを選びます。

## 3. 更新を配るとき

1. `public/manifest.json` の `version` を上げます。
2. `npm run package` で zip を作り直します。
3. テスターは次のどちらかで取り込みます。
   - 同じフォルダに新しい zip を上書き展開し、拡張機能ページで「再読み込み」を押す。
   - 新しいフォルダに展開し、拡張機能を読み込み直す。古いフォルダは消す。

## 注意

- `.crx` ファイルをドラッグして入れる方法は使えません。Chrome も Edge も、ストア以外からの追加を拒否します。
- デベロッパー モードの警告が出続けます。
- 自動更新はありません。更新のたびに配り直します。
- 展開したフォルダを消すと、拡張機能は動かなくなります。

## 関連

- 利用者向けの概要・最短インストール手順: [../README.md](../README.md)
- 利用者向け機能リファレンス: [reference.md](./reference.md)
- 開発者向けのビルド・検証・デバッグ: [development.md](./development.md)
- ストアで非公開配布する場合の検討事項は、このドキュメントの対象外です。必要になった時点で別途整理します。
