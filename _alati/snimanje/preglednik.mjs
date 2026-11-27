// 3D preglednik proizvoda: provjera plana mjerenjem.
// node preglednik.mjs [ulaz,velicina,natpis] [mobile]
//   ulaz     – ulazni okret: koliko ga se odigra dok je platno još prozirno
//   velicina – koliki dio pozornice zauzima predmet (stvarni obris), po oblicima ambalaže, kroz okret
//   natpis   – "Povuci za okretanje": nestaje li nakon prvog povlačenja i ostaje li skriven
// Treba window.__LADRIA_VIEWER__ (preglednik ga izlaže za pregled, kao ostale scene).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, outDir, stats, f } from "./cdp.mjs";

const BASE = process.env.BASE ?? "http://localhost:8766/";
const out = outDir(process.env.OUT ?? "preglednik");
const only = process.argv[2] ?? "all";
const mobile = process.argv[3] === "mobile";
const want = (k) => only === "all" || only.split(",").includes(k);
const opts = mobile ? { width: 390, height: 844, mobile: true, dsf: 2 } : {};
const VH = mobile ? 844 : 900;

const REC = `window.__pv = []; (function t(n) { const c = document.querySelector('[data-viewer]'), h = document.querySelector('[data-viewer-hint]'), s = document.querySelector('[data-stage]');
  if (c && window.__pvOn) { const cs = getComputedStyle(c), hs = getComputedStyle(h), P = window.__LADRIA_VIEWER__;
    window.__pv.push([n, c.hidden ? 0 : 1, +cs.opacity, cs.visibility === 'visible' ? 1 : 0, s.classList.contains('is-loading') ? 1 : 0, h.hidden ? -1 : +hs.opacity, P ? P.pivot.rotation.y : null, new DOMMatrix(cs.transform).a]); }
  requestAnimationFrame(t); })(0);`;
// stvarni obris predmeta na ekranu (svi vrhovi mreže), u koordinatama prozora
const BOX = `(() => { const P = window.__LADRIA_VIEWER__, cam = P.camera, V = cam.position.constructor, v = new V(), c = P.renderer.domElement.getBoundingClientRect();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  P.pivot.traverse((o) => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).project(cam);
      const x = c.left + (v.x * 0.5 + 0.5) * c.width, y = c.top + (-v.y * 0.5 + 0.5) * c.height; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
  const h = document.querySelector('[data-viewer-hint]').getBoundingClientRect();
  return { box: [x0, y0, x1, y1], c: [c.left, c.top, c.right, c.bottom], rot: P.pivot.rotation.y, hint: [h.left, h.top, h.right, h.bottom] }; })()`;
const open3d = async (page, id) => {
  await page.goto(BASE + "product.html?id=" + id); await page.waitFor("!!document.querySelector('.pdp-thumb--3d')"); await sleep(3500);
  await page.eval("document.querySelector('[data-stage]').scrollIntoView({ block: 'center' })"); await sleep(600);
  await page.eval("window.__pvOn = true; document.querySelector('.pdp-thumb--3d').click()");
  await page.waitFor("!!window.__LADRIA_VIEWER__");
};
const drag = async (page, x, y, dx, dy, steps = 12) => {
  if (mobile) {
    await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= steps; i++) { await page.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps }] }); await sleep(16); }
    await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse("mouseMoved", x, y); await page.mouse("mousePressed", x, y, { down: true });
    for (let i = 1; i <= steps; i++) { await page.mouse("mouseMoved", x + (dx * i) / steps, y + (dy * i) / steps, { down: true }); await sleep(16); }
    await page.mouse("mouseReleased", x + dx, y + dy);
  }
};
const shotFile = async (page, name) => { const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 88 }); const p = join(out, name); writeFileSync(p, Buffer.from(r.data, "base64")); console.log("  SLIKA " + p); };

