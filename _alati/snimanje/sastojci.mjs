// Sastojci (O nama): provjera plana mjerenjem.
// node sastojci.mjs [odabir,scroll,ulaz,mobitel]
//   odabir  – mirovanje i svaki odabir: sjeda li oznaka na tuđi sastojak, sudaraju li se oznake,
//             izlazi li što preko ruba pozornice (uzorci kroz 10 s lebdenja)
//   scroll  – isto u pokretu, dok sekcija prolazi ekranom (kotačić 100 px / 150 ms)
//   ulaz    – ulaz jedan po jedan: kad koji sastojak naraste i je li tada u kadru
//   mobitel – raspored na 390×844, odabir dodirom
// Treba window.__LADRIA_INGR__ (scena ga izlaže za pregled, kao hero i obala).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, outDir, stats, f } from "./cdp.mjs";

const BASE = process.env.BASE ?? "http://localhost:8766/";
const out = outDir(process.env.OUT ?? "sastojci");
const only = process.argv[2] ?? "all";
const want = (k) => only === "all" || only.split(",").includes(k);
const NAMES = ["01 alge", "02 kolagen", "03 sol", "04 bilje"];

// Radi u stranici. snap(): okviri oznaka i sastojaka (stvarni obris: svi vrhovi mreže projicirani na ekran),
// koliko vrhova sastojka j pada pod oznaku i, presjeci oznaka, izlasci preko ruba.
const LIB = `
  window.__ingr = (() => {
    const I = window.__LADRIA_INGR__, cam = I.camera, V = cam.position.constructor, cv = I.renderer.domElement, v = new V();
    const tags = [...document.querySelectorAll('.ingr-tag')], stage = document.querySelector('.ingr-stage'), hint = document.querySelector('.ingr-hint');
    const R = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const cut = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    return {
      snap() {
        const c = cv.getBoundingClientRect(), tr = tags.map(R), st = R(stage), hr = R(hint);
        const hits = tags.map(() => [0, 0, 0, 0]), box = [];
        I.items.forEach((it, j) => {
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          it.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position;
            for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).project(cam);
              const x = c.left + (v.x * 0.5 + 0.5) * c.width, y = c.top + (-v.y * 0.5 + 0.5) * c.height;
              if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
              for (let i = 0; i < 4; i++) { const t = tr[i]; if (x > t[0] && x < t[2] && y > t[1] && y < t[3]) hits[i][j]++; } } });
          box.push([x0, y0, x1, y1]);
        });
        const tt = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) tt.push(cut(tr[i], tr[j]));
        return { t: performance.now(), y: scrollY, st, c: [c.left, c.top, c.right, c.bottom], tr, box, hits, tt,
          op: tags.map((t) => +getComputedStyle(t).opacity), hint: [+getComputedStyle(hint).opacity, getComputedStyle(hint).display !== 'none' ? Math.max(...tr.map((t) => cut(t, hr))) : 0],
          sc: I.items.map((it) => it.scale.x), enter: I.items.map((it) => it.userData.enter ?? 0), rot: I.root.rotation.y, active: tags.findIndex((t) => t.classList.contains('is-active')) };
      },
      rec: { rows: [], on: false },
    };
  })();
  (function t() { if (window.__ingr.rec.on) window.__ingr.rec.rows.push(window.__ingr.snap()); requestAnimationFrame(t); })();
  true`;
const snap = async (page) => JSON.parse(await page.eval("JSON.stringify(window.__ingr.snap())"));
const recStart = (page) => page.eval("window.__ingr.rec.rows = []; window.__ingr.rec.on = true; 1");
const recStop = async (page) => JSON.parse(await page.eval("window.__ingr.rec.on = false; JSON.stringify(window.__ingr.rec.rows)"));
const shotFile = async (page, name, quality = 88) => { const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality }); const p = join(out, name); writeFileSync(p, Buffer.from(r.data, "base64")); console.log("  SLIKA " + p); };

