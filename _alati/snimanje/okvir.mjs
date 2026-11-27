// Je li bočica cijela u kadru: obris bočice na ekranu (projekcija rubnih kutija svih dijelova) tijekom
// zarona kotačićem i kad se scroll zaustavi usred zarona. node okvir.mjs [mobile]
import { launch, sleep, f } from "./cdp.mjs";
const mobile = process.argv[2] === "mobile";
const W = mobile ? 390 : 1440, H = mobile ? 844 : 900;
const b = await launch(mobile ? { width: W, height: H, mobile: true, dsf: 2 } : {});
const { page } = b;
const SETUP = `(() => {
  const S = window.__LADRIA_HERO__;
  const bottle = S.scene.children.find((o) => o.isDirectionalLight).target;
  const water = S.scene.children.find((o) => o.material && o.material.uniforms && o.material.uniforms.uDeep);
  const V = S.camera.position.constructor, v = new V();
  const parts = [];
  bottle.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); parts.push(o); } });
  window.__box = () => {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const o of parts) { const bb = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).project(S.camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } }
    return [S.state.dive, water.material.uniforms.uUnder.value, x0, x1, y0, y1, bottle.position.y];
  };
  window.__rec = { on: false, rows: [] };
  (function t() { if (window.__rec.on) window.__rec.rows.push(window.__box()); requestAnimationFrame(t); })();
  return parts.length;
})()`;
// koliko obris viri preko ruba kadra (px); pozitivno = odrezano
const over = (r) => ({ lijevo: (-1 - r[2]) * W / 2, desno: (r[3] - 1) * W / 2, dolje: (-1 - r[4]) * H / 2, gore: (r[5] - 1) * H / 2 });
const worst = (rows) => { const o = { lijevo: -1e9, desno: -1e9, dolje: -1e9, gore: -1e9 }, at = {}; for (const r of rows) { const k = over(r); for (const s in o) if (k[s] > o[s]) { o[s] = k[s]; at[s] = r[0]; } } return Object.keys(o).map((s) => `${s} ${o[s] > 0 ? "ODREZANO " + f(o[s], 0) + " px (d=" + f(at[s]) + ")" : "unutar (" + f(-o[s], 0) + " px do ruba)"}`).join(" · "); };
try {
  await page.goto("http://localhost:8766/index.html"); await page.waitFor("!!window.__LADRIA_HERO__"); await sleep(2500);
  console.log(`${mobile ? "MOBITEL 390×844" : "DESKTOP 1440×900"}, dijelova bočice: ${await page.eval(SETUP)}`);
  const pin = H * (mobile ? 2 : 2.6);
  // 1) zaron u pokretu
  await page.eval("window.__rec.rows = []; window.__rec.on = true");
  if (mobile) await page.eval(`(() => { const t0 = performance.now(); (function s(n) { const y = Math.min(${pin}, (n - t0) * 0.42); window.scrollTo(0, y); if (y < ${pin}) requestAnimationFrame(s); })(t0); })()`);
  else for (let i = 0; i < 27; i++) { await page.wheel(100); await sleep(150); }
  await sleep(mobile ? 6500 : 3000);
  const rows = JSON.parse(await page.eval("window.__rec.on = false; JSON.stringify(window.__rec.rows)"));
  const above = rows.filter((r) => r[1] < 0.5 && r[0] < 0.3), under = rows.filter((r) => r[1] > 0.5);
  console.log("  u pokretu, dok pluta (d < 0,30): " + worst(above));
  console.log("  u pokretu, pod vodom: " + worst(under));
  // okomita putanja središta obrisa pod vodom
  const cy = under.map((r) => (1 - (r[4] + r[5]) / 2) * H / 2);
  console.log(`  pod vodom središte obrisa: od ${f(cy[0], 0)} px do ${f(cy.at(-1), 0)} px (najniže ${f(Math.max(...cy), 0)}, najviše ${f(Math.min(...cy), 0)})`);
  // 2) scroll zaustavljen usred zarona
  for (let d = 0.4; d <= 0.701; d += 0.02) {
    await page.eval(`window.scrollTo(0, ${Math.round(d * pin)})`); await sleep(1600);
    const rs = []; for (let k = 0; k < 6; k++) { rs.push(JSON.parse(await page.eval("JSON.stringify(window.__box())"))); await sleep(350); }
    const o = { dolje: Math.max(...rs.map((r) => over(r).dolje)), desno: Math.max(...rs.map((r) => over(r).desno)), gore: Math.max(...rs.map((r) => over(r).gore)), lijevo: Math.max(...rs.map((r) => over(r).lijevo)) };
    const cut = Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${f(v, 0)} px`).join(", ");
    console.log(`  stoji na d=${f(rs[0][0])} (pod vodom ${f(rs[0][1], 1)}): ${cut ? "ODREZANO " + cut : "cijela u kadru"}; visina obrisa ${f((rs[0][5] - rs[0][4]) * H / 2, 0)} px`);
  }
} finally { await b.close(); }
