// Provjera stavki plana na telemetriji zarona: putanja bočice po ekranu, "kimanje" pogleda, skokovi brzine kamere.
// node plancheck.mjs <tel-down.json>...
import { readFileSync } from "node:fs";
const turns = (v, eps) => { // prijelomne točke niza: [vrijednost, indeks]
  const out = [[v[0], 0]]; let dir = 0, ext = v[0], ei = 0;
  for (let i = 1; i < v.length; i++) {
    if (dir >= 0 && v[i] > ext) { ext = v[i]; ei = i; if (dir === 0 && ext - out.at(-1)[0] > eps) dir = 1; }
    else if (dir <= 0 && v[i] < ext) { ext = v[i]; ei = i; if (dir === 0 && out.at(-1)[0] - ext > eps) dir = -1; }
    if (dir === 1 && ext - v[i] > eps) { out.push([ext, ei]); dir = -1; ext = v[i]; ei = i; }
    else if (dir === -1 && v[i] - ext > eps) { out.push([ext, ei]); dir = 1; ext = v[i]; ei = i; }
  }
  out.push([v.at(-1), v.length - 1]);
  return out;
};
for (const file of process.argv.slice(2)) {
  const rows = JSON.parse(readFileSync(file, "utf8")).filter((r, i, a) => i === 0 || r[2] !== a[i - 1][2] || r[2] < 1);
  const d = rows.map((r) => r[2]);
  const py = rows.map((r) => (-r[7] * 0.5 + 0.5) * 900), px = rows.map((r) => (r[6] * 0.5 + 0.5) * 1440);
  const pitch = rows.map((r) => Math.asin(r[15]) * 57.2958);
  console.log("\n" + file.split(/[\/]/).slice(-2).join("/"));
  const ty = turns(py, 25);
  console.log("  bočica, okomito po ekranu: " + ty.slice(1).map((t, i) => `${t[0] > ty[i][0] ? "dolje" : "gore"} ${Math.abs(t[0] - ty[i][0]).toFixed(0)} px (do d=${d[t[1]].toFixed(2)})`).join(" → "));
  const tx = turns(px, 25);
  console.log("  bočica, vodoravno: " + tx.slice(1).map((t, i) => `${t[0] > tx[i][0] ? "desno" : "lijevo"} ${Math.abs(t[0] - tx[i][0]).toFixed(0)} px (do d=${d[t[1]].toFixed(2)})`).join(" → "));
  const tp = turns(pitch, 0.15);
  console.log("  pogled kamere (nagib): " + tp.slice(1).map((t, i) => `${t[0] > tp[i][0] ? "gore" : "dolje"} ${Math.abs(t[0] - tp[i][0]).toFixed(1)}° (do d=${d[t[1]].toFixed(2)})`).join(" → "));
  // brzina kamere u prozorima od 100 ms; najveća relativna promjena između susjednih prozora (dok se kreće)
  const sp = []; let j = 0;
  for (let i = 0; i < rows.length; i = j) { j = i; while (j < rows.length - 1 && rows[j][0] - rows[i][0] < 100) j++; if (j === i) break; const dt = (rows[j][0] - rows[i][0]) / 1000; sp.push([Math.hypot(rows[j][11] - rows[i][11], rows[j][12] - rows[i][12], rows[j][13] - rows[i][13]) / dt, d[i]]); }
  let worst = [0, 0];
  for (let i = 1; i < sp.length; i++) { if (sp[i][0] < 0.8 || sp[i - 1][0] < 0.8) continue; const k = Math.abs(sp[i][0] / sp[i - 1][0] - 1); if (k > worst[0]) worst = [k, sp[i][1]]; }
  console.log(`  brzina kamere: najveća ${Math.max(...sp.map((s) => s[0])).toFixed(2)} u/s; najveća promjena između susjednih 100 ms: ${(worst[0] * 100).toFixed(0)} % (d=${worst[1].toFixed(2)})`);
}
