// Renderira fotografije proizvoda (img/packshots/<id>.webp) iz 3D modela i zapiše popis u js/data/packshots.js.
// Pokretanje (dok radi lokalni server):  node _alati/render-packshots.mjs [http://localhost:5173]
// Koristi headless Chrome kao _alati/cdp-shot.ps1.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const chrome = process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9300 + Math.floor(Math.random() * 600);
const profile = join(tmpdir(), `ladria-packshots-${port}`);

const proc = spawn(chrome, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--window-size=1200,900", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let wsUrl;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(250);
  }
  if (!wsUrl) throw new Error("Chrome DevTools nije dostupan");

  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}) => new Promise((r) => {
    const n = ++id;
    pending.set(n, r);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

  await send("Page.enable");
  await send("Page.navigate", { url: `${base}/_alati/packshots.html` });

  const t0 = Date.now();
  let last = -1;
  while (!(await evaluate("window.__packshots?.done === true"))) {
    const n = await evaluate("window.__packshots?.ids.length ?? 0");
    if (n !== last) process.stdout.write(`\r${n} renderirano…`);
    last = n;
    if (Date.now() - t0 > 10 * 60 * 1000) throw new Error("Isteklo vrijeme");
    await sleep(1000);
  }
  const ids = await evaluate("window.__packshots.ids");
  const dir = join(root, "img", "packshots");
  mkdirSync(dir, { recursive: true });
  let total = 0;
  for (const pid of ids) {
    const url = await evaluate(`window.__packshots.images[${JSON.stringify(pid)}]`);
    const buf = Buffer.from(url.split(",")[1], "base64");
    total += buf.length;
    writeFileSync(join(dir, `${pid}.webp`), buf);
  }
  const version = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  writeFileSync(join(root, "js", "data", "packshots.js"),
    `// Generirano: node _alati/render-packshots.mjs (ne uređivati ručno).\n` +
    `// Proizvodi koji imaju renderiranu fotografiju u img/packshots/<id>.webp.\n` +
    `export const PACKSHOT_VERSION = "${version}";\n` +
    `export const PACKSHOTS = new Set(${JSON.stringify(ids)});\n`);
  console.log(`\n${ids.length} slika, ukupno ${(total / 1024).toFixed(0)} KB → img/packshots/`);
  ws.close();
} finally {
  proc.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
