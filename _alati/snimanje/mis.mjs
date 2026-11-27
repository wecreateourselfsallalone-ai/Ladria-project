// Mreškanje pod mišem na heroju: jačina (uniform) kroz vrijeme + sličice s efektom i bez njega.
import { join } from "node:path";
import { launch, sleep, outDir, f } from "./cdp.mjs";
const out = outDir(process.env.OUT ?? "rad");
const b = await launch();
const { page } = b;
const U = "window.__LADRIA_HERO__.scene.children.find((o) => o.material && o.material.uniforms && o.material.uniforms.uMouseStrength && o.material.uniforms.uDeep).material.uniforms";
try {
  await page.goto("http://localhost:8766/index.html"); await page.waitFor("!!window.__LADRIA_HERO__"); await sleep(3000);
  const fr = [];
  const log = [];
  // miš vijuga preko vode u prvom planu (lijevo od bočice), 2,4 s
  for (let i = 0; i <= 24; i++) {
    const x = 250 + i * 26, y = 720 + Math.sin(i / 3) * 60;
    await page.mouse("mouseMoved", x, y); await sleep(100);
    const s = await page.eval(`(() => { const u = ${U}; return [u.uMouseStrength.value, u.uMouse.value.x, u.uMouse.value.z]; })()`);
    log.push(`${f(i * 0.1, 1)}s jačina=${f(s[0])} točka=(${f(s[1], 1)}, ${f(s[2], 1)})`);
    if (i % 6 === 0) fr.push({ b64: await page.shot(), label: `mis +${f(i * 0.1, 1)}s jacina=${f(s[0])}` });
  }
  console.log(log.filter((_, i) => i % 3 === 0).join("\n"));
  // odmah nakon: isti trenutak s efektom i s ugašenim efektom
  fr.push({ b64: await page.shot(), label: "s mreskanjem" });
  const keep = await page.eval(`(() => { const u = ${U}; const k = u.uMouseStrength.value; return k; })()`);
  await page.mouse("mouseMoved", 880, 760);
  await sleep(60);
  await page.eval(`(() => { const u = ${U}; u.__keep = u.uMouseStrength.value; u.uMouseStrength.value = 0; })()`);
  await sleep(40);
  fr.push({ b64: await page.shot(), label: `bez (bilo ${f(keep)})` });
  // gašenje nakon što miš stane
  for (const t of [500, 1500, 3000]) { await sleep(t === 500 ? 500 : t === 1500 ? 1000 : 1500); console.log(`nakon ${t} ms mirovanja: jačina=${f(await page.eval(`${U}.uMouseStrength.value`))}`); }
  await b.sheet(fr, join(out, "mis.jpg"), { cols: 3, tw: 720, th: 450 });
} finally { await b.close(); }
