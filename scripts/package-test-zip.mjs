// テスター配布用の zip を作る（展開したフォルダを「パッケージ化されていない拡張機能を読み込む」で選ぶ想定）
// 出力: release/listil-<manifest の version>.zip。zip の直下に manifest.json が来る。
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const releaseDir = path.join(root, "release");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", cwd: root, ...options });
  if (result.status !== 0) {
    console.error(`失敗: ${command} ${args.join(" ")}`);
    process.exit(result.status ?? 1);
  }
}

// vite.config.ts は emptyOutDir: false のため、古いビルドの残りを zip に入れないよう作り直す
fs.rmSync(dist, { recursive: true, force: true });
// npm run 経由で起動されたときは npm_execpath が入るので、shell を介さず npm を呼べる
run(process.execPath, [process.env.npm_execpath, "run", "build:all"]);

const manifest = JSON.parse(fs.readFileSync(path.join(dist, "manifest.json"), "utf8"));
fs.mkdirSync(releaseDir, { recursive: true });
const zipPath = path.join(releaseDir, `listil-${manifest.version}.zip`);
fs.rmSync(zipPath, { force: true });

if (process.platform === "win32") {
  run("powershell", [
    "-NoProfile",
    "-Command",
    `Compress-Archive -Path '${path.join(dist, "*")}' -DestinationPath '${zipPath}' -Force`,
  ]);
} else {
  // zip コマンドで dist の中身をルートに入れる
  run("zip", ["-r", "-q", zipPath, "."], { cwd: dist });
}

console.log(`作成: ${path.relative(root, zipPath)}`);
