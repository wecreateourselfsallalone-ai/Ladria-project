// Jedna ili više sličica u punoj veličini na pravom GPU-u.
// node shot.mjs <url> <izlaz bez nastavka> <scroll1,scroll2,...> [čekanje ms] [širina] [visina] [mobile] [js nakon učitavanja]
import { writeFileSync } from "node:fs";
import { launch, sleep } from "./cdp.mjs";
const [url, out, scrolls = "0", wait = "2500", w = "1440", h = "900", mobile = "", after = ""] = process.argv.slice(2);
const b = await launch({ width: +w, height: +h, mobile: mobile === "mobile", dsf: mobile === "mobile" ? 2 : 1 });
const { page } = b;
try {
  await page.goto(url);
  await sleep(5000);
  if (after) { await page.eval(after); await sleep(2500); }
  let i = 0;
  for (const s of scrolls.split(",")) {
    await page.eval(`window.scrollTo(0, ${+s})`);
    await sleep(+wait);
    const r = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    const f = `${out}-${i++}.jpg`;
    writeFileSync(f, Buffer.from(r.data, "base64"));
    console.log("SHOT " + f);
  }
  if (page.logs.length) console.log("LOGS: " + [...new Set(page.logs)].join(" | "));
} finally { await b.close(); }
