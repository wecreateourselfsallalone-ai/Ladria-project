// Smanjeno kretanje (prefers-reduced-motion): scene se moraju prikazati mirne, bez grešaka.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, outDir } from "./cdp.mjs";
const out = outDir(process.env.OUT ?? "reduced");
const b = await launch({ reduced: true });
const { page } = b;
const save = async (name) => { const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 85 }); const f = join(out, `${name}.jpg`); writeFileSync(f, Buffer.from(r.data, "base64")); console.log("SHOT " + f); };
try {
  await page.goto("http://localhost:8766/index.html"); await sleep(5000);
  console.log("hero " + await page.eval("JSON.stringify({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, is3d: !!document.querySelector('.hero.is-3d') })"));
  await save("hero");
  await page.goto("http://localhost:8766/about.html"); await sleep(5000);
  console.log("obala " + await page.eval("JSON.stringify({ is3d: !!document.querySelector('.shore.is-3d') })"));
  await page.eval("window.scrollTo(0, 430)"); await sleep(1500); await save("obala");
  await page.eval("document.querySelector('.ingr').scrollIntoView()"); await sleep(5000);
  console.log("sastojci " + await page.eval("JSON.stringify({ is3d: !!document.querySelector('.ingr.is-3d'), isIn: document.querySelectorAll('.ingr-tag.is-in').length, tagOpacity: getComputedStyle(document.querySelector('.ingr-tag')).opacity })"));
  await save("sastojci");
  await page.goto("http://localhost:8766/product.html?id=eye-patches"); await sleep(4500);
  await page.eval("document.querySelector('.pdp-thumb--3d').click()"); await sleep(4000);
  console.log("preglednik " + await page.eval("JSON.stringify({ viewer3d: !!document.querySelector('.pdp-stage.is-3d'), loading: !!document.querySelector('.pdp-stage.is-loading') })"));
  console.log(page.logs.length ? "LOGS: " + [...new Set(page.logs)].join(" | ") : "konzola: bez grešaka i upozorenja");
} finally { await b.close(); }
