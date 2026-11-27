// Fotografije proizvoda: prava fotografija na prozirnoj pozadini (img/proizvodi/<id>-1.webp, vidi
// _alati/slike.mjs), a za proizvod bez fotografije stilizirana SVG ilustracija.
// packshot(product) → <svg> string. Svi oblici (i slike) imaju dno na (200, 410) u viewBoxu 400×480.

import { photos } from "../data/products.js";

let uid = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 150;
};
const inkOn = (bg) => (isDark(bg) ? "#F7F3EC" : "#0E1E2B");
const subOn = (bg) => (isDark(bg) ? "#E9F0F1" : "#2F6F7E");

const brand = (y, size, color) =>
  `<text x="200" y="${y}" text-anchor="middle" font-family="'Cormorant', Georgia, serif" font-weight="600" font-size="${size}" letter-spacing="${(size * 0.12).toFixed(1)}" fill="${color}">L’ADRIA</text>`;
const caption = (y, text, size, color) =>
  `<text x="200" y="${y}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="${size}" letter-spacing="${(size * 0.14).toFixed(1)}" fill="${color}">${esc(text.toUpperCase())}</text>`;

// Uvijek isti mali "odsjaj stakla"
const sheen = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#fff" opacity=".32"/>`;

/* ---------- Oblici ---------- */

function jar(p, g) {
  const label = isDark(p.body) ? "#F7F3EC" : "#FFFFFF";
  return `
    <rect x="112" y="226" width="176" height="54" rx="12" fill="url(#${g.c(p.cap)})"/>
    <rect x="112" y="250" width="176" height="2" fill="#000" opacity=".08"/>
    <rect x="104" y="272" width="192" height="138" rx="24" fill="url(#${g.c(p.body)})"/>
    <rect x="104" y="304" width="192" height="72" fill="${label}" opacity=".9"/>
    ${brand(338, 21, "#0E1E2B")}
    ${caption(360, p.short, 8.5, "#2F6F7E")}
    ${sheen(118, 282, 12, 118)}`;
}

function tube(p, g) {
  const ink = inkOn(p.body);
  let lines = "";
  for (let x = 152; x <= 248; x += 8) lines += `<rect x="${x}" y="114" width="1" height="18" fill="#000" opacity=".12"/>`;
  return `
    <path d="M150 130 L250 130 L234 352 Q232 362 222 362 L178 362 Q168 362 166 352 Z" fill="url(#${g.c(p.body)})"/>
    <rect x="144" y="112" width="112" height="22" rx="3" fill="${shade(p.body, -0.08)}"/>${lines}
    <rect x="168" y="356" width="64" height="54" rx="9" fill="url(#${g.c(p.cap)})"/>
    ${brand(226, 22, ink)}
    ${caption(250, p.short, 8.5, subOn(p.body))}
    <path d="M161 142 L171 142 L184 342 L177 342 Z" fill="#fff" opacity=".3"/>`;
}

function dropper(p, g) {
  return `
    <rect x="182" y="126" width="36" height="86" rx="18" fill="${shade(p.cap, -0.1)}"/>
    <rect x="186" y="134" width="6" height="58" rx="3" fill="#fff" opacity=".25"/>
    <rect x="170" y="202" width="60" height="38" rx="6" fill="url(#${g.c(p.cap)})"/>
    <rect x="138" y="232" width="124" height="178" rx="28" fill="url(#${g.c(p.body)})"/>
    <rect x="138" y="290" width="124" height="76" fill="#F7F3EC" opacity=".92"/>
    ${brand(322, 17, "#0E1E2B")}
    ${caption(344, p.short, 7.5, "#2F6F7E")}
    ${sheen(150, 246, 10, 150)}`;
}

