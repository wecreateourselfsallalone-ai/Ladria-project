// Generirane naslovne ilustracije za članke (umjesto fotografija):
// apstraktno more — nebo u gradijentu, sunce, slojevi valova.

let uid = 0;

export function cover(article) {
  const [deep, light, accent] = article.cover;
  const id = ++uid;
  // Stabilni "slučajni" brojevi iz id-a članka
  let seed = [...article.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  const sunX = 80 + rnd() * 240;
  const sunY = 80 + rnd() * 70;
  const waves = [0, 1, 2, 3].map((i) => {
    const y = 190 + i * 34 + rnd() * 10;
    const a = 10 + rnd() * 14;
    const p = rnd() * 100;
    return `<path d="M-20 ${y} C ${60 + p} ${y - a}, ${140 + p} ${y + a}, 220 ${y} S ${380 + p / 2} ${y - a}, 440 ${y} V 320 H -20 Z" fill="url(#cw${id})" opacity="${0.35 + i * 0.2}"/>`;
  }).join("");

  return `<svg class="cover" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="cs${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${accent}" stop-opacity=".55"/></linearGradient>
      <linearGradient id="cw${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${deep}" stop-opacity=".85"/></linearGradient>
      <radialGradient id="cg${id}"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="400" height="300" fill="url(#cs${id})"/>
    <circle cx="${sunX}" cy="${sunY}" r="90" fill="url(#cg${id})"/>
    <circle cx="${sunX}" cy="${sunY}" r="26" fill="${accent}" opacity=".85"/>
    <g class="cover-waves">${waves}</g>
  </svg>`;
}
