// Dodatni kadrovi galerije proizvoda (umjesto fotografija):
// detalj etikete, tekstura proizvoda i ilustracija sastojaka.

import { packshot } from "./packshot.js";

let uid = 0;

/** Približen kadar etikete */
export function detailShot(product) {
  return packshot(product).replace('viewBox="0 0 400 480"', 'viewBox="96 168 208 250"');
}

/** Tekstura: kremasti vrtlog u boji proizvoda */
export function textureShot(product) {
  const { tint, body } = product.pack;
  const id = ++uid;
  return `<svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Tekstura proizvoda ${product.name}">
    <defs>
      <radialGradient id="tx${id}" cx=".4" cy=".35" r=".8">
        <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="${tint}"/><stop offset="1" stop-color="${body}" stop-opacity=".55"/>
      </radialGradient>
      <linearGradient id="ts${id}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="400" height="480" fill="${tint}"/>
    <path d="M60 300 C 40 190, 150 110, 240 140 C 330 170, 360 250, 320 320 C 280 390, 170 400, 110 370 C 80 355, 66 330, 60 300 Z" fill="url(#tx${id})"/>
    <path d="M110 300 C 120 230, 190 190, 250 210 C 300 226, 300 280, 260 300 C 220 320, 180 290, 200 262" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".75"/>
    <path d="M140 320 C 170 340, 240 345, 280 320" fill="none" stroke="${body}" stroke-opacity=".25" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="190" cy="180" rx="60" ry="14" fill="url(#ts${id})" transform="rotate(-18 190 180)"/>
    <circle cx="300" cy="380" r="9" fill="#fff" opacity=".8"/><circle cx="322" cy="396" r="5" fill="#fff" opacity=".7"/>
    <text x="28" y="452" font-family="'Cormorant', Georgia, serif" font-style="italic" font-size="26" fill="#0E1E2B" opacity=".7">Tekstura</text>
  </svg>`;
}

/** Sastojci: alge, kristali soli i mjehurići iz dubine */
export function ingredientsShot(product) {
  const id = ++uid;
  let seed = [...product.id].reduce((s, c) => s + c.charCodeAt(0), 7);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const fronds = Array.from({ length: 6 }, (_, i) => {
    const x = 40 + i * 62 + rnd() * 20;
    const h = 180 + rnd() * 160;
    const sway = 30 + rnd() * 30;
    return `<path d="M${x} 480 C ${x - sway} ${480 - h * 0.4}, ${x + sway} ${480 - h * 0.7}, ${x + rnd() * 20} ${480 - h}" fill="none" stroke="#4F8F9C" stroke-width="${6 + rnd() * 6}" stroke-linecap="round" opacity="${0.5 + rnd() * 0.4}"/>`;
  }).join("");
  const crystals = Array.from({ length: 7 }, () => {
    const x = 60 + rnd() * 280, y = 120 + rnd() * 220, s = 8 + rnd() * 14, r = rnd() * 90;
    return `<rect x="${x}" y="${y}" width="${s}" height="${s}" transform="rotate(${r} ${x + s / 2} ${y + s / 2})" fill="#FFFFFF" opacity="${0.55 + rnd() * 0.4}"/>`;
  }).join("");
  const bubbles = Array.from({ length: 10 }, () =>
    `<circle cx="${30 + rnd() * 340}" cy="${40 + rnd() * 360}" r="${2 + rnd() * 7}" fill="none" stroke="#E9F0F1" stroke-opacity=".7" stroke-width="1.5"/>`
  ).join("");
  return `<svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sastojci iz Jadrana">
    <defs><linearGradient id="ig${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FB0B5"/><stop offset=".55" stop-color="#2F6F7E"/><stop offset="1" stop-color="#142A3B"/></linearGradient></defs>
    <rect width="400" height="480" fill="url(#ig${id})"/>
    ${fronds}${crystals}${bubbles}
    <text x="28" y="452" font-family="'Cormorant', Georgia, serif" font-style="italic" font-size="26" fill="#F7F3EC">Alge · sol · bilje</text>
  </svg>`;
}
