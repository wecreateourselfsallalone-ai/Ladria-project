// Ostale scene u pokretu: mobitel (hero), obala, sastojci, preglednik proizvoda + uzrok zastoja pri učitavanju.
import { join } from "node:path";
import { launch, sleep, outDir, stats, f } from "./cdp.mjs";

const BASE = "http://localhost:8766/";
const only = process.argv[2] ?? "all";
const want = (k) => only === "all" || only.split(",").includes(k);
const fpsLine = (ts, label) => {
  const dts = ts.slice(1).map((t, i) => t - ts[i]);
  const s = stats(dts);
  console.log(`FPS ${label}: avg=${f(1000 / s.mean, 1)}fps dt p50=${f(s.p50, 1)} p95=${f(s.p95, 1)} p99=${f(s.p99, 1)} max=${f(s.max, 1)} ms; >25ms: ${dts.filter((d) => d > 25).length}/${dts.length}`);
};
// Mjeri: duge sličice + vrijeme potrošeno u WebGL pozivima (gdje glavna nit čeka GPU)
const PROBE = `
  window.__frames = []; window.__gl = {}; window.__marks = {};
  (() => { let last = performance.now(); const t = (n) => { window.__frames.push([n, n - last]); last = n; requestAnimationFrame(t); }; requestAnimationFrame(t); })();
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue;
    for (const k of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','getProgramInfoLog','getUniformLocation','getActiveUniform','getActiveAttrib','getAttribLocation','drawElements','drawArrays','drawElementsInstanced','texImage2D','texSubImage2D','texStorage2D','readPixels','clear','finish','getError','checkFramebufferStatus','bufferData','generateMipmap','useProgram','uniform1f']) {
      const o = C.prototype[k]; if (!o) continue;
      C.prototype[k] = function (...a) { const t0 = performance.now(); try { return o.apply(this, a); } finally { const e = (window.__gl[k] ??= { n: 0, ms: 0, first: t0, last: 0 }); e.n++; e.ms += performance.now() - t0; e.last = performance.now(); } };
    } }
  new MutationObserver(() => { for (const s of ['.hero.is-3d', '.shore.is-3d', '.ingr.is-3d', '.pdp-stage.is-3d']) if (!window.__marks[s] && document.querySelector(s)) window.__marks[s] = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
`;
async function jank(page, label, sinceMs = 0) {
  const r = JSON.parse(await page.eval("JSON.stringify({ frames: window.__frames, gl: window.__gl, marks: window.__marks })"));
  const long = r.frames.filter((x) => x[1] > 50 && x[0] >= sinceMs);
  console.log(`\nZASTOJI ${label}: ` + (long.map((x) => `${f(x[1], 0)}ms (završio @${f(x[0] / 1000)}s)`).join(", ") || "nema") + `  | oznake: ${JSON.stringify(Object.fromEntries(Object.entries(r.marks).map(([k, v]) => [k, f(v / 1000) + "s"])))}`);
  const top = Object.entries(r.gl).sort((a, b) => b[1].ms - a[1].ms).slice(0, 6).map(([k, v]) => `${k}: ${f(v.ms, 0)}ms/${v.n}x`).join("  ");
  console.log(`  WebGL vrijeme na glavnoj niti: ${top}`);
}
const film = async (page, ms, everyMs, labelFn) => {
  const fr = []; const t0 = Date.now();
  while (Date.now() - t0 < ms) { const t = Date.now() - t0; fr.push({ b64: await page.shot(), label: await labelFn(t) }); const w = everyMs - (Date.now() - t0 - t); if (w > 0) await sleep(w); }
  return fr;
};
const pick = (fr, n) => (fr.length <= n ? fr : Array.from({ length: n }, (_, i) => fr[Math.round((i * (fr.length - 1)) / (n - 1))]));
const RAF_TS = "window.__ts = []; (function t(n){ window.__ts.push(n); window.__tsOn !== false && requestAnimationFrame(t); })(performance.now())";
const readTs = async (page) => JSON.parse(await page.eval("JSON.stringify(window.__ts)"));

/* ---------- Uzrok zastoja na naslovnici ---------- */
if (want("jank")) {
  const b = await launch();
  try {
    await b.page.send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
    await b.page.goto(BASE + "index.html"); await sleep(7000);
    await jank(b.page, "naslovnica (hladno učitavanje)");
    // drugo učitavanje u istom profilu (shader cache topao)
    await b.page.goto(BASE + "index.html"); await sleep(6000);
    await jank(b.page, "naslovnica (drugo učitavanje, topao cache)");
  } finally { await b.close(); }
}