function mist(p, g) {
  const dots = [[248, 128, 4], [262, 120, 3], [266, 136, 2.5], [280, 126, 3], [292, 116, 2], [296, 136, 2], [310, 126, 1.6]]
    .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${0.75 - i * 0.08}"/>`)
    .join("");
  return `
    ${dots}
    <rect x="182" y="110" width="36" height="44" rx="9" fill="url(#${g.c(p.cap)})"/>
    <rect x="216" y="122" width="16" height="10" rx="3" fill="${shade(p.cap, -0.1)}"/>
    <rect x="170" y="148" width="60" height="32" rx="6" fill="url(#${g.c(p.cap)})"/>
    <rect x="146" y="174" width="108" height="236" rx="22" fill="url(#${g.c(p.body)})"/>
    <rect x="146" y="252" width="108" height="86" fill="#FFFFFF" opacity=".55"/>
    ${brand(290, 18, "#0E1E2B")}
    ${caption(312, p.short, 7.5, "#2F6F7E")}
    ${sheen(158, 188, 10, 206)}`;
}

function patches(p, g) {
  const crescent = (tx, ty, rot, sc) =>
    `<path transform="translate(${tx} ${ty}) rotate(${rot}) scale(${sc})" d="M0 0 C 18 46, 92 46, 110 0 C 86 26, 24 26, 0 0 Z" fill="url(#${g.gel})"/>`;
  return `
    ${crescent(104, 150, -18, 1)}
    ${crescent(214, 118, 22, 0.9)}
    <rect x="98" y="248" width="204" height="46" rx="12" fill="url(#${g.c(p.cap)})"/>
    <rect x="92" y="286" width="216" height="124" rx="22" fill="url(#${g.c(p.body)})"/>
    <rect x="92" y="316" width="216" height="62" fill="#FFFFFF" opacity=".75"/>
    ${brand(346, 21, "#0E1E2B")}
    ${caption(366, p.short, 8.5, "#2F6F7E")}
    ${sheen(104, 296, 12, 104)}`;
}

function sachet(p, g) {
  const ink = inkOn(p.body);
  let crimp = "";
  for (let x = 130; x <= 270; x += 7) {
    crimp += `<rect x="${x}" y="108" width="1.2" height="20" fill="#000" opacity=".14"/><rect x="${x}" y="390" width="1.2" height="20" fill="#000" opacity=".14"/>`;
  }
  return `
    <rect x="124" y="106" width="152" height="304" rx="6" fill="url(#${g.c(p.body)})"/>
    <rect x="124" y="106" width="152" height="24" fill="${shade(p.body, -0.08)}"/>
    <rect x="124" y="388" width="152" height="22" fill="${shade(p.body, -0.08)}"/>${crimp}
    <path d="M124 130 L276 200 L276 250 L124 180 Z" fill="#fff" opacity=".1"/>
    ${brand(232, 25, ink)}
    ${caption(258, p.short, 9, subOn(p.body))}
    <g fill="none" stroke="${ink}" stroke-opacity=".4" stroke-width="2">
      <ellipse cx="200" cy="322" rx="32" ry="42"/>
      <ellipse cx="188" cy="312" rx="6" ry="3.5"/><ellipse cx="212" cy="312" rx="6" ry="3.5"/>
      <path d="M190 340 Q200 346 210 340"/>
    </g>`;
}

function box(p, g) {
  const ink = inkOn(p.body);
  const mini = { ...p, body: p.cap === "#0E1E2B" ? "#E9F0F1" : p.cap, cap: shade(p.body, -0.15) };
  return `
    <rect x="96" y="196" width="208" height="214" rx="10" fill="url(#${g.c(p.body)})"/>
    <rect x="90" y="186" width="220" height="32" rx="8" fill="${shade(p.body, -0.1)}"/>
    <path d="M96 292 C 140 272, 170 312, 200 292 S 260 272, 304 292 V 308 C 260 288, 230 328, 200 308 S 140 288, 96 308 Z" fill="${p.cap}" opacity=".85"/>
    ${brand(250, 26, ink)}
    ${caption(272, p.short, 8.5, subOn(p.body))}
    <g transform="translate(140 414) scale(.42) translate(-200 -410)">${dropper(mini, g)}</g>
    <g transform="translate(264 414) scale(.4) translate(-200 -410)">${jar(mini, g)}</g>`;
}

const SHAPES = { jar, tube, dropper, mist, patches, sachet, box };

