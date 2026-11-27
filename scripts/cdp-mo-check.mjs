/**
 * MutationObserver デモ上で Listil の追記追従を CDP で確認する。
 * 前提: npm run dev:browser（remote-debugging-port=9222）済み。
 */
const port = process.env.LISTIL_CDP_PORT ?? "9222";
const demoHost = "mo-list-dock-demo";

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!res.ok) {
    throw new Error(`CDP list failed: ${res.status}`);
  }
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

  return {
    call,
    close: () => ws.close(),
  };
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
  if (typeof WebSocket === "undefined") {
    throw new Error("Node WebSocket が必要（Node 22+ 推奨）");
  }

  let targets = [];
  for (let i = 0; i < 30; i++) {
    try {
      targets = await listTargets();
      if (targets.length) break;
    } catch {
      // retry
    }
    await wait(200);
  }
  if (!targets.length) {
    throw new Error("CDP に繋げない。dev:browser を先に起動して");
  }

  const page =
    targets.find((t) => t.type === "page" && t.url?.includes(demoHost)) ??
    targets.find((t) => t.type === "page");
  if (!page?.webSocketDebuggerUrl) {
    throw new Error(
      `デモタブが見つからない: ${targets.map((t) => t.url).join(", ")}`
    );
  }
  console.log("page", page.url);

  const session = connect(page.webSocketDebuggerUrl);
  try {
    const before = await evaluate(
      session,
      `({
        dock: !!document.querySelector('#listil-dock-host .listil-dock:not([hidden])'),
        items: document.querySelectorAll('#main-list li').length,
        owned: !!document.querySelector('#main-list[data-listil-owned="1"]')
      })`
    );
    console.log("before", before);

    const applied = await evaluate(
      session,
      `(() => {
        const btn = document.querySelector('#listil-dock-host [name="listil-onoff-toggle"]');
        const controls = document.querySelector('#listil-dock-host .listil-controls');
        if (btn && controls && controls.style.display === 'none') btn.click();
        const input = document.querySelector('#listil-dock-host input[name="listil-pattern-input"]');
        const gray = document.querySelector('#listil-dock-host input[name="grayout-others"]');
        if (!input) return { ok: false, reason: 'no input' };
        // 厳密一致にして、追記された item 11+ は非一致（GrayOut）になるようにする
        input.value = '^item 1$';
        input.dispatchEvent(new Event('change', { bubbles: true }));
        if (gray && !gray.checked) gray.click();
        return { ok: true, value: input.value, gray: !!gray?.checked };
      })()`
    );
    console.log("filter", applied);
    await wait(400);

    const mid = await evaluate(
      session,
      `({
        grayout: document.querySelectorAll('#main-list li.listil-grayout').length,
        items: document.querySelectorAll('#main-list li').length
      })`
    );
    console.log("after filter", mid);

    await evaluate(session, `document.getElementById('append').click()`);
    await wait(1600);

    const afterAppend = await evaluate(
      session,
      `({
        items: document.querySelectorAll('#main-list li').length,
        grayout: document.querySelectorAll('#main-list li.listil-grayout').length,
        lastText: document.querySelector('#main-list li:last-child')?.textContent,
        lastGray: document.querySelector('#main-list li:last-child')?.classList.contains('listil-grayout')
      })`
    );
    console.log("after append", afterAppend);

    await evaluate(session, `document.getElementById('inject').click()`);
    await wait(1600);

    const afterInject = await evaluate(
      session,
      `({
        listsOwned: document.querySelectorAll('[data-listil-owned="1"]').length,
        docks: document.querySelectorAll('#listil-dock-host .listil-dock').length,
        visibleDocks: document.querySelectorAll('#listil-dock-host .listil-dock:not([hidden])').length
      })`
    );
    console.log("after inject", afterInject);

    const hover = await evaluate(
      session,
      `(() => {
        const lists = [...document.querySelectorAll('[data-listil-owned="1"]')];
        const second = lists[1];
        if (!second) return { switched: false };
        second.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
        const visible = [...document.querySelectorAll('#listil-dock-host .listil-dock')].find((d) => !d.hidden);
        return {
          switched: true,
          label: visible?.querySelector('[data-name="listil-dock-label"]')?.textContent ?? null
        };
      })()`
    );
    console.log("hover switch", hover);

    const ok =
      before?.dock &&
      before?.owned &&
      mid?.grayout >= 8 &&
      afterAppend?.items > mid?.items &&
      // 追記分が reapply されている（^item 1$ 非一致 → GrayOut）
      afterAppend?.lastGray === true &&
      afterAppend?.grayout > mid?.grayout &&
      afterInject?.listsOwned >= 2 &&
      afterInject?.visibleDocks === 1 &&
      hover?.switched;

    console.log(
      ok ? "PASS: MutationObserver path looks good" : "FAIL: check logs"
    );
    process.exit(ok ? 0 : 1);
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
