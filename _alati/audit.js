// Automatski pregled stranice (pokreće se kroz cdp-shot.ps1 -Eval):
// $js = Get-Content _alati\audit.js -Raw; & _alati\cdp-shot.ps1 -Url "http://localhost:8766/about.html" -Out C:\temp\x -Eval $js
// Ispisuje: HSCROLL, WIDE, NONAME, FOCUS-IN-HIDDEN, DUPID, HSKIP, CONTRAST.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Prođi kroz stranicu da se učitaju lazy sekcije
  const H = document.documentElement.scrollHeight;
  for (let y = 0; y < H; y += innerHeight * 0.8) { scrollTo(0, y); await wait(120); }
  scrollTo(0, document.documentElement.scrollHeight); await wait(800);
  scrollTo(0, 0); await wait(600);
  const out = [];
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push(`HSCROLL ${document.documentElement.scrollWidth}>${vw}`);
  // Elementi koji vire desno, a predak ih ne reže
  const clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(s.overflowX)) return true; } return false; };
  const wide = [...document.querySelectorAll("main *, footer *")].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.right > vw + 2 && !clipped(el) && getComputedStyle(el).position !== "fixed"; });
  wide.slice(0, 6).forEach((el) => out.push(`WIDE ${el.tagName.toLowerCase()}.${[...el.classList].join(".")} right=${Math.round(el.getBoundingClientRect().right)}`));
  // Interaktivni elementi bez imena
  const name = (el) => (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.textContent.trim() || el.getAttribute("title") || el.querySelector("img[alt]")?.alt || "").trim();
  [...document.querySelectorAll("a[href], button, input, select, textarea")].forEach((el) => {
    if (el.closest("[aria-hidden=true]") || el.type === "hidden") return;
    const lab = el.id && document.querySelector(`label[for="${el.id}"]`);
    const n = name(el) || (lab && lab.textContent.trim()) || el.closest("label")?.textContent.trim() || el.placeholder;
    if (!n) out.push(`NONAME ${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`);
  });
  // Fokusabilni elementi unutar aria-hidden
  [...document.querySelectorAll("[aria-hidden=true] a[href], [aria-hidden=true] button")].forEach((el) => { if (!el.closest("[inert]") && el.tabIndex >= 0 && el.offsetParent) out.push(`FOCUS-IN-HIDDEN ${el.className}`); });
  // Dupli id-jevi
  const ids = {}; document.querySelectorAll("[id]").forEach((e) => (ids[e.id] = (ids[e.id] || 0) + 1));
  Object.entries(ids).filter(([, n]) => n > 1).forEach(([id]) => out.push(`DUPID ${id}`));
  out.push(`H1=${document.querySelectorAll("h1").length}`);
  // Naslovi: preskakanje razina
  let last = 0; document.querySelectorAll("main h1, main h2, main h3, main h4").forEach((h) => { const l = +h.tagName[1]; if (last && l > last + 1) out.push(`HSKIP ${h.tagName} "${h.textContent.trim().slice(0, 30)}"`); last = l; });
  // Kontrast teksta (gruba provjera na čistoj pozadini)
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  // Podloge koje crta susjedni element (penjanjem po precima ih se ne može naći): najsvjetlija boja
  // koja stvarno stoji iza teksta. Bez ovoga se takav tekst uspoređuje s bojom stranice (lažna uzbuna).
  const BACKDROP = [[".film-meta", "rgb(28, 77, 89)"] /* dno .film-water */, [".topic.is-active", "rgb(14, 30, 43)"] /* .topics-ind */];
  const bgOf = (el) => { for (const [sel, c] of BACKDROP) if (el.closest(sel)) return rgb(c); for (let p = el; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== "none") return null; const c = rgb(s.backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > 0.95)) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const seen = new Set();
  [...document.querySelectorAll("main p, main span, main a, main small, main li, main h2, main h3, main strong, main label, main button, footer p, footer a, footer span")].forEach((el) => {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    if (el.closest("[aria-hidden=true]") || !el.offsetParent) return;
    const s = getComputedStyle(el); if (+s.opacity < 1) return;
    const bg = bgOf(el); if (!bg) return;
    const fg = rgb(s.color); if (fg[3] !== undefined && fg[3] < 1) { fg[0] = fg[0] * fg[3] + bg[0] * (1 - fg[3]); fg[1] = fg[1] * fg[3] + bg[1] * (1 - fg[3]); fg[2] = fg[2] * fg[3] + bg[2] * (1 - fg[3]); }
    const a = lum(fg), b = lum(bg); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 600);
    if (cr < (big ? 3 : 4.5)) { const k = `${el.tagName}.${el.className}`; if (!seen.has(k)) { seen.add(k); out.push(`CONTRAST ${cr.toFixed(2)} ${k} "${el.textContent.trim().slice(0, 24)}"`); } }
  });
  return out.join(" | ");
})()
