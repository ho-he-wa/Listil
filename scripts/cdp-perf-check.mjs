/**
 * 行数を変えて ListFilter 相当の適用時間を CDP で測る。
 * 前提: perf デモを --load-extension 付きで開いていること。
 */
const port = process.env.LISTIL_CDP_PORT ?? "9336";
const demoHost = "perf-list-dock-demo";
const sizes = (process.env.LISTIL_PERF_SIZES ?? "100,500,1000,3000")
  .split(",")
  .map((s) => Number(s.trim()))
  .filter((n) => n > 0);

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!res.ok) throw new Error(`CDP list failed: ${res.status}`);
  return res.json();
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id == null) return;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)));
    else entry.resolve(msg.result);
  });
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  async function call(method, params = {}) {
    await ready;
    const id = ++nextId;
    const result = new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });
    ws.send(JSON.stringify({ id, method, params }));
    return result;
  }
  return { call, close: () => ws.close() };
}

async function evaluate(session, expression) {
  const result = await session.call("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(JSON.stringify(result.exceptionDetails));
  }
  return result.result?.value;
}

async function main() {
  let targets = [];
  for (let i = 0; i < 40; i++) {
    try {
      targets = await listTargets();
      if (targets.length) break;
    } catch {
      // retry
    }
    await wait(200);
  }
  const page = targets.find(
    (t) => t.type === "page" && t.url?.includes(demoHost)
  );
  if (!page?.webSocketDebuggerUrl) {
    throw new Error(`demo tab missing: ${targets.map((t) => t.url).join(", ")}`);
  }
  console.log("page", page.url);
  const session = connect(page.webSocketDebuggerUrl);

  try {
    // ドックが出るまで待つ
    for (let i = 0; i < 30; i++) {
      const readyDock = await evaluate(
        session,
        `!!document.querySelector('#listil-dock-host .listil-dock')`
      );
      if (readyDock) break;
      await wait(200);
    }

    const openControls = await evaluate(
      session,
      `(() => {
        const btn = document.querySelector('#listil-dock-host [name="listil-onoff-toggle"]');
        const controls = document.querySelector('#listil-dock-host .listil-controls');
        if (btn && controls && controls.style.display === 'none') btn.click();
        return !!document.querySelector('#listil-dock-host input[name="listil-pattern-input"]');
      })()`
    );
    if (!openControls) throw new Error("controls not available");

    const results = [];
    for (const n of sizes) {
      await evaluate(
        session,
        `document.querySelector('button[data-n="${n}"]').click()`
      );
      // MO reconcile / attach 待ち
      await wait(Math.min(1500, 300 + n / 5));

      const row = await evaluate(
        session,
        `(() => {
          const input = document.querySelector('#listil-dock-host input[name="listil-pattern-input"]');
          const marker = document.querySelector('#listil-dock-host input[name="marker"]');
          const gray = document.querySelector('#listil-dock-host input[name="grayout-others"]');
          if (!input) return { ok: false, reason: 'no input' };

          // ウォームアップなしで直測: 条件変更で apply が走る
          const t0 = performance.now();
          input.value = 'security';
          input.dispatchEvent(new Event('change', { bubbles: true }));
          if (marker && !marker.checked) marker.click();
          if (gray && !gray.checked) gray.click();
          // もう一度 change で Marker+Gray 込みの適用を測る
          const t1 = performance.now();
          input.dispatchEvent(new Event('change', { bubbles: true }));
          const t2 = performance.now();

          const rows = document.querySelectorAll('#grid tbody tr').length;
          const grayN = document.querySelectorAll('#grid tbody tr.listil-grayout').length;
          return {
            ok: true,
            rows,
            grayN,
            setupMs: +(t1 - t0).toFixed(1),
            applyMs: +(t2 - t1).toFixed(1),
          };
        })()`
      );
      console.log(JSON.stringify(row));
      results.push(row);
      // 次サイズ前に軽くリセット
      await evaluate(
        session,
        `(() => {
          const input = document.querySelector('#listil-dock-host input[name="listil-pattern-input"]');
          if (!input) return;
          input.value = '';
          input.dispatchEvent(new Event('change', { bubbles: true }));
        })()`
      );
      await wait(200);
    }

    console.log("--- summary (applyMs) ---");
    for (const r of results) {
      if (!r?.ok) {
        console.log("FAIL", r);
        continue;
      }
      console.log(`${r.rows} rows: apply ${r.applyMs}ms, gray ${r.grayN}`);
    }
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
