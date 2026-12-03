// 最小限の CDP クライアント。デバッグブラウザ（npm run dev:browser）に接続し、専用タブを開いて操作する。
const CDP_HTTP = `http://127.0.0.1:${process.env.LISTIL_CDP_PORT ?? "9222"}`;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function browserWsUrl() {
  const res = await fetch(`${CDP_HTTP}/json/version`);
  return (await res.json()).webSocketDebuggerUrl;
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 0;
    const pending = new Map();
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: done, reject: fail } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) {
          fail(new Error(JSON.stringify(msg.error)));
        } else {
          done(msg.result);
        }
      }
    };
    ws.onerror = reject;
    ws.onopen = () =>
      resolve({
        send(method, params = {}, sessionId) {
          return new Promise((done, fail) => {
            const id = ++nextId;
            pending.set(id, { resolve: done, reject: fail });
            ws.send(
              JSON.stringify({
                id,
                method,
                params,
                ...(sessionId ? { sessionId } : {}),
              })
            );
          });
        },
        close: () => ws.close(),
      });
  });
}

/** 拡張機能を再読み込みする（dist の最新ビルドを反映するため）。 */
export async function reloadExtension(nameMatcher = /listutil|listil/i) {
  const browser = await connect(await browserWsUrl());
  const created = await browser.send("Target.createTarget", {
    url: "chrome://extensions/",
  });
  const attached = await browser.send("Target.attachToTarget", {
    targetId: created.targetId,
    flatten: true,
  });
  await sleep(2000);
  const evaluated = await browser.send(
    "Runtime.evaluate",
    {
      awaitPromise: true,
      returnByValue: true,
      expression: `new Promise((resolve) => chrome.developerPrivate.getExtensionsInfo({}, (infos) => {
        const hit = infos.find((e) => ${nameMatcher.toString()}.test(e.name) || ${nameMatcher.toString()}.test(e.path || ''));
        if (!hit) { resolve({ found: false }); return; }
        chrome.developerPrivate.reload(hit.id, { failQuietly: true }, () => resolve({ found: true, name: hit.name }));
      }))`,
    },
    attached.sessionId
  );
  await browser.send("Target.closeTarget", { targetId: created.targetId });
  browser.close();
  return evaluated.result?.value;
}

/**
 * 専用タブを開き、そのページを操作するオブジェクトを返す。
 * 座標は CSS ピクセル（ビューポート基準）。
 */
export async function openPage(url) {
  let res = await fetch(`${CDP_HTTP}/json/new?${url}`, { method: "PUT" });
  if (!res.ok) {
    res = await fetch(`${CDP_HTTP}/json/new?${url}`);
  }
  const target = await res.json();
  const cdp = await connect(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");

  const evaluate = async (expression) => {
    const r = await cdp.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500));
    }
    return r.result.value;
  };

  const move = async ({ x, y }) => {
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await sleep(250);
  };

  const click = async ({ x, y }) => {
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      clickCount: 1,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      clickCount: 1,
    });
    await sleep(300);
  };

  const insertText = (text) => cdp.send("Input.insertText", { text });

  const pressEnter = async () => {
    const key = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      ...key,
      text: "\r",
    });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  };

  const close = async () => {
    cdp.close();
    await fetch(`${CDP_HTTP}/json/close/${target.id}`);
  };

  return { evaluate, move, click, insertText, pressEnter, close };
}
