// Cloudflare Browser Run binding. One private, blank Chromium page per export.
// Only bundled code and verified assets run here. No user supplied script or URL.
export async function withPage(binding, action, narration = false) {
  const base = "https://fake.host/v1/devtools/browser";
  const launch = await binding.fetch(base, { method: "POST" });
  if (launch.status === 429) throw new Error("limit");
  if (!launch.ok) throw new Error("launch-" + launch.status);
  const { sessionId } = await launch.json();
  const connection = await binding.fetch(base + "/" + encodeURIComponent(sessionId), {
    headers: { Upgrade: "websocket" },
  });
  const ws = connection.webSocket;
  if (!ws) throw new Error("connect-" + connection.status);
  ws.accept();
  let seq = 0,
    pending;
  function finish(err, result) {
    if (!pending) return;
    clearTimeout(pending.timer);
    const { resolve, reject } = pending;
    pending = null;
    if (err) reject(err);
    else resolve(result);
  }
  ws.addEventListener("message", ({ data }) => {
    const event = JSON.parse(data);
    // WebCodecs needs a secure origin. Supply a blank page in memory.
    // Voice jobs may fetch pinned, integrity-checked public assets only.
    if (event.method === "Fetch.requestPaused") {
      ws.send(
        JSON.stringify({
          id: 0,
          method: "Fetch.fulfillRequest",
          sessionId: event.sessionId,
          params: {
            requestId: event.params.requestId,
            responseCode: 200,
            responseHeaders: [
              { name: "Content-Type", value: "text/html" },
              {
                name: "Content-Security-Policy",
                value: narration
                  ? "default-src 'none'; script-src blob: 'wasm-unsafe-eval'; worker-src blob:; connect-src blob: https://cdn.jsdelivr.net https://huggingface.co https://*.hf.co https://*.huggingface.co"
                  : "default-src 'none'",
              },
            ],
            body: btoa("<!doctype html><title>Brekay</title>"),
          },
        }),
      );
    }
    if (event.id && event.id === seq)
      finish(event.error ? new Error("cdp-" + event.error.code) : null, event.result);
  });
  ws.addEventListener("close", () => finish(new Error("closed")));
  ws.addEventListener("error", () => finish(new Error("connection")));
  function send(method, params = {}, sessionId, timeout = 45000) {
    return new Promise((resolve, reject) => {
      pending = { resolve, reject, timer: setTimeout(() => finish(new Error("timeout")), timeout) };
      ws.send(JSON.stringify({ id: ++seq, method, params, sessionId }));
    });
  }
  try {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const page = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Fetch.enable", { patterns: [{ urlPattern: "https://render.invalid/*" }] }, page.sessionId);
    await send("Page.navigate", { url: "https://render.invalid/" }, page.sessionId);
    const evaluate = async (expression, timeout = 45000) => {
      const result = await send(
        "Runtime.evaluate",
        {
          expression,
          awaitPromise: true,
          returnByValue: true,
        },
        page.sessionId,
        timeout,
      );
      if (result.exceptionDetails) throw new Error("canvas");
      return result.result.value;
    };
    for (let i = 0; i < 20; i++) {
      if (await evaluate("isSecureContext && document.title === 'Brekay'")) return await action(evaluate);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error("page");
  } finally {
    if (ws.readyState === 1) await send("Browser.close", {}, undefined, 1000).catch(() => {});
    ws.close();
  }
}
