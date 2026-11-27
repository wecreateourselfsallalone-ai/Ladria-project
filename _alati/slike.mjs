// Priprema fotografija za stranicu prema _alati/slike-mapa.json (jednokratno, 27. 11. 2026.).
// Obrada ide u headless Chromeu (canvas), jer na računalu nema alata za slike:
//   m: bijela pozadina spojena s rubom slike postaje prozirna (sjene ostaju), slika se obreže na
//      proizvod s malim rubom i smanji na najviše 1000 px; WebP s prozirnošću
//   f: fotografija se samo smanji na najviše 1600 px širine; WebP
// Pokretanje (server na 8766 mora raditi):  node _alati/slike.mjs [id1,id2…]
// Izlaz: img/proizvodi/<id>-<n>.webp, img/blog/<id>.webp, img/daruje/<ime>.webp
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, sleep } from "./snimanje/cdp.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// oznaka → datoteka u "Ladria pictures" (popis "izvori" u mapi; nekorištene fotografije su obrisane)
const mapa = JSON.parse(readFileSync(join(ROOT, "_alati", "slike-mapa.json"), "utf8"));
const src = mapa.izvori;
const only = process.argv[2]?.split(",");

const jobs = [];
for (const [id, list] of Object.entries(mapa.proizvodi)) {
  if (only && !only.includes(id)) continue;
  list.forEach(([code, mode], i) => jobs.push({ code, mode, out: `img/proizvodi/${id}-${i + 1}.webp` }));
}
if (!only) {
  for (const [id, code] of Object.entries(mapa.blog)) jobs.push({ code, mode: "f", out: `img/blog/${id}.webp`, max: 1400 });
  for (const [name, code] of Object.entries(mapa.daruje)) jobs.push({ code, mode: "f", out: `img/daruje/${name}.webp`, max: 1200 });
}

// Funkcija koja se izvodi u pregledniku
const PROCESS = /* js */ `async (url, mode, max) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const W0 = img.naturalWidth, H0 = img.naturalHeight;
  if (mode === "f") {
    const k = Math.min(1, max / W0);
    const c = new OffscreenCanvas(Math.round(W0 * k), Math.round(H0 * k));
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    const b = await c.convertToBlob({ type: "image/webp", quality: 0.82 });
    return { w: c.width, h: c.height, W0, H0, data: await blobTo64(b) };
  }
  // m: najprije u radnoj veličini (najviše 1400 px)
  const k = Math.min(1, 1400 / Math.max(W0, H0));
  const w = Math.round(W0 * k), h = Math.round(H0 * k);
  const c = new OffscreenCanvas(w, h);
  const x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  const T = 234; // prag "bijelog": sve svjetlije, malo zasićeno i spojeno s rubom je pozadina
  const white = (i) => { const r = d[i], g = d[i + 1], bl = d[i + 2]; const mn = Math.min(r, g, bl), mx = Math.max(r, g, bl); return mn >= T && mx - mn <= 16; };
  const seen = new Uint8Array(w * h), stack = [];
  const push = (p) => { if (!seen[p] && white(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
  for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), px = p % w, py = (p / w) | 0;
    if (px > 0) push(p - 1); if (px < w - 1) push(p + 1); if (py > 0) push(p - w); if (py < h - 1) push(p + w);
  }
  // pozadina: prozirnost raste prema čistoj bijeloj (mekan prijelaz, bez tvrdog ruba)
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (seen[p]) {
      const mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const a = Math.max(0, Math.min(1, (255 - mn) / (255 - T)));
      d[i + 3] = Math.round(255 * a * a);
    }
    if (d[i + 3] > 20) { const px = p % w, py = (p / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
  }
  x.putImageData(id, 0, 0);
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const s = Math.min(1, max / Math.max(cw, ch));
  const o = new OffscreenCanvas(Math.round(cw * s), Math.round(ch * s));
  const ox = o.getContext("2d");
  ox.imageSmoothingQuality = "high";
  ox.drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
  const b = await o.convertToBlob({ type: "image/webp", quality: 0.86 });
  return { w: o.width, h: o.height, W0, H0, data: await blobTo64(b) };
}`;

const b = await launch({ width: 800, height: 600 });
try {
  await b.page.goto("http://localhost:8766/blog.html"); // stranica s istog izvora kao slike (inače canvas ne smije čitati piksele)
  await sleep(1500);
  await b.page.eval(`window.blobTo64 = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(blob); }); window.__proc = ${PROCESS}; true`);
  for (const j of jobs) {
    const rel = src[j.code];
    if (!rel) { console.log("NEMA " + j.code); continue; }
    const url = "http://localhost:8766/" + encodeURI("Ladria pictures/" + rel);
    const r = await b.page.eval(`window.__proc(${JSON.stringify(url)}, ${JSON.stringify(j.mode)}, ${j.max ?? (j.mode === "m" ? 1000 : 1600)})`);
    const file = join(ROOT, j.out);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(r.data, "base64"));
    console.log(`${j.out}  ←  ${j.code} ${rel}  (${r.W0}×${r.H0} → ${r.w}×${r.h}, ${Math.round((r.data.length * 3) / 4 / 1024)} kB)`);
  }
} finally { await b.close(); }