// Sažetak niza uzoraka: najgori slučajevi
function report(rows, label, { vh = 900 } = {}) {
  const vis = rows.filter((r) => r.op.some((o) => o > 0.3)); // oznake vidljive
  let worstHit = [0, -1, -1, null], worstTT = 0, own = 0, clipTag = 0, clipItem = 0, hintCut = 0;
  for (const r of vis) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (i === j) { own = Math.max(own, r.hits[i][j]); continue; } if (r.hits[i][j] > worstHit[0]) worstHit = [r.hits[i][j], i, j, r]; }
    worstTT = Math.max(worstTT, ...r.tt);
    for (const t of r.tr) clipTag = Math.max(clipTag, r.st[0] - 20 - t[0], t[2] - (r.st[2] + 20), r.st[1] - 20 - t[1], t[3] - (r.st[3] + 20));
    if (r.hint[0] > 0.3) hintCut = Math.max(hintCut, r.hint[1]);
  }
  for (const r of rows) for (let j = 0; j < 4; j++) { if (r.sc[j] < 0.5) continue; const b = r.box[j]; clipItem = Math.max(clipItem, r.c[0] - b[0], b[2] - r.c[2], r.c[1] - b[1], b[3] - r.c[3]); }
  console.log(`  ${label}: uzoraka ${rows.length}`);
  console.log(`    oznaka preko TUĐEG sastojka: ${worstHit[0] ? `DA, oznaka ${NAMES[worstHit[1]]} pokriva ${worstHit[0]} vrhova sastojka ${NAMES[worstHit[2]]} (scrollY ${Math.round(worstHit[3].y)}, odabran ${worstHit[3].active})` : "ne"}`);
  console.log(`    oznaka preko vlastitog sastojka: ${own ? own + " vrhova" : "ne"}; presjek dviju oznaka: ${worstTT ? f(worstTT, 0) + " px²" : "nema"}; oznaka preko upute: ${hintCut ? f(hintCut, 0) + " px²" : "ne"}`);
  console.log(`    oznaka izvan pozornice (+20 px dopuštenog): ${clipTag > 0 ? f(clipTag, 0) + " px ODREZANO" : "ne"}; sastojak preko ruba platna: ${clipItem > 0.5 ? f(clipItem, 0) + " px ODREZANO" : "ne"}`);
  return { worstHit, worstTT, clipTag, clipItem };
}
async function openIngr(b, { settle = 4500 } = {}) {
  const { page } = b;
  await page.goto(BASE + "about.html"); await sleep(3500);
  const y = await page.eval("(() => { const r = document.querySelector('.ingr-stage').getBoundingClientRect(); return Math.round(r.top + scrollY - (innerHeight - r.height) / 2); })()");
  await page.eval(`window.scrollTo(0, ${y})`); await page.waitFor("!!document.querySelector('.ingr.is-3d') && !!window.__LADRIA_INGR__"); await sleep(settle);
  await page.eval(LIB);
  return y;
}

