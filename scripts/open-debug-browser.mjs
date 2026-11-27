import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const demoUrl =
  process.env.LISTIL_DEMO_URL ??
  "http://127.0.0.1:5179/multi-list-dock-demo.html";

const chromeCandidates = [
  process.env.LISTIL_CHROME,
  "C:\\Program Files\\Google\\chrome_for_testing\\chrome.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  path.join(
    process.env.LOCALAPPDATA ?? "",
    "Google",
    "Chrome",
    "Application",
    "chrome.exe"
  ),
].filter(Boolean);

const chrome = chromeCandidates.find((p) => p && fs.existsSync(p));
if (!chrome) {
  console.error("Chrome / Chrome for Testing が見つからない");
  process.exit(1);
}

if (!fs.existsSync(path.join(dist, "manifest.json"))) {
  console.error("dist/manifest.json が無い。先に npm run build:all");
  process.exit(1);
}

const debugPort = process.env.LISTIL_CDP_PORT ?? "9222";
// 既存インスタンスにタブ追加だけされると --load-extension / CDP が効かないので都度ユニークにする
const userDataDir = path.join(
  os.tmpdir(),
  `listil-chrome-debug-${debugPort}-${Date.now()}`
);
fs.mkdirSync(userDataDir, { recursive: true });

const args = [
  `--user-data-dir=${userDataDir}`,
  "--no-first-run",
  "--no-default-browser-check",
  `--remote-debugging-port=${debugPort}`,
  `--disable-extensions-except=${dist}`,
  `--load-extension=${dist}`,
  demoUrl,
];

console.log("Launch:", chrome);
console.log("Extension:", dist);
console.log("CDP:", `http://127.0.0.1:${debugPort}`);
console.log("profile:", userDataDir);
console.log("URL:", demoUrl);
spawn(chrome, args, { detached: true, stdio: "ignore" }).unref();
