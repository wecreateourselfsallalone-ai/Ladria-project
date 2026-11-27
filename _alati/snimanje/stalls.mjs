// Zastoji glavne niti (> 50 ms) pri učitavanju stranica i pripremi sastojaka i 3D preglednika.
// node stalls.mjs <baza, npr. http://localhost:8766/> [ponavljanja] [stranice: home,about,pdp]
// Uz svaki zastoj piše kad je završio (s od početka učitavanja) i kad se scena prikazala (klasa is-3d),
// pa se vidi je li zastoj prije prve 3D sličice (ne vidi se) ili nakon nje (animacija zapne).
import { launch, sleep } from "./cdp.mjs";
const [base, runs = "3", pages = "home,about,pdp"] = process.argv.slice(2);
const want = (k) => pages.split(",").includes(k);
const PROBE = `window.__frames = []; window.__marks = {};
  (() => { let last = performance.now(); const t = (n) => { window.__frames.push([n, n - last]); last = n; requestAnimationFrame(t); }; requestAnimationFrame(t); })();
  new MutationObserver(() => { for (const s of ['.hero.is-3d', '.shore.is-3d', '.ingr.is-3d', '.pdp-stage.is-3d']) if (!window.__marks[s] && document.querySelector(s)) window.__marks[s] = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });`;
const long = async (page, from) => JSON.parse(await page.eval("JSON.stringify(window.__frames)")).filter((x) => x[1] > 50 && x[0] >= from);
const mark = async (page, sel) => { const m = await page.eval(`window.__marks[${JSON.stringify(sel)}] ?? null`); return m == null ? "?" : (m / 1000).toFixed(2); };
const line = (label, a, shown) => {
  const d = a.map((x) => Math.round(x[1]));
  const after = shown === "?" ? [] : a.filter((x) => x[0] / 1000 > +shown + 0.05).map((x) => Math.round(x[1]));
  console.log(`  ${label}: najduži ${d.length ? Math.max(...d) : 0} ms, ukupno ${d.reduce((x, y) => x + y, 0)} ms; nakon prikaza scene (@${shown} s): najduži ${after.length ? Math.max(...after) : 0} ms, ukupno ${after.reduce((x, y) => x + y, 0)} ms  [${a.map((x) => `${Math.round(x[1])}@${(x[0] / 1000).toFixed(1)}`).join(", ")}]`);
};
for (let r = 0; r < +runs; r++) {
  const b = await launch(); const { page } = b;
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
    console.log(`${base} #${r + 1}`);
    if (want("home")) {
      await page.goto(base + "index.html"); await sleep(6000);
      line("naslovnica", await long(page, 0), await mark(page, ".hero.is-3d"));
    }
    if (want("about")) {
      await page.goto(base + "about.html"); await sleep(6000);
      line("O nama (obala)", await long(page, 0), await mark(page, ".shore.is-3d"));
      const t0 = await page.eval("performance.now()");
      await page.eval("window.scrollTo(0, 4860)"); await page.waitFor("!!document.querySelector('.ingr.is-3d')"); await sleep(2500);
      line("sastojci (priprema)", await long(page, t0), await mark(page, ".ingr.is-3d"));
    }
    if (want("pdp")) {
      await page.goto(base + "product.html?id=regenerative-cream"); await sleep(4500);
      const t1 = await page.eval("performance.now()");
      await page.eval("document.querySelector('.pdp-thumb--3d').click()"); await sleep(4000);
      line("preglednik (otvaranje)", await long(page, t1), "?");
    }
    if (page.logs.length) console.log("  LOGS: " + [...new Set(page.logs)].join(" | "));
  } finally { await b.close(); }
}