/* ---------- Mirovanje i odabir ---------- */
if (want("odabir")) {
  console.log("\n== SASTOJCI: mirovanje i odabir (1440×900) ==");
  const b = await launch(); const { page } = b;
  try {
    await openIngr(b);
    const s0 = await snap(page);
    console.log(`  pozornica ${Math.round(s0.st[2] - s0.st[0])}×${Math.round(s0.st[3] - s0.st[1])} px; oznake (š×v): ${s0.tr.map((t) => `${Math.round(t[2] - t[0])}×${Math.round(t[3] - t[1])}`).join(", ")}`);
    for (const a of [-1, 0, 1, 2, 3]) {
      if (a >= 0) { const r = await page.eval(`(() => { const r = document.querySelectorAll('[data-ingr]')[${a}].getBoundingClientRect(); return [r.left + 80, r.top + r.height / 2]; })()`); await page.mouse("mouseMoved", r[0], r[1]); await sleep(1500); }
      await recStart(page); await sleep(10000); const rows = await recStop(page);
      report(rows, a < 0 ? "mirovanje" : `odabran ${NAMES[a]}`);
      if (a === -1) { const d = rows.slice(1).map((r, i) => r.t - rows[i].t), s = stats(d); console.log(`    fps (uz mjerenje obrisa svake sličice): ${f(1000 / s.mean, 1)}, > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`); }
      await shotFile(page, `odabir-${a < 0 ? "mir" : a + 1}.jpg`);
    }
    await page.mouse("mouseMoved", 300, 200);
    if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}

/* ---------- Scroll kroz sekciju ---------- */
if (want("scroll")) {
  console.log("\n== SASTOJCI: scroll kroz sekciju ==");
  const b = await launch(); const { page } = b;
  try {
    const yc = await openIngr(b);
    const stH = await page.eval("document.querySelector('.ingr-stage').getBoundingClientRect().height");
    // u pokretu: od trenutka kad pozornica ulazi odozdo do izlaska gore, i natrag
    const from = Math.round(yc - 900), n = Math.ceil((900 + stH + 300) / 100);
    await page.eval(`window.scrollTo(0, ${from})`); await sleep(1500);
    for (const dir of [1, -1]) {
      await recStart(page);
      for (let i = 0; i < n; i++) { await page.wheel(100 * dir); await sleep(150); }
      await sleep(1200);
      const rows = await recStop(page);
      // samo dok je pozornica barem dijelom u kadru
      const seen = rows.filter((r) => r.st[3] > 0 && r.st[1] < 900);
      report(seen, dir > 0 ? "kotačić prema dolje" : "kotačić prema gore");
      const d = rows.slice(1).map((r, i) => r.t - rows[i].t), s = stats(d);
      console.log(`    okret scene pri scrollu: ${f(Math.min(...seen.map((r) => r.rot)) * 57.3, 1)}° do ${f(Math.max(...seen.map((r) => r.rot)) * 57.3, 1)}°; fps ${f(1000 / s.mean, 1)}, > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`);
      if (dir > 0) writeFileSync(join(out, "tel-scroll.json"), JSON.stringify(rows.filter((_, i) => i % 3 === 0)));
    }
    // zaustavljeno na svakih 100 px, s odabranim sastojkom i bez njega
    const stops = [];
    for (let y = Math.round(yc - 500); y <= yc + 500; y += 100) {
      await page.eval(`window.scrollTo(0, ${y})`); await sleep(1300);
      stops.push(await snap(page));
    }
    report(stops, "zaustavljeno na svakih 100 px (bez odabira)");
    const film = [];
    for (const dy of [-450, -300, -150, 0, 150, 300, 450]) { await page.eval(`window.scrollTo(0, ${yc + dy})`); await sleep(1300); film.push({ b64: await page.shot(), label: `scroll ${dy > 0 ? "+" : ""}${dy}` }); }
    await b.sheet(film, join(out, "scroll.jpg"), { cols: 4, tw: 480, th: 300 });
    for (const a of [1, 3]) { // zaključan odabir (klik), pa scroll
      await page.eval(`window.scrollTo(0, ${yc})`); await sleep(800);
      await page.eval(`document.querySelectorAll('[data-ingr]')[${a}].click()`); await sleep(1200);
      const rows = [];
      for (let y = Math.round(yc - 400); y <= yc + 400; y += 100) { await page.eval(`window.scrollTo(0, ${y})`); await sleep(1300); rows.push(await snap(page)); }
      report(rows, `zaustavljeno na svakih 100 px, zaključan ${NAMES[a]}`);
      await page.eval(`document.querySelectorAll('[data-ingr]')[${a}].click()`); await sleep(600);
    }
  } finally { await b.close(); }
}

/* ---------- Ulaz jedan po jedan ---------- */
if (want("ulaz")) {
  console.log("\n== SASTOJCI: ulaz jedan po jedan, u pokretu ==");
  // snimač koji čeka da scena nastane (sekcija se učitava tek kad joj se priđe)
  // red: [t, scrollY, vrh pozornice, dno, scena postoji, zatim po sastojku: ulaz 0–1, y središta na ekranu, prozirnost oznake]
  const REC = `window.__in = []; (function t(n) { const st = document.querySelector('.ingr-stage'); if (st) { const r = st.getBoundingClientRect(), I = window.__LADRIA_INGR__;
      const row = [n, scrollY, r.top, r.bottom, I ? 1 : 0];
      if (I) { const cam = I.camera, c = I.renderer.domElement.getBoundingClientRect(), tags = document.querySelectorAll('.ingr-tag');
        I.items.forEach((it, i) => { const v = it.position.clone().applyMatrix4(I.root.matrixWorld).project(cam); row.push(it.userData.enter ?? 0, c.top + (-v.y * 0.5 + 0.5) * c.height, +getComputedStyle(tags[i]).opacity); }); }
      window.__in.push(row); } requestAnimationFrame(t); })(0);`;
  const runs = [
    ["kotačić 670 px/s, bez stajanja", 100, 150, null],
    ["kotačić 670 px/s, stane kad je pozornica u sredini", 100, 150, "center"],
    ["spori kotačić 270 px/s, stane u sredini", 40, 150, "center"],
    ["brzi kotačić 2000 px/s, stane u sredini", 300, 150, "center"],
    ["spori kotačić 270 px/s, stane čim se vidi gornji red", 40, 150, "top"],
  ];
  for (const [label, step, every, stop] of runs) {
    const b = await launch(); const { page } = b;
    try {
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: REC });
      await page.goto(BASE + "about.html"); await sleep(4000);
      const film = [];
      for (let i = 0; i < 400; i++) {
        const st = await page.eval("(() => { const r = document.querySelector('.ingr-stage').getBoundingClientRect(); return [r.top, r.bottom]; })()");
        if (stop === "center" && (st[0] + st[1]) / 2 <= 450 + step) break;
        if (stop === "top" && st[0] <= 450) break;
        if (!stop && st[1] < -200) break;
        await page.wheel(step); await sleep(every);
        if (st[0] < 900 && film.length < 16 && i % (step >= 300 ? 1 : step >= 100 ? 2 : 5) === 0) film.push({ b64: await page.shot(), label: `vrh pozornice ${Math.round(st[0])}` });
      }
      for (let k = 0; k < 6 && stop; k++) { await sleep(400); if (film.length < 16) film.push({ b64: await page.shot(), label: `stao +${f((k + 1) * 0.4, 1)} s` }); }
      await sleep(stop ? 800 : 300);
      const rows = JSON.parse(await page.eval("JSON.stringify(window.__in)"));
      console.log(`  ${label}:`);
      const created = rows.find((r) => r[4] === 1);
      if (!created) { console.log("    scena nije nastala"); continue; }
      const E = (r, i) => r[5 + i * 3], Y = (r, i) => r[6 + i * 3], O = (r, i) => r[7 + i * 3];
      const withI = rows.filter((r) => r.length > 5);
      const start = withI.find((r) => [0, 1, 2, 3].some((i) => E(r, i) > 0));
      console.log(`    scena nastala kad je vrh pozornice na ${Math.round(created[2])} px (ekran je 900 px)${start ? `; prvi sastojak kreće ${f((start[0] - created[0]) / 1000)} s kasnije, vrh pozornice na ${Math.round(start[2])} px` : ""}`);
      if (!start) { console.log("    ulaz nije krenuo u snimci"); continue; }
      const starts = [];
      for (let i = 0; i < 4; i++) {
        const a = withI.find((r) => E(r, i) > 0), z = withI.find((r) => E(r, i) >= 1);
        if (!a) { console.log(`    ${NAMES[i]}: još nije ušao (središte na y = ${Math.round(Y(withI.at(-1), i))} px, izvan kadra)`); continue; }
        starts.push((a[0] - start[0]) / 1000);
        const during = withI.filter((r) => r[0] >= a[0] && (!z || r[0] <= z[0]));
        const inView = during.filter((r) => Y(r, i) > 60 && Y(r, i) < 840).length / during.length;
        const tag = withI.find((r) => r[0] >= a[0] && O(r, i) > 0.4);
        console.log(`    ${NAMES[i]}: raste od ${f((a[0] - start[0]) / 1000)} do ${z ? f((z[0] - start[0]) / 1000) : "?"} s; središte na ekranu y = ${Math.round(Y(a, i))} → ${z ? Math.round(Y(z, i)) : "?"} px; u kadru ${Math.round(inView * 100)} % trajanja ulaza; oznaka vidljiva ${tag ? f((tag[0] - a[0]) / 1000) + " s nakon početka" : "ne"}`);
      }
      const gaps = starts.slice().sort((x, y) => x - y).slice(1).map((x, i, arr) => x - (i ? arr[i - 1] : Math.min(...starts)));
      if (gaps.length) console.log(`    razmaci između početaka: ${gaps.map((g) => f(g)).join(", ")} s`);
      await b.sheet(film, join(out, `ulaz-${runs.findIndex((r) => r[0] === label) + 1}.jpg`), { cols: 4, tw: 480, th: 300 });
      if (page.logs.length) console.log("    LOGS: " + [...new Set(page.logs)].join(" | "));
    } finally { await b.close(); }
  }
}

