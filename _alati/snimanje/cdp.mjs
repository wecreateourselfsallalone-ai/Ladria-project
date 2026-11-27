// Mali CDP klijent za snimanje animacija (sekvence sličica + telemetrija). Ne dira projekt.
// Snimke idu u privremenu mapu sustava (ladria-snimke), ili u mapu iz varijable LADRIA_OUT.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  const logs = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") logs.push("EXCEPTION: " + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
    if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type))
      logs.push(`CONSOLE ${msg.params.type}: ` + msg.params.args.map((a) => a.value ?? a.description).join(" "));
    (listeners.get(msg.method) ?? []).forEach((fn) => fn(msg.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const page = {
    send, logs,
    on(method, fn) { listeners.set(method, [...(listeners.get(method) ?? []), fn]); },
    async eval(expression, { awaitPromise = true } = {}) {
      const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
      if (r.exceptionDetails) throw new Error("EVAL: " + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
      return r.result.value;
    },
    async viewport(width, height, { mobile = false, dsf = 1 } = {}) {
      page.size = { width, height };
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dsf, mobile });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    },
    async goto(url) { await send("Page.navigate", { url }); },
    // Sličica viewporta kao base64 JPEG, smanjena na `scale`
    async shot({ scale = 1 / 3, quality = 82 } = {}) {
      const { width, height } = page.size;
      for (let i = 0; ; i++) {
        try {
          // bez clip-a: clip je u koordinatama dokumenta, pa bi uz scroll snimao vrh stranice, a ne kadar
          const r = await send("Page.captureScreenshot", { format: "jpeg", quality: Math.min(quality, 72), optimizeForSpeed: true });
          return r.data;
        } catch (err) { if (i > 40) throw err; await sleep(60); }
      }
    },
    async waitFor(expression, timeout = 20000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (await page.eval(expression).catch(() => false)) return true;
        await sleep(100);
      }
      throw new Error("Timeout: " + expression);
    },
    async wheel(deltaY, x = 700, y = 450) { await send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY }); },
    async mouse(type, x, y, extra = {}) { await send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : (extra.down ? 1 : 0), clickCount: 1, ...extra }); },
    close() { try { ws.close(); } catch {} },
  };
  await send("Runtime.enable");
  await send("Page.enable");
  return page;
}

export async function launch({ width = 1440, height = 900, mobile = false, dsf = 1, gpu = true, reduced = false } = {}) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = join(tmpdir(), `ladria-anim-${port}`);
  const proc = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--hide-scrollbars", `--window-size=${width},${height}`,
    ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
    ...(reduced ? ["--force-prefers-reduced-motion"] : []),
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    "about:blank",
  ], { stdio: "ignore" });
  let wsUrl;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) { proc.kill(); throw new Error("Chrome DevTools nije dostupan"); }
  const page = await connect(wsUrl);
  await page.viewport(width, height, { mobile, dsf });
  // druga kartica: slaganje kontaktnih listova
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const sheetPage = await connect(tab.webSocketDebuggerUrl);
  await page.send("Page.bringToFront");
  return {
    page,
    /** frames: [{ b64, label }] → JPEG kontaktni list */
    async sheet(frames, out, { cols = 4, tw = 480, th = 300 } = {}) {
      const expr = `(async () => {
        const frames = ${JSON.stringify(frames)}; const cols = ${cols}, tw = ${tw}, th = ${th};
        const rows = Math.ceil(frames.length / cols);
        const c = document.createElement('canvas'); c.width = cols * tw; c.height = rows * th;
        const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
        for (let i = 0; i < frames.length; i++) {
          const img = new Image(); img.src = 'data:image/jpeg;base64,' + frames[i].b64; await img.decode();
          const cx = (i % cols) * tw, cy = Math.floor(i / cols) * th;
          x.drawImage(img, cx, cy, tw, th);
          x.font = '600 13px Consolas, monospace'; const w = x.measureText(frames[i].label).width + 12;
          x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(cx, cy, w, 20);
          x.fillStyle = '#fff'; x.fillText(frames[i].label, cx + 6, cy + 14);
          x.strokeStyle = '#111'; x.strokeRect(cx + .5, cy + .5, tw - 1, th - 1);
        }
        return c.toDataURL('image/jpeg', 0.86).split(',')[1];
      })()`;
      const b64 = await sheetPage.eval(expr);
      writeFileSync(out, Buffer.from(b64, "base64"));
      console.log("SHEET " + out);
    },
    async close() { page.close(); sheetPage.close(); proc.kill(); await sleep(300); },
  };
}

export const outDir = (name) => { const d = join(process.env.LADRIA_OUT ?? join(tmpdir(), "ladria-snimke"), name); mkdirSync(d, { recursive: true }); return d; };

// Statistika
export const stats = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, min: s[0], p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[s.length - 1], mean: a.reduce((x, y) => x + y, 0) / a.length };
};
export const f = (x, d = 2) => (typeof x === "number" ? x.toFixed(d) : x);
