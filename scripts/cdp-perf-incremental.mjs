/** 3000行に100行追記したときの差分適用の壁時計を測る */
const port = process.env.LISTIL_CDP_PORT ?? "9337";

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function listTargets() {
  return (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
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
    (t) => t.type === "page" && t.url?.includes("perf-list-dock-demo")
  );
  if (!page?.webSocketDebuggerUrl) {
    throw new Error("demo tab missing");
  }
  const session = connect(page.webSocketDebuggerUrl);
  try {
    for (let i = 0; i < 30; i++) {
      if (
        await evaluate(
          session,
          `!!document.querySelector('#listil-dock-host .listil-dock')`
        )
      ) {
        break;
      }
      await wait(200);
    }

    await evaluate(
      session,
      `(() => {
        const b = document.querySelector('#listil-dock-host [name="listil-onoff-toggle"]');
        const c = document.querySelector('#listil-dock-host .listil-controls');
        if (b && c && c.style.display === 'none') b.click();
        const input = document.querySelector('#listil-dock-host input[name="listil-pattern-input"]');
        const marker = document.querySelector('#listil-dock-host input[name="marker"]');
        const gray = document.querySelector('#listil-dock-host input[name="grayout-others"]');
        input.value = 'security';
        input.dispatchEvent(new Event('change', { bubbles: true }));
        if (marker && !marker.checked) marker.click();
        if (gray && !gray.checked) gray.click();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`
    );
    await wait(300);
    await evaluate(
      session,
      `document.querySelector('button[data-n="3000"]').click()`
    );
    await wait(2500);
    await evaluate(
      session,
      `document.querySelector('#listil-dock-host input[name="listil-pattern-input"]')
        .dispatchEvent(new Event('change', { bubbles: true }))`
    );
    await wait(1500);

    const result = await evaluate(
      session,
      `(() => {
        const before = document.querySelectorAll('#grid tbody tr').length;
        const beforeFiltered = document.querySelectorAll(
          '#grid tbody tr[data-listil-filtered="1"]'
        ).length;
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 100; i++) {
          const tr = document.createElement('tr');
          tr.innerHTML =
            '<td>x</td><td>row security extra ' + i + '</td><td>security</td>';
          frag.appendChild(tr);
        }
        const t0 = performance.now();
        document.querySelector('#grid tbody').appendChild(frag);
        const afterTarget =
          before + 100;
        return new Promise((resolve) => {
          const tick = () => {
            const after = document.querySelectorAll('#grid tbody tr').length;
            const filtered = document.querySelectorAll(
              '#grid tbody tr[data-listil-filtered="1"]'
            ).length;
            if (filtered >= afterTarget || performance.now() - t0 > 5000) {
              resolve({
                before,
                beforeFiltered,
                after,
                filtered,
                wallMs: +(performance.now() - t0).toFixed(1),
              });
              return;
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      })()`
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