/* ---------- Ulazni okret ---------- */
if (want("ulaz")) {
  console.log(`\n== PREGLEDNIK: ulazni okret (${mobile ? "mobitel 390×844" : "1440×900"}) ==`);
  for (const id of ["regenerative-cream", "instant-revitalizing-serum"]) {
    const b = await launch(opts); const { page } = b;
    try {
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: REC });
      await page.goto(BASE + "product.html?id=" + id); await page.waitFor("!!document.querySelector('.pdp-thumb--3d')"); await sleep(3500);
      await page.eval("document.querySelector('[data-stage]').scrollIntoView({ block: 'center' })"); await sleep(600);
      const tClick = await page.eval("window.__pvOn = true; document.querySelector('.pdp-thumb--3d').click(); performance.now()");
      const film = []; const t0 = Date.now();
      while (Date.now() - t0 < 4200) { film.push({ b64: await page.shot(), label: `+${f((Date.now() - t0) / 1000)} s` }); }
      await sleep(1500);
      const rows = JSON.parse(await page.eval("JSON.stringify(window.__pv)")).filter((r) => r[0] >= tClick);
      const first = rows.find((r) => r[6] != null);
      if (!first) { console.log(`  ${id}: preglednik nije nastao`); continue; }
      // ulazni okret je 0,6 rad (product-viewer.js); kraj = model unutar 0,6° od krajnjeg položaja
      const rot = rows.filter((r) => r[6] != null); const r0 = first[6], total = 0.6;
      const done = rot.find((r) => r[6] - r0 >= total - 0.0105), begin = rot.find((r) => r[6] - r0 > 0.002);
      const away = done && rot.find((r) => r[0] > done[0] && r[6] - r0 > total + 0.0105);
      console.log(`  ${id}: klik → prva 3D sličica ${f((first[0] - tClick) / 1000)} s (kotačić čekanja ${rows.some((r) => r[4]) ? "prikazan" : "nije"}); ulazni okret ${f(total * 57.3, 1)}°: kreće @${begin ? f((begin[0] - first[0]) / 1000) : "?"} s, smiren @${done ? f((done[0] - first[0]) / 1000) : "nikad (samostalna vrtnja ga preuzme)"} s`);
      console.log("    t od prve sličice | okreta odrađeno | prozirnost platna | mjerilo");
      let nx = 0; for (const r of rot) { const t = r[0] - first[0]; if (t < nx) continue; nx += 100; if (t > 1500) break;
        console.log(`    ${f(t / 1000).padStart(5)} s | ${f(((r[6] - r0) / total) * 100, 0).padStart(4)} % | ${f(r[2])} | ${f(r[7], 3)}`); }
      for (const op of [0.5, 0.9]) { const r = rot.find((x) => x[2] >= op && x[3]); if (r) console.log(`    platno ${op * 100} % vidljivo @${f((r[0] - first[0]) / 1000)} s: okreta je već prošlo ${f(((r[6] - r0) / total) * 100, 0)} % (${f((r[6] - r0) * 57.3, 1)}° od ${f(total * 57.3, 1)}°)`); }
      console.log(`    model miruje prema kupcu: ${done ? (away ? f((away[0] - done[0]) / 1000) + " s (zatim samostalna vrtnja)" : "do kraja snimke") : "ne miruje"}`);
      const d = rot.slice(1).map((r, i) => r[0] - rot[i][0]), s = stats(d);
      console.log(`    fps od prve sličice: ${f(1000 / s.mean, 1)}, najduža sličica ${f(s.max, 0)} ms, > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`);
      const n = Math.min(film.length, 12);
      await b.sheet(Array.from({ length: n }, (_, i) => film[Math.round((i * (film.length - 1)) / (n - 1))]), join(out, `ulaz-${id}${mobile ? "-mob" : ""}.jpg`), mobile ? { cols: 6, tw: 240, th: 520 } : { cols: 4, tw: 480, th: 300 });
      if (page.logs.length) console.log("    LOGS: " + [...new Set(page.logs)].join(" | "));
    } finally { await b.close(); }
  }
}

