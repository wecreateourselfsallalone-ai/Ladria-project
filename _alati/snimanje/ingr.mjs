// Sastojci: mirovanje, odabir (hover na stavku popisa), fps. node ingr.mjs <izlaz bez nastavka> [mobile]
import { writeFileSync } from "node:fs";
import { launch, sleep, stats, f } from "./cdp.mjs";
const [out, mob] = process.argv.slice(2);
const mobile = mob === "mobile";
const b = await launch(mobile ? { width: 390, height: 844, mobile: true, dsf: 2 } : {});
const { page } = b;
const save = async (name) => { const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 88 }); writeFileSync(`${out}-${name}.jpg`, Buffer.from(r.data, "base64")); console.log("SHOT " + `${out}-${name}.jpg`); };
try {
  await page.goto("http://localhost:8766/about.html"); await sleep(4000);
  const y = await page.eval("(() => { const r = document.querySelector('.ingr-stage').getBoundingClientRect(); return Math.round(r.top + scrollY - (innerHeight - r.height) / 2); })()");
  await page.eval(`window.scrollTo(0, ${y})`); await page.waitFor("!!document.querySelector('.ingr.is-3d')"); await sleep(4500);
  await save("mir");
  await page.eval("window.__ts = []; (function t(n){ window.__ts.push(n); requestAnimationFrame(t); })(performance.now())");
  await sleep(4000);
  const ts = JSON.parse(await page.eval("JSON.stringify(window.__ts)")); const d = ts.slice(1).map((t, i) => t - ts[i]); const s = stats(d);
  console.log(`FPS sastojci: avg=${f(1000 / s.mean, 1)} p95=${f(s.p95, 1)}ms max=${f(s.max, 1)}ms >25ms: ${d.filter((x) => x > 25).length}/${d.length}`);
  if (!mobile) {
    for (const i of [0, 2]) {
      const r = await page.eval(`(() => { const r = document.querySelectorAll('[data-ingr]')[${i}].getBoundingClientRect(); return [r.left + 80, r.top + r.height / 2]; })()`);
      await page.mouse("mouseMoved", r[0], r[1]); await sleep(1600); await save("odabir" + (i + 1));
    }
  }
  if (page.logs.length) console.log("LOGS: " + [...new Set(page.logs)].join(" | "));
} finally { await b.close(); }
