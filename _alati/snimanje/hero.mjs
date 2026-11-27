// Hero "Zaron": učitavanje, mirovanje, scroll kotačićem (normalno, natrag, brzo), gusti koraci oko urona.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, outDir, stats, f } from "./cdp.mjs";

const URL = "http://localhost:8766/index.html";
const out = outDir(process.env.OUT ?? "hero");
const only = process.argv[2] ?? "all";
const want = (k) => only === "all" || only.split(",").includes(k);
const b = await launch({ width: 1440, height: 900 });
const { page } = b;

const TEL = `(() => {
  const H = window.__LADRIA_HERO__;
  const bottle = H.scene.children.find((o) => o.isDirectionalLight).target;
  const V3 = H.camera.position.constructor;
  const v = new V3(), dir = new V3();
  const copy = document.querySelector('.hero-copy'), deep = document.querySelector('.hero-deep');
  window.__tel = { rows: [], on: false };
  const tick = (now) => {
    if (window.__tel.on) {
      v.copy(bottle.position).project(H.camera); H.camera.getWorldDirection(dir);
      window.__tel.rows.push([now, scrollY, H.state.dive, bottle.position.x, bottle.position.y, bottle.position.z, v.x, v.y,
        bottle.rotation.x, bottle.rotation.y, bottle.rotation.z, H.camera.position.x, H.camera.position.y, H.camera.position.z,
        dir.x, dir.y, dir.z, +getComputedStyle(copy).opacity, +getComputedStyle(deep).opacity]);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
})()`;
const telStart = () => page.eval("window.__tel.rows = []; window.__tel.on = true; performance.now()");
const telStop = async () => JSON.parse(await page.eval("window.__tel.on = false; JSON.stringify(window.__tel.rows)"));
const K = ["t", "scroll", "dive", "bx", "by", "bz", "nx", "ny", "rx", "ry", "rz", "cx", "cy", "cz", "dx", "dy", "dz", "copy", "deep"];
const obj = (r) => Object.fromEntries(K.map((k, i) => [k, r[i]]));

function frameStats(rows, label) {
  const dts = rows.slice(1).map((r, i) => r[0] - rows[i][0]);
  const s = stats(dts);
  console.log(`FPS ${label}: n=${s.n} avg=${f(1000 / s.mean, 1)}fps  dt p50=${f(s.p50, 1)} p95=${f(s.p95, 1)} p99=${f(s.p99, 1)} max=${f(s.max, 1)} ms  >25ms: ${dts.filter((d) => d > 25).length}  >50ms: ${dts.filter((d) => d > 50).length}`);
}
// Tablica po vremenu (svakih `step` ms): položaj bočice na ekranu (px), brzina, okret, kamera, tekst
function table(rows, label, step = 150) {
  console.log(`\n== ${label} ==`);
  console.log("  t(s) scroll  dive |  bočica x,y(px)  brzina(px/s) okretY(°) nagibZ(°) | kamY  pogledY(°) kamBrz(u/s) | copy deep");
  const t0 = rows[0][0];
  let next = 0, prev = null;
  for (const r of rows) {
    const t = r[0] - t0;
    if (t < next) continue;
    next += step;
    const o = obj(r);
    const px = (o.nx * 0.5 + 0.5) * 1440, py = (-o.ny * 0.5 + 0.5) * 900;
    let sp = 0, cs = 0;
    if (prev) {
      const dt = (o.t - prev.o.t) / 1000;
      sp = Math.hypot(px - prev.px, py - prev.py) / dt;
      cs = Math.hypot(o.cx - prev.o.cx, o.cy - prev.o.cy, o.cz - prev.o.cz) / dt;
    }
    console.log(`${f(t / 1000).padStart(6)} ${String(Math.round(o.scroll)).padStart(6)} ${f(o.dive, 3)} | ${String(Math.round(px)).padStart(5)},${String(Math.round(py)).padStart(5)} ${f(sp, 0).padStart(9)} ${f(o.ry * 57.2958, 0).padStart(9)} ${f(o.rz * 57.2958, 1).padStart(9)} | ${f(o.cy).padStart(6)} ${f(Math.asin(o.dy) * 57.2958, 1).padStart(7)} ${f(cs).padStart(8)} | ${f(o.copy)} ${f(o.deep)}`);
    prev = { o, px, py };
  }
}
async function shootFor(ms, labelFn, everyMs = 0) {
  const frames = [];
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const t = Date.now() - t0;
    const b64 = await page.shot();
    frames.push({ b64, t, label: labelFn(t) });
    const wait = everyMs - (Date.now() - t0 - t);
    if (wait > 0) await sleep(wait);
  }
  return frames;
}
const pick = (frames, n) => (frames.length <= n ? frames : Array.from({ length: n }, (_, i) => frames[Math.round((i * (frames.length - 1)) / (n - 1))]));
async function sheets(frames, name, per = 12) {
  for (let i = 0; i < frames.length; i += per) await b.sheet(frames.slice(i, i + per), join(out, `${name}-${String(i / per + 1)}.jpg`));
}
async function wheelRun(notches, everyMs, delta = 100) {
  for (let i = 0; i < notches; i++) { await page.wheel(delta); await sleep(everyMs); }
}

