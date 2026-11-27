// Hero na HiDPI zaslonu (2880×1800 fizičkih piksela): fps u mirovanju, pri zaronu i izronu. node hidpi.mjs <baza>...
import { launch, sleep, stats, f } from "./cdp.mjs";
const fps = (ts) => { const d = ts.slice(1).map((t, i) => t - ts[i]); const s = stats(d); return `${f(1000 / s.mean, 1)} fps, p95 ${f(s.p95, 1)} ms, najduža ${f(s.max, 0)} ms, sličica > 25 ms: ${d.filter((x) => x > 25).length}/${d.length}`; };
for (const base of process.argv.slice(2)) {
  const b = await launch({ width: 1440, height: 900, dsf: 2 }); const { page } = b;
  try {
    await page.goto(base + "index.html"); await page.waitFor("!!window.__LADRIA_HERO__"); await sleep(3000);
    const buf = await page.eval("(() => { const c = window.__LADRIA_HERO__.renderer.domElement; return c.width + '×' + c.height + ' (omjer piksela ' + window.__LADRIA_HERO__.renderer.getPixelRatio() + ')'; })()");
    console.log(`${base}  platno ${buf}`);
    // svako snimanje ima svoju oznaku: stara petlja se ugasi i ne broji sličice dvaput
    const rec = async (run) => { await page.eval("window.__k = (window.__k || 0) + 1; window.__ts = []; ((k) => { (function t(n){ if (window.__k === k) { window.__ts.push(n); requestAnimationFrame(t); } })(performance.now()); })(window.__k)"); await run(); return JSON.parse(await page.eval("window.__k++; JSON.stringify(window.__ts)")); };
    console.log("  mirovanje: " + fps(await rec(() => sleep(4000))));
    console.log("  zaron:     " + fps(await rec(async () => { for (let i = 0; i < 27; i++) { await page.wheel(100); await sleep(150); } await sleep(1500); })));
    console.log("  izron:     " + fps(await rec(async () => { for (let i = 0; i < 27; i++) { await page.wheel(-100); await sleep(150); } await sleep(1500); })));
  } finally { await b.close(); }
  await sleep(+(process.env.PAUZA ?? 30000)); // hlađenje između pokretanja: HiDPI zagrije GPU, pa kasnija mjerenja ispadnu lošija
}
