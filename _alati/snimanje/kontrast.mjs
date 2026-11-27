// Kontrast teksta heroja prema stvarnoj slici iza njega (WCAG omjer). Slova se nakratko učine prozirnima,
// snimi se kadar i uzorkuju pikseli unutar okvira teksta; tri snimke u razmaku (voda se giba),
// uzima se najgori slučaj. node kontrast.mjs [mobile]
import { launch, sleep, f } from "./cdp.mjs";
const mobile = process.argv[2] === "mobile";
const H = mobile ? 844 : 900;
const b = await launch(mobile ? { width: 390, height: 844, mobile: true, dsf: 2 } : {});
const { page } = b;
const lum = `const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);`;
async function measure(sel, label, need) {
  const info = await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return { x: r.left, y: r.top, w: r.width, h: r.height, color: s.color, size: parseFloat(s.fontSize), weight: +s.fontWeight, op: +getComputedStyle(el.closest('.hero-copy, .hero-deep, .hero-hint') ?? el).opacity }; })()`);
  if (!info || info.w < 2) return console.log(`  ${label}: nije nađen`);
  let worst = 99, mean = 0;
  for (let k = 0; k < 3; k++) {
    // slova prozirna, sjena teksta ostaje: mjeri se podloga kakva je stvarno iza slova
    await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.style.color = 'transparent'; el.style.webkitTextFillColor = 'transparent'; })()`); await sleep(120);
    const shot = (await page.send("Page.captureScreenshot", { format: "png" })).data;
    await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.style.color = ''; el.style.webkitTextFillColor = ''; })()`);
    const r = await page.eval(`(async () => { ${lum}
      const img = new Image(); img.src = 'data:image/png;base64,${shot}'; await img.decode();
      const k = img.width / innerWidth; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(Math.max(0, ${info.x} * k) | 0, Math.max(0, ${info.y} * k) | 0, Math.max(1, ${info.w} * k) | 0, Math.max(1, ${info.h} * k) | 0).data;
      const fg = ${JSON.stringify(info.color)}.match(/[\\d.]+/g).map(Number); const lf = L(fg[0], fg[1], fg[2]);
      const ls = []; for (let i = 0; i < d.length; i += 4) ls.push(L(d[i], d[i + 1], d[i + 2])); ls.sort((a, b) => a - b);
      const cr = (lb) => (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
      const m = ls.reduce((a, b) => a + b, 0) / ls.length;
      // najgori slučaj: 5 % piksela najbližih boji teksta (svijetli za svijetli tekst, tamni za tamni)
      const p = lf > m ? ls[Math.floor(ls.length * 0.95)] : ls[Math.floor(ls.length * 0.05)];
      return [cr(m), cr(p)]; })()`);
    mean += r[0] / 3; worst = Math.min(worst, r[1]);
    await sleep(700);
  }
  console.log(`  ${label}: prosjek ${f(mean, 1)}, najgorih 5 % piksela ${f(worst, 1)} (potrebno ${need}) ${worst >= need ? "OK" : mean >= need ? "na granici" : "NEDOVOLJNO"}${info.op < 0.99 ? `  [prozirnost bloka ${f(info.op)}]` : ""}`);
}
try {
  await page.goto("http://localhost:8766/index.html"); await page.waitFor("!!window.__LADRIA_HERO__"); await sleep(4000);
  console.log(mobile ? "MOBITEL 390×844" : "DESKTOP 1440×900");
  console.log(" početni kadar");
  await measure(".hero-copy .eyebrow", "nadnaslov na nebu", 4.5);
  await measure(".hero-lead", "uvodni tekst", 4.5);
  await measure(".hero-hint span", "ZARONI", 4.5);
  const pin = H * (mobile ? 2 : 2.6);
  for (const d of [0.72, 0.8, 1]) {
    await page.eval(`window.scrollTo(0, ${Math.round(d * pin)})`); await sleep(2200);
    console.log(` pod vodom, d=${f(await page.eval("window.__LADRIA_HERO__.state.dive"))}`);
    await measure(".hero-deep .eyebrow", "nadnaslov", 4.5);
    await measure(".hero-deep-title", "naslov (krupan)", 3);
    await measure(".deep-chip", "oznaka sastojka", 4.5);
  }
} finally { await b.close(); }
