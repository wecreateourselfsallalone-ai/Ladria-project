// Obala (O nama): provjera plana mjerenjem.
// node obala.mjs [ulaz,kamera,scroll,natpis,pjena,lako]
//   ulaz   – prilaz kamere pri učitavanju: koliko ga se vidi dok se platno pretapa
//   kamera – vidi li se kretanje u pogledu od 3 i 5 s (pomak orijentira po ekranu kroz 50 s)
//   scroll – pomak kamere dok se sekcija skrola kotačićem
//   natpis – veličina slova i kontrast natpisa na bočici u kadru 16:7 (dsf 1 i 2)
//   pjena  – rub pjene i zapljuskivanje kroz vrijeme (kamera zamrznuta), film izreza
//   lako   – fps lakše verzije (mobitel; slabije računalo; uz usporen procesor)
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, outDir, stats, f } from "./cdp.mjs";

const BASE = process.env.BASE ?? "http://localhost:8766/";
const out = outDir(process.env.OUT ?? "obala");
const only = process.argv[2] ?? "all";
const want = (k) => only === "all" || only.split(",").includes(k);

// Orijentiri u sceni → položaj na platnu (px). Radi u stranici.
const SHORE = `
  const S = window.__LADRIA_SHORE__, cam = S.camera, V = cam.position.constructor, cv = S.renderer.domElement;
  const bottle = S.scene.children.find((o) => o.isGroup);
  const px = (x, y, z) => { const v = new V(x, y, z).project(cam); return [(v.x * 0.5 + 0.5) * cv.clientWidth, (-v.y * 0.5 + 0.5) * cv.clientHeight]; };
  const by = bottle.position.y;
  const MARKS = { cep: [0, by + 0.742, 0], dno: [0, by, 0], oblutakD: [1.5, 0.12, -0.6], oblutakL: [-1.75, 0.08, -0.75], sunce: [-85, 100, -482], moreBlizu: [-1.3, 0, 1.2], moreDaleko: [6, 0, -40] };
`;
const TEL = `(() => { ${SHORE}
  window.__tel = { rows: [], on: false };
  const tick = (now) => {
    if (window.__tel.on) { const r = [now, scrollY, Math.atan2(cam.position.x, cam.position.z) * 57.2958, Math.hypot(cam.position.x, cam.position.z), cam.position.y];
      for (const k in MARKS) r.push(...px(...MARKS[k])); window.__tel.rows.push(r); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick); return Object.keys(MARKS);
})()`;
const telStart = (page) => page.eval("window.__tel.rows = []; window.__tel.on = true; 1");
const telStop = async (page) => JSON.parse(await page.eval("window.__tel.on = false; JSON.stringify(window.__tel.rows)"));
const fpsLine = (ts, label) => {
  const d = ts.slice(1).map((t, i) => t - ts[i]); const s = stats(d);
  console.log(`  FPS ${label}: ${f(1000 / s.mean, 1)} fps, dt p50 ${f(s.p50, 1)} p95 ${f(s.p95, 1)} max ${f(s.max, 1)} ms, > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`);
};
const frameRect = (page) => page.eval("(() => { const r = document.querySelector('.shore-frame').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()");
// izrez kadra u punoj razlučivosti; r je u koordinatama prozora (clip traži koordinate dokumenta)
async function crop(page, r, scale = 1, format = "png") {
  const [sx, sy] = await page.eval("[scrollX, scrollY]");
  return (await page.send("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality: 90 } : {}), clip: { x: r.x + sx, y: r.y + sy, width: r.w, height: r.h, scale } })).data;
}
const save = (name, b64) => { const p = join(out, name); writeFileSync(p, Buffer.from(b64, "base64")); console.log("  SLIKA " + p); };
async function openShore(b, { center = true } = {}) {
  const { page } = b;
  await page.goto(BASE + "about.html"); await page.waitFor("!!window.__LADRIA_SHORE__ && !!document.querySelector('.shore.is-3d')"); await sleep(3200);
  if (center) { const y = await page.eval("(() => { const r = document.querySelector('.shore-frame').getBoundingClientRect(); return Math.max(0, Math.round(r.top + scrollY - (innerHeight - r.height) / 2)); })()");
    await page.eval(`window.scrollTo(0, ${y})`); await sleep(1500); }
}

/* ---------- Ulaz: prilaz kamere prema pretapanju platna ---------- */
if (want("ulaz")) {
  console.log("\n== OBALA: ulaz (prilaz kamere dok se platno pojavljuje) ==");
  const b = await launch(); const { page } = b;
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__in = []; (function t(n) { const S = window.__LADRIA_SHORE__, c = document.querySelector('.shore-canvas'), fr = document.querySelector('.shore-frame');
      if (S && c) window.__in.push([n, Math.hypot(S.camera.position.x, S.camera.position.z), +getComputedStyle(c).opacity, getComputedStyle(fr).clipPath]); if (n < 15000) requestAnimationFrame(t); })(0);` });
    await page.goto(BASE + "about.html"); await page.waitFor("!!window.__LADRIA_SHORE__"); await sleep(5000);
    const rows = JSON.parse(await page.eval("JSON.stringify(window.__in)"));
    const t0 = rows[0][0], rEnd = rows.at(-1)[1], r0 = rows[0][1];
    console.log(`  prva 3D sličica @${f(t0 / 1000)} s od početka učitavanja; prilaz: polumjer ${f(r0)} → ${f(rEnd)}`);
    console.log("  t od prve sličice | prilaz odrađen | prozirnost platna | okvir (clip-path)");
    let nx = 0; for (const r of rows) { const t = r[0] - t0; if (t < nx) continue; nx += 200; if (t > 3200) break;
      console.log(`  ${f(t / 1000).padStart(5)} s | ${f(((r0 - r[1]) / (r0 - rEnd)) * 100, 0).padStart(4)} % | ${f(r[2])} | ${r[3]}`); }
    const at = (op) => rows.find((r) => r[2] >= op);
    for (const op of [0.5, 0.9]) { const r = at(op); console.log(`  platno ${op * 100} % vidljivo @${f((r[0] - t0) / 1000)} s: prilaza je već prošlo ${f(((r0 - r[1]) / (r0 - rEnd)) * 100, 0)} %`); }
  } finally { await b.close(); }
}

/* ---------- Kamera: kretanje u pogledu od 3 i 5 s ---------- */
if (want("kamera")) {
  console.log("\n== OBALA: kretanje kamere u mirovanju (bez scrolla) ==");
  const b = await launch(); const { page } = b;
  try {
    await openShore(b);
    const names = await page.eval(TEL);
    const fr = await frameRect(page);
    console.log(`  kadar ${Math.round(fr.w)}×${Math.round(fr.h)} px`);
    await telStart(page);
    const film = []; const T = 50000, t0 = Date.now();
    while (Date.now() - t0 < T) { const t = Date.now() - t0; if (film.length < 12 && t >= film.length * 1000) film.push({ b64: await crop(page, fr, 1, "jpeg"), label: `+${f(t / 1000, 1)} s` }); await sleep(100); }
    const rows = await telStop(page);
    fpsLine(rows.map((r) => r[0]), "obala (GTAO + SMAA), 50 s");
    await b.sheet(film, join(out, "kamera-12s.jpg"), { cols: 4, tw: 640, th: Math.round((640 * fr.h) / fr.w) });
    writeFileSync(join(out, "tel-kamera.json"), JSON.stringify({ names, rows }));
    const T0 = rows[0][0], at = (ms) => rows.find((r) => r[0] - T0 >= ms);
    const ang = rows.map((r) => r[2]);
    console.log(`  kut kamere: ${f(Math.min(...ang), 1)}° do ${f(Math.max(...ang), 1)}° (raspon ${f(Math.max(...ang) - Math.min(...ang), 1)}°), visina ${f(Math.min(...rows.map((r) => r[4])), 3)}–${f(Math.max(...rows.map((r) => r[4])), 3)}`);
    for (const win of [3000, 5000]) {
      // pomak svakog orijentira po ekranu unutar prozora + pomak pozadine prema bočici (paralaksa)
      const per = names.map(() => []), par = [], angs = [];
      for (let s = 0; s + win <= 48000; s += 500) {
        const a = at(s), c = at(s + win); if (!a || !c) break;
        names.forEach((_, i) => per[i].push(Math.hypot(c[5 + i * 2] - a[5 + i * 2], c[6 + i * 2] - a[6 + i * 2])));
        const iS = names.indexOf("sunce"), iB = names.indexOf("cep");
        par.push(Math.abs((c[5 + iS * 2] - c[5 + iB * 2]) - (a[5 + iS * 2] - a[5 + iB * 2])));
        angs.push(Math.abs(c[2] - a[2]));
      }
      console.log(`  prozor ${win / 1000} s (${par.length} prozora kroz 48 s):`);
      const line = (label, a) => { const s = stats(a); console.log(`    ${label.padEnd(26)} min ${f(s.min, 1).padStart(6)}  medijan ${f(s.p50, 1).padStart(6)}  max ${f(s.max, 1).padStart(6)} px   prozora s pomakom < 8 px: ${Math.round((a.filter((x) => x < 8).length / a.length) * 100)} %`); };
      names.forEach((n, i) => line(n, per[i]));
      line("sunce prema bočici (paralaksa)", par);
      const sa = stats(angs); console.log(`    okret kamere: min ${f(sa.min, 2)}°, medijan ${f(sa.p50, 2)}°, max ${f(sa.max, 2)}°`);
    }
  } finally { await b.close(); }
}

/* ---------- Scroll: pomak kamere dok sekcija prolazi ekranom ---------- */
if (want("scroll")) {
  console.log("\n== OBALA: kamera pri scrollu kotačićem (100 px svakih 150 ms) ==");
  const b = await launch(); const { page } = b;
  try {
    await openShore(b, { center: false });
    await page.eval(TEL); await telStart(page);
    const film = [];
    for (let i = 0; i < 14; i++) { await page.wheel(100); await sleep(150); if (i % 2 === 1) film.push({ b64: await page.shot(), label: `kotačić ${i + 1}` }); }
    await sleep(1200);
    const rows = await telStop(page);
    await b.sheet(film, join(out, "scroll.jpg"), { cols: 4, tw: 480, th: 300 });
    fpsLine(rows.map((r) => r[0]), "obala pri scrollu");
    const T0 = rows[0][0]; let nx = 0;
    console.log("    t(s)  scrollY  kut(°)  brzina okreta(°/s)");
    let prev = null; const sp = [];
    for (const r of rows) { const t = r[0] - T0; if (t < nx) continue; nx += 200;
      const v = prev ? (r[2] - prev[2]) / ((r[0] - prev[0]) / 1000) : 0; if (prev) sp.push(Math.abs(v));
      console.log(`   ${f(t / 1000).padStart(5)} ${String(Math.round(r[1])).padStart(7)} ${f(r[2], 1).padStart(7)} ${f(v, 1).padStart(8)}`); prev = r; }
    // trzaji: promjena kuta po sličici
    const d = rows.slice(1).map((r, i) => Math.abs(r[2] - rows[i][2])); const s = stats(d);
    console.log(`  kut po sličici: medijan ${f(s.p50, 3)}°, p99 ${f(s.p99, 3)}°, max ${f(s.max, 3)}°; ukupno ${f(Math.abs(rows.at(-1)[2] - rows[0][2]), 1)}° za ${Math.round(rows.at(-1)[1] - rows[0][1])} px scrolla`);
  } finally { await b.close(); }
}

/* ---------- Natpis na bočici ---------- */
if (want("natpis")) {
  console.log("\n== OBALA: natpis na bočici (kadar 16:7) ==");
  for (const dsf of [1, 2]) {
    const b = await launch({ dsf }); const { page } = b;
    try {
      await openShore(b);
      const fr = await frameRect(page);
      for (let k = 0; k < 3; k++) {
        // geometrija natpisa na platnu: visina verzala "L'ADRIA" i sitnog retka, okvir etikete
        const g = await page.eval(`(() => { ${SHORE}
          // mjere s platna etikete u shore-scene.js (1024×800): "L'ADRIA" 176 px na y = 330, sitni redak 46 px na y = 524
          const R = 0.2018, yL = by + 0.25 + (0.5 - 330 / 800) * 0.22, capL = (${process.env.FONT ?? 176} * 0.63 / 800) * 0.22, yS = by + 0.25 + (0.5 - 524 / 800) * 0.22, capS = (46 * 0.727 / 800) * 0.22;
          const h = (y, c) => Math.abs(px(0, y + c / 2, R)[1] - px(0, y - c / 2, R)[1]);
          const arc = (u) => { const a = (u - 0.5) * 1.4; return [Math.sin(a) * R, Math.cos(a) * R]; };
          const [xa, za] = arc(0.2), [xb, zb] = arc(0.8); // srednjih 60 % širine etikete, visina verzala + 10 %
          const p1 = px(xa, yL + capL * 0.55, za), p2 = px(xb, yL - capL * 0.55, zb), c = cv.getBoundingClientRect();
          return { capL: h(yL, capL), capS: h(yS, capS), kut: Math.atan2(cam.position.x, cam.position.z) * 57.2958, text: { x: c.left + Math.min(p1[0], p2[0]), y: c.top + Math.min(p1[1], p2[1]), w: Math.abs(p2[0] - p1[0]), h: Math.abs(p2[1] - p1[1]) },
            boca: { x: c.left + px(-0.26, 0, 0)[0], y: c.top + px(0, by + 0.8, 0)[1], w: px(0.26, 0, 0)[0] - px(-0.26, 0, 0)[0], h: px(0, by - 0.04, 0)[1] - px(0, by + 0.8, 0)[1] } }; })()`);
        const shot = await crop(page, g.text, 1);
        const c = await page.eval(`(async () => { const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
          const img = new Image(); img.src = 'data:image/png;base64,${shot}'; await img.decode();
          const cn = document.createElement('canvas'); cn.width = img.width; cn.height = img.height; const x = cn.getContext('2d'); x.drawImage(img, 0, 0);
          const d = x.getImageData(0, 0, img.width, img.height).data, ls = [];
          for (let i = 0; i < d.length; i += 4) ls.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
          ls.sort((a, b) => a - b); const q = (p) => ls[Math.floor(p * (ls.length - 1))], cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          return { w: img.width, h: img.height, tamno2: cr(q(0.02), q(0.8)), tamno10: cr(q(0.1), q(0.8)), podloga: q(0.8), slovo: q(0.02) }; })()`);
        console.log(`  dsf ${dsf}, kut kamere ${f(g.kut, 1)}°: verzal "L'ADRIA" ${f(g.capL, 1)} px (CSS), sitni redak ${f(g.capS, 1)} px; kontrast poteza slova prema staklu: najtamnijih 2 % ${f(c.tamno2, 1)}:1, najtamnijih 10 % ${f(c.tamno10, 1)}:1 (svjetlina stakla ${f(c.podloga, 2)}, slova ${f(c.slovo, 2)}; izrez ${c.w}×${c.h})`);
        if (k === 0) { save(`natpis-dsf${dsf}-bocica-x3.png`, await crop(page, g.boca, 3)); save(`natpis-dsf${dsf}-kadar.jpg`, await crop(page, fr, 1, "jpeg")); }
        await sleep(6000); // drugi položaj kamere
      }
    } finally { await b.close(); }
  }
}

/* ---------- Pjena i zapljuskivanje ---------- */
if (want("pjena")) {
  console.log("\n== OBALA: pjena i zapljuskivanje kroz vrijeme (kamera zamrznuta) ==");
  const b = await launch(); const { page } = b;
  try {
    await openShore(b); await sleep(1500);
    // kamera stane (samo u ovom mjerenju): ostaje samo gibanje vode
    await page.eval("(() => { const c = window.__LADRIA_SHORE__.camera; c.position.set = () => c.position; c.lookAt = () => {}; })()");
    // dva izreza uz crtu mora: desni oblutak i lijevi rub kamena (stepenica)
    const regions = await page.eval(`(() => { ${SHORE} const c = cv.getBoundingClientRect();
      const box = (x0, x1, z0, z1) => { const p = [[x0, 0, z0], [x1, 0, z0], [x0, 0, z1], [x1, 0, z1], [x0, 0.16, z0], [x1, 0.16, z0]].map((q) => px(...q));
        const l = Math.max(0, Math.min(...p.map((q) => q[0]))), r = Math.min(cv.clientWidth, Math.max(...p.map((q) => q[0]))), t = Math.max(0, Math.min(...p.map((q) => q[1]))), b = Math.min(cv.clientHeight, Math.max(...p.map((q) => q[1])));
        return { x: c.left + l, y: c.top + t, w: r - l, h: b - t }; };
      return { oblutak: box(0.85, 2.2, -1.2, 0.0), kamen: box(-1.9, -0.55, -0.5, 0.9) }; })()`);
    for (const [name, r] of Object.entries(regions)) {
      console.log(`  izrez "${name}": ${Math.round(r.w)}×${Math.round(r.h)} px`);
      const shots = []; const t0 = Date.now();
      while (Date.now() - t0 < 16500) { const t = Date.now() - t0; shots.push({ t, b64: await crop(page, r, 1) }); const w = 350 - (Date.now() - t0 - t); if (w > 0) await sleep(w); }
      // maska "pjene" (svijetlo i gotovo neutralno) po sličici; zona zapljuskivanja = pikseli koji su pjena
      // u nekim sličicama, a u drugima nisu (osunčani kamen je svijetao stalno, pa ne ulazi)
      await page.eval("window.__fm = []; 1");
      for (const s of shots) await page.eval(`(async () => { const img = new Image(); img.src = 'data:image/png;base64,${s.b64}'; await img.decode(); const cn = document.createElement('canvas'); cn.width = img.width; cn.height = img.height; const x = cn.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, img.width, img.height).data, m = new Uint8Array(d.length / 4);
        for (let i = 0; i < m.length; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); m[i] = mn > 140 && mx - mn < 40 ? 1 : 0; }
        window.__fm.push(m); return 1; })()`);
      const z = JSON.parse(await page.eval(`(() => { const F = window.__fm, n = F[0].length, cnt = new Uint16Array(n); for (const m of F) for (let i = 0; i < n; i++) cnt[i] += m[i];
        let zone = 0, always = 0; for (let i = 0; i < n; i++) { if (cnt[i] === F.length) always++; else if (cnt[i] > 0) zone++; }
        const series = F.map((m) => { let k = 0; for (let i = 0; i < n; i++) if (m[i] && cnt[i] < F.length) k++; return k; });
        return JSON.stringify({ n, zone, always, series }); })()`));
      const lit = z.series.map((k) => (k / z.zone) * 100), s = stats(lit);
      const sm = lit.map((_, i) => { const w = lit.slice(Math.max(0, i - 1), i + 2); return w.reduce((a, b) => a + b, 0) / w.length; });
      const peaks = []; for (let i = 4; i < sm.length - 4; i++) if (sm[i] >= Math.max(...sm.slice(i - 4, i + 5))) peaks.push(shots[i].t / 1000);
      console.log(`    zona zapljuskivanja (pikseli koji su čas pjena, čas voda): ${z.zone} px = ${f((z.zone / z.n) * 100, 1)} % izreza; stalno svijetlo: ${z.always} px`);
      console.log(`    pjenom pokriveno ${f(s.min, 0)}–${f(s.max, 0)} % te zone (medijan ${f(s.p50, 0)} %); vrhovi @ ${peaks.map((p) => f(p, 1)).join(", ")} s${peaks.length > 1 ? ` → razmak ${f((peaks.at(-1) - peaks[0]) / (peaks.length - 1), 1)} s` : ""}`);
      console.log("    t(s): " + shots.filter((_, i) => i % 3 === 0).map((x) => f(x.t / 1000, 1)).join("  "));
      console.log("    pjena (% zone): " + lit.filter((_, i) => i % 3 === 0).map((x) => f(x, 0)).join("  "));
      // film: 12 sličica kroz jedan val (oko 8 s), uvećano
      const film = [];
      for (let i = 0; i < 12; i++) { const k = Math.min(shots.length - 1, i * 2); film.push({ b64: shots[k].b64, label: `+${f(shots[k].t / 1000, 1)} s` }); }
      const tw = Math.round(Math.min(640, r.w * 2.5));
      await b.sheet(film, join(out, `pjena-${name}.jpg`), { cols: 4, tw, th: Math.round((tw * r.h) / r.w) });
    }
  } finally { await b.close(); }
}

/* ---------- Lakša verzija: fps ---------- */
if (want("lako")) {
  console.log("\n== OBALA: lakša verzija (env.quality = low) ==");
  // jedna petlja po stranici (više njih bi u isti niz upisivalo iste sličice)
  const RAF = "window.__ts ??= []; if (!window.__tsLoop) { window.__tsLoop = true; (function t(n){ window.__ts.push(n); requestAnimationFrame(t); })(performance.now()); }";
  const measure = async (page, label) => { await page.eval(RAF); await sleep(400); await page.eval("window.__ts.length = 0"); await sleep(6000); fpsLine(JSON.parse(await page.eval("JSON.stringify(window.__ts)")), label); };
  { // puna verzija, za usporedbu (bez snimanja sličica, koje samo ruši fps)
    const b = await launch(); const { page } = b;
    try { await openShore(b); await measure(page, "puna verzija 1440×900 (GTAO + SMAA), za usporedbu"); } finally { await b.close(); }
  }
  { // mobitel
    const b = await launch({ width: 390, height: 844, mobile: true, dsf: 3 }); const { page } = b;
    try {
      await openShore(b);
      const info = await page.eval("(() => { const S = window.__LADRIA_SHORE__, c = S.renderer.domElement; return { css: [c.clientWidth, c.clientHeight], buf: [c.width, c.height], pr: S.renderer.getPixelRatio(), gtao: S.composer.passes[1].enabled, sjena: S.scene.children.find((o) => o.isDirectionalLight).shadow.mapSize.x }; })()");
      console.log(`  mobitel 390×844 (dsf 3): platno ${info.css.join("×")} CSS, ${info.buf.join("×")} px (omjer ${info.pr}), GTAO ${info.gtao ? "da" : "ne"}, sjena ${info.sjena}`);
      await measure(page, "mobitel, obala u kadru");
      const fr = await frameRect(page); save("lako-mobitel.jpg", await crop(page, fr, 2, "jpeg"));
      await page.send("Emulation.setCPUThrottlingRate", { rate: 4 }); await sleep(1500);
      await measure(page, "mobitel, procesor usporen ×4");
      await page.send("Emulation.setCPUThrottlingRate", { rate: 6 }); await sleep(1500);
      await measure(page, "mobitel, procesor usporen ×6");
      if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
    } finally { await b.close(); }
  }
  { // slabije stolno računalo: 4 jezgre → lakša verzija na punom kadru
    const b = await launch(); const { page } = b;
    try {
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 4 });" });
      await openShore(b);
      const info = await page.eval("(() => { const S = window.__LADRIA_SHORE__, c = S.renderer.domElement; return { css: [c.clientWidth, c.clientHeight], buf: [c.width, c.height], gtao: S.composer.passes[1].enabled }; })()");
      console.log(`  stolno računalo s 4 jezgre: platno ${info.css.join("×")} CSS, ${info.buf.join("×")} px, GTAO ${info.gtao ? "da" : "ne"}`);
      await measure(page, "stolno, lakša verzija");
      const fr = await frameRect(page); save("lako-stolno.jpg", await crop(page, fr, 1, "jpeg"));
      await page.send("Emulation.setCPUThrottlingRate", { rate: 4 }); await sleep(1500);
      await measure(page, "stolno, lakša verzija, procesor usporen ×4");
    } finally { await b.close(); }
  }
}