try {
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__marks = {}; new MutationObserver(() => { const h = document.querySelector('.hero'); if (h && h.classList.contains('is-3d') && !window.__marks.is3d) window.__marks.is3d = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });` });

  /* 1) Učitavanje */
  const tNav = Date.now();
  await page.goto(URL);
  let load = await shootFor(5600, (t) => `ucitavanje ${f(t / 1000)}s`, 115);
  if (want("load")) await sheets(pick(load, 24), "1-ucitavanje");
  await page.waitFor("!!window.__LADRIA_HERO__");
  console.log("MARKS " + (await page.eval("JSON.stringify({ is3d: window.__marks.is3d, gpu: (() => { const g = document.createElement('canvas').getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })(), dpr: devicePixelRatio, pin: innerHeight * 2.6 })")));
  await page.eval(TEL);
  await sleep(1500);

  /* 2) Mirovanje (d = 0) */
  if (want("idle")) {
    await telStart(); await sleep(8000);
    const rows = await telStop();
    frameStats(rows, "mirovanje");
    const px = rows.map((r) => (r[6] * 0.5 + 0.5) * 1440), py = rows.map((r) => (-r[7] * 0.5 + 0.5) * 900);
    const rng = (a) => f(Math.max(...a) - Math.min(...a), 1);
    console.log(`MIROVANJE 8 s: bočica na ekranu x raspon ${rng(px)} px, y raspon ${rng(py)} px; nagib X ${rng(rows.map((r) => r[8] * 57.3))}°, okret Y ${rng(rows.map((r) => r[9] * 57.3))}°, nagib Z ${rng(rows.map((r) => r[10] * 57.3))}° (Z od ${f(Math.min(...rows.map((r) => r[10] * 57.3)), 1)} do ${f(Math.max(...rows.map((r) => r[10] * 57.3)), 1)}); kamera x ${rng(rows.map((r) => r[11] * 100))} cm, y ${rng(rows.map((r) => r[12] * 100))} cm`);
    writeFileSync(join(out, "tel-idle.json"), JSON.stringify(rows));
    await sheets(await shootFor(4200, (t) => `mirovanje +${f(t / 1000)}s`, 350), "2-mirovanje");
    // miš preko vode
    const fr = [];
    for (let i = 0; i <= 11; i++) { await page.mouse("mouseMoved", 250 + i * 85, 640 - Math.sin(i / 11 * Math.PI) * 120); await sleep(110); fr.push({ b64: await page.shot(), label: `mis korak ${i}` }); }
    await sheets(fr, "2b-mis");
    await page.mouse("mouseMoved", 700, 120);
    await sleep(1200);
  }

  /* 3) Kotačić: normalan tempo, samo telemetrija (čisti fps i krivulje) */
  if (want("wheel")) {
    await telStart();
    await wheelRun(27, 150); await sleep(3200);
    const down = await telStop();
    frameStats(down, "zaron (kotačić 100px/150ms)");
    table(down, "ZARON kotačićem, 100 px svakih 150 ms (≈670 px/s)");
    writeFileSync(join(out, "tel-down.json"), JSON.stringify(down));
    await telStart();
    await wheelRun(27, 150, -100); await sleep(3200);
    const up = await telStop();
    frameStats(up, "izron (kotačić natrag)");
    table(up, "IZRON kotačićem natrag", 300);
    writeFileSync(join(out, "tel-up.json"), JSON.stringify(up));
  }

  /* 4) Isti zaron sa sličicama (film) */
  if (want("film")) {
    await page.eval("window.scrollTo(0,0)"); await sleep(2500);
    await telStart();
    const p = wheelRun(27, 150);
    const fr = await shootFor(7600, () => "", 0);
    await p;
    const rows = await telStop();
    // oznaka: vrijeme + dive iz telemetrije
    const t0 = rows[0][0];
    fr.forEach((x) => { const r = rows.find((r) => r[0] - t0 >= x.t) ?? rows.at(-1); x.label = `${f(x.t / 1000)}s d=${f(r[2])}`; });
    console.log(`FILM: ${fr.length} sličica u 6.2 s`);
    await sheets(pick(fr, 36), "4-zaron-film");
    // natrag
    const p2 = wheelRun(27, 150, -100);
    const fr2 = await shootFor(7600, (t) => `natrag ${f(t / 1000)}s`, 0);
    await p2;
    await sheets(pick(fr2, 24), "4b-izron-film");
  }

  /* 5) Brzi scroll (trzaj kotačića): 21 korak u ~0.7 s */
  if (want("fast")) {
    await page.eval("window.scrollTo(0,0)"); await sleep(2500);
    await telStart();
    const p = wheelRun(27, 30);
    const fr = await shootFor(4500, () => "", 0);
    await p;
    const rows = await telStop();
    const t0 = rows[0][0];
    fr.forEach((x) => { const r = rows.find((r) => r[0] - t0 >= x.t) ?? rows.at(-1); x.label = `brzo ${f(x.t / 1000)}s d=${f(r[2])}`; });
    table(rows, "BRZI scroll (2100 px u ~0.7 s)", 200);
    writeFileSync(join(out, "tel-fast.json"), JSON.stringify(rows));
    await sheets(pick(fr, 24), "5-brzi-scroll");
  }

  /* 6) Gusti koraci oko urona, smireno stanje (d 0.20 → 0.72) */
  if (want("steps")) {
    const fr = [];
    for (let i = 0; i < 24; i++) {
      const d = 0.14 + (i / 23) * 0.8;
      await page.eval(`window.scrollTo(0, ${Math.round(d * 2340)})`);
      await sleep(1700);
      const real = await page.eval("window.__LADRIA_HERO__.state.dive");
      fr.push({ b64: await page.shot({ scale: 0.5 }), label: `d=${f(real, 3)}` });
    }
    for (let i = 0; i < 24; i += 6) await b.sheet(fr.slice(i, i + 6), join(out, `6-koraci-${i / 6 + 1}.jpg`), { cols: 3, tw: 720, th: 450 });
  }
  if (page.logs.length) console.log("LOGS:\n" + [...new Set(page.logs)].join("\n"));
} finally {
  await b.close();
}
