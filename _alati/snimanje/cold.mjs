// Prvi posjet sa svježim profilom preglednika: koliko prođe do prve 3D sličice i koliko glavna nit
// pritom stoji. Drugi red: ponovno učitavanje u istom profilu (cache shadera preglednika je topao).
// node cold.mjs [baza = http://localhost:8766/] [ponavljanja = 3]
import { launch, sleep } from "./cdp.mjs";
const [base = "http://localhost:8766/", runs = "3"] = process.argv.slice(2);
const MARK = `window.__m = {}; window.__st = [];
  new MutationObserver(() => { for (const s of ['.hero.is-3d', '.shore.is-3d']) if (!window.__m[s] && document.querySelector(s)) window.__m[s] = Math.round(performance.now()); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
  (() => { let last = performance.now(); const t = (n) => { if (n - last > 50) window.__st.push(Math.round(n - last)); last = n; requestAnimationFrame(t); }; requestAnimationFrame(t); })();`;
const visit = async (page, file, sel) => {
  await page.goto(base + file); await page.waitFor(`window.__m && window.__m[${JSON.stringify(sel)}]`, 40000);
  await sleep(2500); // i ono što zapne nakon prikaza
  const [m, st] = JSON.parse(await page.eval(`JSON.stringify([window.__m[${JSON.stringify(sel)}], window.__st])`));
  return `${m} ms (zastoji: najduži ${st.length ? Math.max(...st) : 0}, ukupno ${st.reduce((a, b) => a + b, 0)} ms)`;
};
for (let r = 0; r < +runs; r++) {
  const b = await launch(); const { page } = b;
  try {
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: MARK });
    console.log(`${base} svježi profil #${r + 1}: hero prikazan nakon ${await visit(page, "index.html", ".hero.is-3d")}; obala nakon ${await visit(page, "about.html", ".shore.is-3d")}`);
    console.log(`   isti profil, ponovno: hero ${await visit(page, "index.html", ".hero.is-3d")}; obala ${await visit(page, "about.html", ".shore.is-3d")}`);
  } finally { await b.close(); }
}
