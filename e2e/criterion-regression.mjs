/**
 * 特殊条件（*~ / *@）の実画面退行テスト。
 *
 * 使い方（前提: npm run build:all 済み、npm run dev:browser でデバッグブラウザ起動済み）:
 *   npm run test:e2e
 *   node e2e/criterion-regression.mjs --no-reload   （拡張の再読み込みを省く）
 *
 * フィクスチャ（既定は e2e/fixtures/criterion-check.html、ケースごとに fixture で指定。
 * ARIA ロールの実質リストは e2e/fixtures/aria-check.html）の各リストに、人が入力するのと同じ手順
 * （ヒントを含む条件を入力して Enter）で条件を入れ、マーカーの付いた項目を期待値と照合する。
 * 期待値はフィクスチャのデータから導いたもの。known: true は既知の不具合（修正まで失敗のまま残す）。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPage, reloadExtension, sleep } from "./lib/cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const fixtureDir = path.join(here, "fixtures");
const FIXTURE_PORT = 5180;
const FIXTURE_URL = (fixture) =>
  `http://127.0.0.1:${FIXTURE_PORT}/${fixture}`;
const INPUT = `[name="listil-pattern-input"]`;

// 1始まりの項目番号で期待値を書く。fixture 省略時は criterion-check.html。
const CASES = [
  {
    name: "li: 距離 <= 2.5km",
    list: "#list-plain",
    items: "#list-plain > li",
    keyword: "*~distance <= 2.5km",
    // Cafe A(2.0) C(1.0) D(直下テキスト 1.0) E(2.5) G(500m) I(2.4) が当たる。
    // Cafe D は項目（li）自身にマーカーが付くため、判定は項目自身も含めて行う。
    expectHits: [1, 3, 4, 5, 7, 9],
    markerSelector: "span, li",
  },
  {
    name: "テーブル: Distance <= 2.5km",
    list: "#list-table",
    items: "#list-table tbody tr",
    keyword: "*~distance <= 2.5km",
    // Shop A(2.0) C(1.0) D(2.5) F(0.8) H(2.4) J(1.2)
    expectHits: [1, 3, 4, 6, 8, 10],
    markerSelector: "td",
  },
  {
    name: "カード型: 求人数 >= 3",
    list: "#list-cards",
    items: "#list-cards > li.card",
    keyword: "*~求人数 >= 3",
    // 求人数 3名・5名・4名の 4, 5, 7 番目だけ。マーカーは求人数の値に付く。
    expectHits: [4, 5, 7],
    markerSelector: ".field-val",
  },
  {
    name: "div の組（key/val）: 距離 <= 2.5km",
    list: "#list-yaml-div",
    items: "#list-yaml-div > li",
    keyword: "*~distance <= 2.5km",
    // Shop 1(2.0) 3(1.0) 4(2.5) 6(0.8) 7(2.5) 9(2.4) 10(1.2)
    expectHits: [1, 3, 4, 6, 7, 9, 10],
    markerSelector: ".val",
  },
  {
    name: "dl（dt/dd 直並び）: 距離 <= 2.5km",
    list: "#list-yaml-dl",
    items: "#list-yaml-dl > li",
    keyword: "*~distance <= 2.5km",
    expectHits: [1, 3, 4, 6, 7, 9, 10],
    markerSelector: "dd",
  },
  {
    // role="feed" の直下の article（ネストした article は項目にしない）
    name: "role=feed の article: 距離 <= 2.5km",
    fixture: "aria-check.html",
    list: "#list-feed",
    items: "#list-feed > article",
    keyword: "*~distance <= 2.5km",
    // Post 1(2.0) 3(1.0) 4(2.5) 6(0.8) 8(2.4) 9(1.2) 10(0.5) が当たる。
    expectHits: [1, 3, 4, 6, 8, 9, 10],
    markerSelector: "p, article",
  },
  {
    // div の role="list" 直下の section の role="listitem"（ネイティブ ul/li でも div/p でもないタグ）
    name: "role=listitem の section: 距離 <= 2.5km",
    fixture: "aria-check.html",
    list: "#list-role-div",
    items: "#list-role-div > [role=listitem]",
    keyword: "*~distance <= 2.5km",
    expectHits: [1, 3, 4, 6, 8, 9, 10],
    markerSelector: "span, section",
  },
];

function serveFixture() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${FIXTURE_PORT}`);
    const file = path.join(
      fixtureDir,
      path.normalize(decodeURIComponent(url.pathname))
    );
    if (
      !file.startsWith(fixtureDir) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) =>
    server.listen(FIXTURE_PORT, "127.0.0.1", () => resolve(server))
  );
}

/** 表示中の要素を取る式（ドックは表示されているリストの分だけ見えるため） */
const visible = (selector) =>
  `Array.from(document.querySelectorAll('#listil-dock-host ${selector}')).find((el) => el.offsetWidth > 0)`;