/* ---------- Mobitel ---------- */
if (want("mobitel")) {
  console.log("\n== SASTOJCI: mobitel 390×844 ==");
  const b = await launch({ width: 390, height: 844, mobile: true, dsf: 2 }); const { page } = b;
  const tap = async (x, y) => { await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await sleep(60); await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  try {
    const yc = await openIngr(b);
    const s0 = await snap(page);
    const list = await page.eval("(() => { const r = document.querySelector('.ingr-list').getBoundingClientRect(); return [r.top, r.bottom]; })()");
    console.log(`  pozornica ${Math.round(s0.st[2] - s0.st[0])}×${Math.round(s0.st[3] - s0.st[1])} px na y = ${Math.round(s0.st[1])}–${Math.round(s0.st[3])}; popis na y = ${Math.round(list[0])}–${Math.round(list[1])} (ekran 844 px); oznake (š×v): ${s0.tr.map((t) => `${Math.round(t[2] - t[0])}×${Math.round(t[3] - t[1])}`).join(", ")}`);
    await recStart(page); await sleep(10000); let rows = await recStop(page);
    report(rows, "mirovanje", { vh: 844 });
    { const d = rows.slice(1).map((r, i) => r.t - rows[i].t), s = stats(d); console.log(`    fps (uz mjerenje obrisa): ${f(1000 / s.mean, 1)}, > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`); }
    await shotFile(page, "mobitel-mir.jpg");
    // dodir na sastojak u sceni: odabir, isti još jednom (otpusti), drugi, pa u prazno
    const pressed = () => page.eval("[...document.querySelectorAll('[data-ingr]')].findIndex((b) => b.getAttribute('aria-pressed') === 'true')");
    const mid = (s, j) => [(s.box[j][0] + s.box[j][2]) / 2, (s.box[j][1] + s.box[j][3]) / 2];
    let s1 = await snap(page); await tap(...mid(s1, 1)); await sleep(1200); s1 = await snap(page);
    console.log(`  dodir na kapljicu u sceni: ${s1.active === 1 ? "odabire" : "NE odabire"} (istaknut ${s1.active}, zadržan ${await pressed()})`);
    await tap(...mid(s1, 1)); await sleep(1200); s1 = await snap(page);
    console.log(`  isti dodir još jednom: istaknut ${s1.active}, zadržan ${await pressed()} ${s1.active === -1 ? "(otpušten)" : "(OSTAO)"}`);
    await tap(...mid(s1, 2)); await sleep(1200); s1 = await snap(page);
    console.log(`  dodir na sol: istaknut ${s1.active}, zadržan ${await pressed()}`);
    await shotFile(page, "mobitel-dodir-sol.jpg");
    await tap((s1.c[0] + s1.c[2]) / 2, s1.c[1] + 14); await sleep(1000); s1 = await snap(page);
    console.log(`  dodir u prazno: istaknut ${s1.active}, zadržan ${await pressed()} ${s1.active === -1 ? "(otpušten)" : "(OSTAO)"}`);
    // odabir dodirom na popis: je li pozornica tada u kadru
    for (const a of [0, 1, 2, 3]) {
      const r = await page.eval(`(() => { const el = document.querySelectorAll('[data-ingr]')[${a}]; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.left + 80, r.top + r.height / 2]; })()`);
      await sleep(900);
      const r2 = await page.eval(`(() => { const r = document.querySelectorAll('[data-ingr]')[${a}].getBoundingClientRect(); return [r.left + 80, r.top + r.height / 2]; })()`);
      await tap(r2[0], r2[1]); await sleep(1500);
      const s = await snap(page);
      const visible = Math.max(0, Math.min(844, s.st[3]) - Math.max(0, s.st[1])) / (s.st[3] - s.st[1]);
      console.log(`  dodir na stavku popisa ${NAMES[a]}: odabran ${s.active}; pozornice u kadru ${Math.round(visible * 100)} %`);
      if (a === 1) await shotFile(page, "mobitel-popis-odabir2.jpg");
      // pogled na pozornicu s tim odabirom
      await page.eval(`window.scrollTo(0, ${yc})`); await sleep(900);
      await recStart(page); await sleep(6000); rows = await recStop(page);
      report(rows, `pozornica u sredini, zaključan ${NAMES[a]}`, { vh: 844 });
      await shotFile(page, `mobitel-odabir-${a + 1}.jpg`);
      await page.eval(`document.querySelectorAll('[data-ingr]')[${a}].click()`); await sleep(700); // otključaj
    }
    if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}
