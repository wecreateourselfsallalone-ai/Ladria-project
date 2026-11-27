// Najveća brzina bočice na ekranu iz telemetrije (prozor 300 ms i 100 ms). node telstat.mjs <tel.json>...
import { readFileSync } from "node:fs";
for (const file of process.argv.slice(2)) {
  const rows = JSON.parse(readFileSync(file, "utf8"));
  // vidi se: kamera je pod vodom ili bočica viri iz vode (pola visine ≈ 1,25 na desktopu)
  const P = rows.map((r) => ({ t: r[0], x: (r[6] * 0.5 + 0.5) * 1440, y: (-r[7] * 0.5 + 0.5) * 900, d: r[2], cy: r[12], vis: r[12] < -0.05 || r[4] + 1.25 > 0.05 }));
  const out = [];
  for (const win of [300, 100]) {
    let best = { v: 0 };
    for (let i = 0, j = 0; i < P.length; i++) {
      while (j < P.length - 1 && P[j].t - P[i].t < win) j++;
      const dt = (P[j].t - P[i].t) / 1000; if (dt < win / 1000 * 0.9 || !P[i].vis || !P[j].vis) continue;
      const v = Math.hypot(P[j].x - P[i].x, P[j].y - P[i].y) / dt;
      if (v > best.v) best = { v, d: P[i].d };
    }
    out.push(`(dok se vidi) prozor ${win} ms: ${best.v.toFixed(0)} px/s pri d=${best.d.toFixed(2)}`);
  }
  // koliko dugo (u d) bočica nije u kadru ni iznad vode: približno, dok je kamera iznad vode a vrh bočice pod njom
  console.log(file.split(/[\/]/).slice(-2).join("/") + " → " + out.join(" · "));
}