/* ---------- Veličina predmeta u kadru ---------- */
if (want("velicina")) {
  console.log(`\n== PREGLEDNIK: veličina predmeta u kadru (${mobile ? "mobitel 390×844" : "1440×900"}) ==`);
  const ids = { jar: "regenerative-cream", tube: "eye-cream", dropper: "instant-revitalizing-serum", mist: "restorative-mist", sachet: "regenerative-sheet-masks", patches: "eye-patches", box: "hydra-boost-kit", duo: "skin-revival-duo" };
  const b = await launch(opts); const { page } = b;
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__pv = [];" });
    for (const [shape, id] of Object.entries(ids)) {
      await open3d(page, id); await sleep(2600);
      const sam = []; const t0 = Date.now();
      while (Date.now() - t0 < 9500) { sam.push(await page.eval(BOX)); await sleep(180); } // samostalna vrtnja: oko pola kruga
      const c = sam[0].c, W = c[2] - c[0], H = c[3] - c[1];
      const hs = sam.map((s) => (s.box[3] - s.box[1]) / H), ws = sam.map((s) => (s.box[2] - s.box[0]) / W);
      const margin = Math.min(...sam.map((s) => Math.min(s.box[0] - c[0], c[2] - s.box[2], s.box[1] - c[1], c[3] - s.box[3])));
      const hintGap = Math.min(...sam.map((s) => s.hint[1] - s.box[3]));
      console.log(`  ${shape.padEnd(8)} pozornica ${Math.round(W)}×${Math.round(H)}: visina ${f(Math.min(...hs) * 100, 0)}–${f(Math.max(...hs) * 100, 0)} %, širina ${f(Math.min(...ws) * 100, 0)}–${f(Math.max(...ws) * 100, 0)} % pozornice; do ruba najmanje ${f(margin, 0)} px; razmak dna predmeta do natpisa ${f(hintGap, 0)} px; okret ${f((sam.at(-1).rot - sam[0].rot) * 57.3, 0)}°`);
      if (["jar", "box", "dropper"].includes(shape)) {
        await shotFile(page, `velicina-${shape}${mobile ? "-mob" : ""}.jpg`);
        // krajnji položaji kamere (povlačenje gore i dolje)
        const cx = (c[0] + c[2]) / 2, cy = (c[1] + c[3]) / 2;
        const ex = [];
        for (const dy of [170, -340]) { await drag(page, cx, cy - dy / 2, 6, dy, 20); await sleep(700); const s = await page.eval(BOX); ex.push(Math.min(s.box[0] - c[0], c[2] - s.box[2], s.box[1] - c[1], c[3] - s.box[3])); }
        console.log(`           pogled odozgo / u razini: do ruba ${f(ex[0], 0)} / ${f(ex[1], 0)} px`);
      }
    }
    if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}

/* ---------- Natpis "Povuci za okretanje" ---------- */
if (want("natpis")) {
  console.log(`\n== PREGLEDNIK: natpis "Povuci za okretanje" (${mobile ? "mobitel, dodir" : "1440×900, miš"}) ==`);
  const b = await launch(opts); const { page } = b;
  const hint = () => page.eval("(() => { const h = document.querySelector('[data-viewer-hint]'), s = getComputedStyle(h); return [h.hidden, +s.opacity, s.visibility, h.textContent.trim()]; })()");
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__pv = [];" });
    await open3d(page, "regenerative-cream"); await sleep(2500);
    let h = await hint(); console.log(`  nakon otvaranja: "${h[3]}", hidden=${h[0]}, prozirnost ${f(h[1])}, ${h[2]}`);
    const s = await page.eval(BOX), cx = (s.c[0] + s.c[2]) / 2, cy = (s.c[1] + s.c[3]) / 2;
    const rot0 = s.rot;
    await drag(page, cx - 60, cy, 120, 0);
    const seq = []; for (let i = 0; i < 6; i++) { await sleep(110); const x = await hint(); seq.push(f(x[1])); }
    h = await hint(); const rot1 = (await page.eval(BOX)).rot;
    console.log(`  nakon povlačenja (model okrenut za ${f((rot1 - rot0) * 57.3, 0)}°): prozirnost kroz 0,7 s: ${seq.join(" → ")}; na kraju ${f(h[1])}, ${h[2]}`);
    await sleep(600);
    await page.eval("document.querySelector('.pdp-thumb').click()"); await sleep(1300);
    await page.eval("document.querySelector('.pdp-thumb--3d').click()"); await sleep(1500);
    h = await hint(); console.log(`  fotografija → ponovno 3D: hidden=${h[0]}, prozirnost ${f(h[1])}, ${h[2]} ${h[0] || h[2] === "hidden" || h[1] < 0.02 ? "(ostaje skriven)" : "(PONOVNO SE POKAZAO)"}`);
    await shotFile(page, `natpis-nakon${mobile ? "-mob" : ""}.jpg`);
    // drugi proizvod, bez povlačenja: natpis ostaje dok se ne povuče; klik bez pomaka ga ne smije sakriti
    await open3d(page, "eye-cream"); await sleep(2500);
    h = await hint(); const before = h[1];
    await page.mouse("mouseMoved", cx, cy); await sleep(200);
    if (!mobile) { await page.mouse("mousePressed", cx, cy, { down: true }); await page.mouse("mouseReleased", cx, cy); await sleep(700); }
    h = await hint(); console.log(`  novi proizvod: prije ${f(before)}, nakon klika bez povlačenja ${f(h[1])} (${h[2]})`);
    if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}