/* ---------- Mobitel: zaron ---------- */
if (want("mobile")) {
  const b = await launch({ width: 390, height: 844, mobile: true, dsf: 3 });
  const { page } = b; const out = outDir(process.env.OUT ?? "hero");
  try {
    await page.goto(BASE + "index.html"); await page.waitFor("!!window.__LADRIA_HERO__"); await sleep(2500);
    await page.eval("(() => { const t0 = performance.now(); (function s(n) { const y = Math.min(1688, (n - t0) * 0.42); window.scrollTo(0, y); if (y < 1688) requestAnimationFrame(s); })(t0); })()");
    const fr = await film(page, 5600, 0, async (t) => `${f(t / 1000)}s d=${f(await page.eval("window.__LADRIA_HERO__.state.dive"))}`);
    await b.sheet(pick(fr, 16), join(out, "8-mobitel-film.jpg"), { cols: 8, tw: 240, th: 520 });
  } finally { await b.close(); }
}

/* ---------- O nama: obala + sastojci ---------- */
if (want("about")) {
  const b = await launch();
  const { page } = b; const out = outDir(process.env.OUTA ?? "about");
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE + `
      window.__rev = []; (function t(n) { const fr = document.querySelector('.shore-frame'), c = document.querySelector('.shore-canvas'); if (fr) window.__rev.push([n, getComputedStyle(fr).clipPath, c ? +getComputedStyle(c).opacity : -1]); if (n < 9000) requestAnimationFrame(t); })(0);` });
    await page.goto(BASE + "about.html");
    const loadFr = await film(page, 6000, 0, async (t) => `obala ucitavanje ${f(t / 1000)}s`);
    await b.sheet(pick(loadFr, 12), join(out, "1-obala-ucitavanje.jpg"));
    await jank(page, "O nama (učitavanje, obala)");
    const rev = JSON.parse(await page.eval("JSON.stringify(window.__rev)"));
    console.log("OBALA otkrivanje (clip-path okvira, opacity canvasa):");
    let nx = 0; for (const r of rev) { if (r[0] < nx) continue; nx = r[0] + 300; console.log(`  ${f(r[0] / 1000)}s  clip=${r[1]}  canvas=${f(r[2])}`); }

    await page.eval("window.scrollTo(0, 430)"); await sleep(2000);
    await page.eval(RAF_TS); await sleep(300); await page.eval("window.__ts = []"); await sleep(5000);
    fpsLine(await readTs(page), "obala (GTAO + SMAA)");
    // kamera kroz 30 s
    const cam0 = await page.eval("(() => { const c = window.__LADRIA_SHORE__.camera.position; return [c.x, c.y, c.z]; })()");
    const fr = await film(page, 30000, 2500, async (t) => { const c = await page.eval("(() => { const c = window.__LADRIA_SHORE__.camera.position; return [c.x, c.y, c.z]; })()"); return `+${f(t / 1000, 1)}s kut=${f(Math.atan2(c[0], c[2]) * 57.3, 1)}deg`; });
    await b.sheet(fr.slice(0, 12), join(out, "2-obala-30s.jpg"));

    /* Sastojci */
    await page.eval("window.scrollTo(0, 4860)"); await page.waitFor("!!document.querySelector('.ingr.is-3d')"); await sleep(2500);
    await jank(page, "O nama (nakon učitavanja sastojaka)", 12000);
    await page.eval("window.__ts = []"); await sleep(4000);
    fpsLine(await readTs(page), "sastojci");
    // telemetrija oznaka (prate predmete): amplituda i ritam lebdenja
    await page.eval(`window.__lab = []; window.__labOn = true; (function t(n) { if (window.__labOn) { window.__lab.push([n, ...[...document.querySelectorAll('.ingr-tag')].flatMap((l) => { const m = l.style.transform.match(/translate3d\\(([-\\d.]+)px, ([-\\d.]+)px/); return m ? [+m[1], +m[2]] : [0, 0]; })]); requestAnimationFrame(t); } })(performance.now())`);
    const idle = await film(page, 4000, 330, async (t) => `sastojci mirovanje +${f(t / 1000)}s`);
    await b.sheet(idle.slice(0, 12), join(out, "3-sastojci-mirovanje.jpg"));
    await sleep(6000);
    const lab = JSON.parse(await page.eval("window.__labOn = false; JSON.stringify(window.__lab)"));
    for (let i = 0; i < 4; i++) { const ys = lab.map((r) => r[2 + i * 2]), xs = lab.map((r) => r[1 + i * 2]);
      // period: razmak između uzastopnih maksimuma
      const peaks = []; for (let k = 2; k < ys.length - 2; k++) if (ys[k] > ys[k - 1] && ys[k] >= ys[k + 1] && ys[k] > ys[k - 2]) peaks.push(lab[k][0]);
      console.log(`  oznaka ${i + 1}: y raspon ${f(Math.max(...ys) - Math.min(...ys), 1)}px, x raspon ${f(Math.max(...xs) - Math.min(...xs), 1)}px, period ≈ ${peaks.length > 1 ? f((peaks.at(-1) - peaks[0]) / (peaks.length - 1) / 1000) + "s" : "?"}`); }
    // odabir: klik na stavku 2 → film prijelaza
    const btn = await page.eval("(() => { const r = document.querySelectorAll('[data-ingr]')[1].getBoundingClientRect(); return [r.left + 80, r.top + r.height / 2]; })()");
    await page.mouse("mouseMoved", btn[0], btn[1]);
    const act = await film(page, 1500, 0, async (t) => `hover stavka 02 +${f(t / 1000)}s`);
    await b.sheet(pick(act, 12), join(out, "4-sastojci-odabir.jpg"));
    await page.mouse("mouseMoved", 300, 200); await sleep(1200);
    // prelazak mišem preko predmeta u sceni (sol, dolje lijevo)
    const st = await page.eval("(() => { const r = document.querySelector('.ingr-stage').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()");
    await page.mouse("mouseMoved", st[0] + st[2] * 0.25, st[1] + st[3] * 0.7);
    const hov = await film(page, 1300, 0, async (t) => `mis na predmetu 03 +${f(t / 1000)}s`);
    await page.mouse("mouseMoved", st[0] + st[2] * 0.75, st[1] + st[3] * 0.72);
    const hov2 = await film(page, 1300, 0, async (t) => `mis 03 -> 04 +${f(t / 1000)}s`);
    await b.sheet([...pick(hov, 6), ...pick(hov2, 6)], join(out, "5-sastojci-mis-u-sceni.jpg"));
    await page.mouse("mouseMoved", 300, 200); await sleep(800);
    // scroll kroz sekciju
    const sc = [];
    for (const y of [4100, 4350, 4600, 4860, 5100, 5350, 5600, 5850]) { await page.eval(`window.scrollTo(0, ${y})`); await sleep(1500); sc.push({ b64: await page.shot(), label: `scroll ${y}` }); }
    await b.sheet(sc, join(out, "6-sastojci-scroll.jpg"));
    if (page.logs.length) console.log("LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}

/* ---------- Preglednik proizvoda ---------- */
if (want("pdp")) {
  const b = await launch();
  const { page } = b; const out = outDir(process.env.OUTP ?? "pdp");
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
    await page.goto(BASE + "product.html?id=regenerative-cream"); await sleep(4500);
    const tClick = await page.eval("performance.now()");
    await page.eval("document.querySelector('.pdp-thumb--3d').click()");
    const fr = await film(page, 4200, 0, async (t) => `3D otvaranje +${f(t / 1000)}s`);
    await b.sheet(pick(fr, 24).slice(0, 12), join(out, "1-otvaranje-a.jpg"));
    await b.sheet(pick(fr, 24).slice(12), join(out, "1-otvaranje-b.jpg"));
    await jank(page, "preglednik (od klika na 3D)", tClick);
    console.log(`  klik @${f(tClick / 1000)}s`);
    await sleep(1500);
    await page.eval(RAF_TS); await page.eval("window.__ts = []"); await sleep(4000);
    fpsLine(await readTs(page), "preglednik");
    // povlačenje s inercijom
    const r = await page.eval("(() => { const r = document.querySelector('[data-viewer]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()");
    await page.mouse("mouseMoved", r[0] - 120, r[1]);
    await page.mouse("mousePressed", r[0] - 120, r[1], { down: true });
    for (let i = 1; i <= 12; i++) { await page.mouse("mouseMoved", r[0] - 120 + i * 20, r[1] - i * 3, { down: true }); await sleep(16); }
    await page.mouse("mouseReleased", r[0] + 120, r[1] - 36);
    const dr = await film(page, 3500, 0, async (t) => `nakon povlacenja +${f(t / 1000)}s`);
    await b.sheet(pick(dr, 12), join(out, "2-povlacenje-inercija.jpg"));
    if (page.logs.length) console.log("LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}