async function ensureDockInput(page, listSelector) {
  const center = await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(listSelector)});
    el.scrollIntoView({ block: "center" });
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  })()`);
  await page.move(center);
  await page.move({ x: center.x + 1, y: center.y + 1 });
  await sleep(500);
  if (!(await page.evaluate(`!!(${visible(INPUT)})`))) {
    // 操作用の折りたたみを開く（ドックは最後にホバーしたリストだけ表示される）
    await page.evaluate(
      `(() => { const t = ${visible(".listil-controls-toggle")}; t && t.click(); })()`
    );
    await sleep(600);
    await page.move(center);
  }
  if (!(await page.evaluate(`!!(${visible(INPUT)})`))) {
    throw new Error(`入力欄が表示されない: ${listSelector}`);
  }
}

async function typeCondition(page, keyword) {
  const center = await page.evaluate(`(() => {
    const i = ${visible(INPUT)};
    i.scrollIntoView({ block: "center" });
    const b = i.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  })()`);
  await page.click(center);
  await page.evaluate(
    `(() => { const i = ${visible(INPUT)}; i.focus(); i.select(); })()`
  );
  await page.insertText(keyword);
  await page.pressEnter();
  await sleep(1000);
}

async function readHits(page, c) {
  return page.evaluate(`(() => {
    const items = Array.from(document.querySelectorAll(${JSON.stringify(c.items)}));
    return items.map((item) => {
      // 項目自身（li 直下テキストの場合）と子孫の両方を見る
      const marked = item.matches(".listil-criterion-matched")
        ? item
        : item.querySelector(".listil-criterion-matched");
      if (!marked) return { hit: false };
      return { hit: true, markerOk: marked.matches(${JSON.stringify(c.markerSelector)}), text: marked.textContent.trim().slice(0, 30) };
    });
  })()`);
}

async function runCase(c, pauseMs) {
  const page = await openPage(FIXTURE_URL(c.fixture ?? "criterion-check.html"));
  try {
    await sleep(2500);
    await ensureDockInput(page, c.list);
    await typeCondition(page, c.keyword);
    const rows = await readHits(page, c);
    if (pauseMs > 0) {
      await sleep(pauseMs);
    }

    const got = rows
      .map((r, i) => (r.hit ? i + 1 : null))
      .filter((n) => n != null);
    const extra = got.filter((n) => !c.expectHits.includes(n));
    const missing = c.expectHits.filter((n) => !got.includes(n));
    const badMarker = rows
      .map((r, i) => (r.hit && !r.markerOk ? i + 1 : null))
      .filter((n) => n != null);
    const ok =
      extra.length === 0 && missing.length === 0 && badMarker.length === 0;
    return { ok, got, extra, missing, badMarker, rows };
  } finally {
    await page.close();
  }
}

async function main() {
  const noReload = process.argv.includes("--no-reload");
  const pauseArg = process.argv.find((a) => a.startsWith("--pause="));
  const pauseMs = pauseArg ? Number(pauseArg.slice("--pause=".length)) || 0 : 0;
  if (!fs.existsSync(path.join(root, "dist", "manifest.json"))) {
    console.error("dist/manifest.json がない。先に npm run build:all");
    process.exit(2);
  }
  if (!noReload) {
    const reloaded = await reloadExtension();
    console.log("extension reload:", JSON.stringify(reloaded));
    if (!reloaded?.found) {
      console.error(
        "拡張機能が見つからない（デバッグブラウザが dist を読み込んでいるか確認）"
      );
      process.exit(2);
    }
    // 再読み込み直後はコンテンツスクリプトの注入が間に合わず、入力欄が出ないことがあるため待つ
    await sleep(3000);
  }

  const server = await serveFixture();
  let failed = 0;
  try {
    for (const c of CASES) {
      const label = c.known ? "既知の不具合（失敗のまま残す）" : "回帰";
      const r = await runCase(c, pauseMs);
      if (!r.ok) failed += 1;
      const status = r.ok ? "PASS" : "FAIL";
      console.log(`[${status}] ${c.name}  [${label}]`);
      console.log(`    期待: ${c.expectHits.join(",")}`);
      console.log(`    結果: ${r.got.join(",") || "(なし)"}`);
      if (r.extra.length)
        console.log(`    余分に当たった: ${r.extra.join(",")}`);
      if (r.missing.length)
        console.log(`    当たるべきが当たらない: ${r.missing.join(",")}`);
      if (r.badMarker.length)
        console.log(
          `    マーカーの位置が違う: ${r.badMarker.join(",")}（期待 ${c.markerSelector}）`
        );
    }
  } finally {
    server.close();
  }
  console.log(
    `\n${CASES.length - failed}/${CASES.length} 件 PASS（失敗 ${failed} 件。うち既知の不具合は known）`
  );
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