function duo(p, g) {
  const [a, b] = p.items ?? ["mist", "jar"];
  return `
    <g transform="translate(150 410) scale(.82) translate(-200 -410)">${SHAPES[a](p, g)}</g>
    <g transform="translate(262 410) scale(.72) translate(-200 -410)">${SHAPES[b]({ ...p, body: p.cap === "#0E1E2B" ? p.body : shade(p.body, -0.05) }, g)}</g>`;
}
SHAPES.duo = duo;

/* ---------- Glavna funkcija ---------- */

export function packshot(product, { background = true } = {}) {
  const p = product.pack;
  const id = ++uid;
  // Registar gradijenata: g.c(boja) vraća id cilindričnog gradijenta za tu boju
  const grads = new Map();
  const g = {
    gel: `pg${id}`,
    c(color) {
      if (!grads.has(color)) grads.set(color, `p${id}_${grads.size}`);
      return grads.get(color);
    },
  };

  // Fotografija ima vlastitu meku sjenu; obrezana je na proizvod, pa joj se ovdje daje rub,
  // a dno slike sjeda na isto mjesto kao dno SVG ambalaže (y = 410)
  const photo = photos(product).find((f) => !f.full);
  let body;
  if (photo) {
    body = `<image href="${photo.src}" x="44" y="70" width="312" height="352" preserveAspectRatio="xMidYMax meet" decoding="async"/>`;
  } else {
    body = (SHAPES[p.shape] ?? jar)(p, g);
    if (p.small) body = `<g transform="translate(200 410) scale(.84) translate(-200 -410)">${body}</g>`;
  }

  const bg = background
    ? `<rect width="400" height="480" fill="${p.tint}"/>
       <circle cx="200" cy="250" r="158" fill="#fff" opacity=".38"/>
       <path d="M0 438 C 70 426, 130 450, 200 438 S 330 426, 400 438" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>
       <path d="M0 456 C 70 444, 130 468, 200 456 S 330 444, 400 456" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>`
    : "";

  return packshotSvg(product, bg, photo, grads, g, body);
}

/** Jedna fotografija iz galerije proizvoda: proizvod na pozadini kartice ili fotografija preko cijelog kadra. */
export function photoView(product, { src, full }, label = product.name) {
  const tint = product.pack.tint;
  const img = full
    ? `<image href="${src}" x="0" y="0" width="400" height="480" preserveAspectRatio="xMidYMid slice" decoding="async"/>`
    : `<rect width="400" height="480" fill="${tint}"/><circle cx="200" cy="250" r="158" fill="#fff" opacity=".38"/>
       <image href="${src}" x="28" y="40" width="344" height="400" preserveAspectRatio="xMidYMid meet" decoding="async"/>`;
  return `<svg class="packshot" viewBox="0 0 400 480" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid slice">${img}</svg>`;
}

function packshotSvg(product, bg, photo, grads, g, body) {
  const cyl = (name, c) => `
    <linearGradient id="${name}" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="${shade(c, -0.14)}"/>
      <stop offset=".32" stop-color="${shade(c, 0.12)}"/>
      <stop offset=".7" stop-color="${c}"/>
      <stop offset="1" stop-color="${shade(c, -0.2)}"/>
    </linearGradient>`;
  return `<svg class="packshot" viewBox="0 0 400 480" role="img" aria-label="${esc(product.name)}" preserveAspectRatio="xMidYMid slice">
    <defs>
      ${[...grads].map(([color, gid]) => cyl(gid, color)).join("")}
      <linearGradient id="${g.gel}" x1="0" x2="1"><stop offset="0" stop-color="#E4BF6F"/><stop offset=".5" stop-color="#F6E3B1"/><stop offset="1" stop-color="#E0B865"/></linearGradient>
    </defs>
    ${bg}
    ${photo ? "" : `<ellipse cx="200" cy="412" rx="112" ry="11" fill="#0E1E2B" opacity=".13"/>`}
    <g class="packshot-item"${photo ? ' style="transform-origin: 50% 85.4%"' : ""}>${body}</g>
  </svg>`;
}
