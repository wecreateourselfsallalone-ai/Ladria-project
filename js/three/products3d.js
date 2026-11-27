// 3D ambalaža od jednostavnih oblika: teglica, bočica s kapaljkom, tuba, sprej, kutija, vrećica.
// Boje i natpisi dolaze iz product.pack (js/data/products.js). Etikete se crtaju na canvas
// u omjeru stvarne površine, pa natpisi nisu razvučeni.
//
// Izgled: satenska i mat plastika, mutno staklo, papirnate etikete. Bez jakog clearcoata
// (to je izgledalo kao plastika iz igračke). Svi rubovi su zaobljeni.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { roughnessNoise, grainNormalTexture, ribsTexture } from "./look.js";

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('600 160px "Cormorant"'), document.fonts.load('600 40px "Inter"')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {}
}

const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 150;
};
const darker = (hex, k = 0.85) => "#" + new THREE.Color(hex).multiplyScalar(k).getHexString();

/**
 * Tekstura za omatanje (valjak) ili ravnu plohu.
 * worldW/worldH: stvarna širina (opseg) i visina plohe → canvas istog omjera.
 * repeat: koliko puta se natpis ponavlja po širini (2 za valjak = sprijeda i straga).
 * Canvas sadrži jedan natpis, a tekstura se ponavlja → dvostruko oštriji tekst za istu memoriju.
 */
function printTexture({ worldW, worldH, bg, ink, accent, caption, repeat = 2, brand = 0.42, y = 0.5, band = null, face = false, res = 768 }) {
  const segW = worldW / repeat;
  const H = Math.round(Math.min(res, (4096 * worldH) / segW));
  const W = Math.round((H * segW) / worldH);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (band) {
    ctx.fillStyle = band.color;
    ctx.fillRect(0, H * band.from, W, H * (band.to - band.from));
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const x = W / 2;
  ctx.fillStyle = ink;
  ctx.font = `600 ${H * brand * 0.62}px "Cormorant", Georgia, serif`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${H * brand * 0.08}px`;
  ctx.fillText("L’ADRIA", x, H * (y - brand * 0.12));
  ctx.fillStyle = accent;
  ctx.font = `600 ${H * brand * 0.15}px Inter, sans-serif`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${H * brand * 0.04}px`;
  ctx.fillText(caption.toUpperCase(), x, H * (y + brand * 0.36));
  if (face) {
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = H * 0.008;
    ctx.beginPath();
    ctx.ellipse(x, H * 0.72, H * 0.07, H * 0.09, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = repeat;
  t.anisotropy = 16; // three ga sam ograniči na maksimum GPU-a
  return t;
}

/* ---------- Geometrija ---------- */
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Valjak sa zaobljenim gornjim i donjim rubom (centriran kao CylinderGeometry). */
function roundedCyl(r, h, b, seg, steps = 6) {
  const pts = [[0, 0], [r - b, 0]];
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * Math.PI / 2;
    pts.push([r - b + Math.sin(a) * b, b - Math.cos(a) * b]);
  }
  pts.push([r, h - b]);
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * Math.PI / 2;
    pts.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]);
  }
  pts.push([0, h]);
  return lathe(pts, seg).translate(0, -h / 2, 0);
}

/* ---------- Materijali ---------- */
// Satenska plastika: mekan, širok odsjaj, blago neujednačena hrapavost
const satin = (color, { roughness = 0.42, ...extra } = {}) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(roughness, 0.08),
  specularIntensity: 0.7, sheen: 0.15, sheenRoughness: 0.8, sheenColor: new THREE.Color("#F2ECE2"), ...extra,
});
// Papir / mat karton
const paper = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.78, ...extra });
// Mutno (satinirano) staklo; prava transmisija ne radi na prozirnoj pozadini, pa je ovo "gusto" staklo
const frosted = (color) => new THREE.MeshPhysicalMaterial({
  color, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(0.26, 0.06), ior: 1.5, specularIntensity: 0.9,
  sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color("#FFFFFF"),
});
// Brušeno zlato
const gold = () => new THREE.MeshStandardMaterial({ color: "#C9A15A", metalness: 1, roughness: 1, roughnessMap: roughnessNoise(0.38, 0.06) });

function shadowsOn(g) {
  g.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
  return g;
}

// Pomakni sve dijelove tako da je ishodište u sredini visine
function center(g, height) {
  g.children.forEach((m) => (m.position.y -= height / 2));
  return shadowsOn(g);
}

/* ---------- Teglica ---------- */
export async function createJar({ low = false, body = "#F4F1EA", cap = "#2F6F7E", caption = "Regenerative Cream", wide = 1 } = {}) {
  await fontsReady();
  const seg = low ? 36 : 72;
  const res = low ? 384 : 768;
  const g = new THREE.Group();
  const labelBg = isDark(body) ? "#F7F3EC" : "#FBFAF7";

  g.add(new THREE.Mesh(lathe([[0, 0], [0.78, 0], [0.87, 0.04], [0.9, 0.14], [0.9, 0.84], [0.85, 0.92], [0.8, 0.96], [0, 0.96]], seg), satin(body)));
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.904, 0.904, 0.46, seg, 1, true, -Math.PI / 2),
    paper("#ffffff", { map: printTexture({ worldW: 2 * Math.PI * 0.904, worldH: 0.46, bg: labelBg, ink: "#0E1E2B", accent: "#2F6F7E", caption, brand: 0.62, res }) })
  );
  label.position.y = 0.48;
  g.add(label);

  const lid = new THREE.Mesh(roundedCyl(0.93, 0.47, 0.06, seg), satin(cap, { roughness: 0.55 }));
  lid.position.y = 0.95 + 0.235;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.012, 8, seg), gold());
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.96;
  g.add(lid, ring);
  g.scale.set(wide, 1, wide);
  return center(g, 1.42);
}

/* ---------- Gel jastučići (uz teglicu za Eye Patches) ---------- */
function crescent() {
  // Isti oblik kao u SVG ilustraciji: M0 0 C 18 46, 92 46, 110 0 C 86 26, 24 26, 0 0
  const s = new THREE.Shape();
  const k = 1 / 110;
  s.moveTo(0, 0);
  s.bezierCurveTo(18 * k, -46 * k, 92 * k, -46 * k, 110 * k, 0);
  s.bezierCurveTo(86 * k, -26 * k, 24 * k, -26 * k, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 32 });
  geo.center();
  return geo;
}
const gelMat = () => new THREE.MeshPhysicalMaterial({
  color: "#E7C477", metalness: 0, roughness: 0.3, specularIntensity: 0.8, sheen: 0.5, sheenColor: new THREE.Color("#F6E3B1"),
  attenuationColor: new THREE.Color("#D9A84E"),
});

/* ---------- Bočica kreme s pumpicom (hero naslovnice) ---------- */
// Tisak izravno na bočici (prozirna podloga): naziv, tanka crta, vrsta proizvoda i količina.
// Jedan natpis zauzima pola opsega, tekstura se ponavlja dvaput (sprijeda i straga).
function bottlePrint({ worldW, worldH, ink, accent, caption, res }) {
  const H = res, W = Math.round((H * worldW) / worldH);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const x = W / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const spaced = (px) => { if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`; };

  ctx.fillStyle = ink;
  ctx.font = `600 ${H * 0.146}px "Cormorant", Georgia, serif`;
  spaced(H * 0.02);
  ctx.fillText("L’ADRIA", x + H * 0.012, H * 0.36);

  ctx.fillStyle = accent;
  ctx.fillRect(x - H * 0.07, H * 0.5, H * 0.14, Math.max(2, H * 0.004));
  ctx.font = `600 ${H * 0.04}px Inter, sans-serif`;
  spaced(H * 0.014);
  ctx.fillText(caption.toUpperCase(), x + H * 0.007, H * 0.588);

  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.62;
  ctx.font = `500 ${H * 0.03}px Inter, sans-serif`;
  spaced(H * 0.008);
  ctx.fillText("MORSKE ALGE · KOLAGEN", x, H * 0.69);
  ctx.fillText("50 ml · 1.7 fl oz", x, H * 0.9);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 2;
  t.anisotropy = 16;
  return t;
}

// Profil od ravnih dijelova i lukova → dovoljno točaka da rame i dno nemaju vidljive bridove
const profile = (draw, seg, div = 18) => {
  const path = new THREE.Path();
  draw(path);
  return new THREE.LatheGeometry(path.getPoints(div), seg);
};

export async function createCreamBottle({ low = false, body = "#D9D1C3", cap = "#3E717D", caption = "Regenerative Cream" } = {}) {
  await fontsReady();
  const seg = low ? 56 : 112;
  const div = low ? 10 : 18;
  const g = new THREE.Group();
  const R = 0.53;

  // Tijelo: zaobljeno dno, ravan plašt, meko rame, kratak vrat
  const shell = new THREE.Mesh(
    profile((p) => {
      p.moveTo(0, 0);
      p.lineTo(0.4, 0);
      p.quadraticCurveTo(R, 0, R, 0.13);
      p.lineTo(R, 1.25);
      p.bezierCurveTo(R, 1.47, 0.45, 1.575, 0.3, 1.6);
      p.quadraticCurveTo(0.255, 1.607, 0.255, 1.645);
      p.lineTo(0.255, 1.7);
      p.lineTo(0, 1.7);
    }, seg, div),
    new THREE.MeshPhysicalMaterial({
      color: body, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(0.46, 0.1, [2, 2]),
      normalMap: grainNormalTexture([7, 5]), normalScale: new THREE.Vector2(0.07, 0.07),
      specularIntensity: 0.75, sheen: 0.2, sheenRoughness: 0.7, sheenColor: new THREE.Color("#F4EEE4"),
    })
  );

  const print = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.0016, R + 0.0016, 0.98, seg, 1, true, -Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: bottlePrint({ worldW: Math.PI * R, worldH: 0.98, ink: "#1B2C36", accent: cap, caption, res: low ? 512 : 1024 }),
      transparent: true, depthWrite: false, roughness: 0.5, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
  );
  print.position.y = 0.72;

  // Navojni čep s rebrima i tanki zlatni prsten na spoju s bočicom
  const capMat = (roughness) => new THREE.MeshPhysicalMaterial({
    color: cap, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(roughness, 0.1, [2, 1]),
    normalMap: grainNormalTexture([4, 2]), normalScale: new THREE.Vector2(0.06, 0.06), specularIntensity: 0.7,
  });
  const closure = new THREE.Mesh(roundedCyl(0.278, 0.24, 0.028, seg), capMat(0.56));
  closure.material.bumpMap = ribsTexture(44);
  closure.material.bumpScale = 0.9;
  closure.position.y = 1.82;
  const ring = new THREE.Mesh(roundedCyl(0.29, 0.042, 0.012, seg), gold());
  ring.position.y = 1.712;

  // Pumpica: tanka osovina, glava sa zaobljenim vrhom i spljošteni izljev koji se blago spušta
  const headMat = capMat(0.5);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.12, seg / 2), headMat);
  stem.position.y = 1.99;
  const head = new THREE.Mesh(
    profile((p) => {
      p.moveTo(0, 0);
      p.lineTo(0.195, 0);
      p.quadraticCurveTo(0.215, 0, 0.215, 0.02);
      p.lineTo(0.215, 0.095);
      p.bezierCurveTo(0.215, 0.145, 0.13, 0.152, 0, 0.152);
    }, seg, div),
    headMat
  );
  head.position.y = 2.025;
  const spout = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.3, 8, low ? 16 : 28), headMat);
  spout.rotation.z = Math.PI / 2 + 0.13;
  spout.scale.set(0.82, 1, 1.4);
  spout.position.set(-0.25, 2.092, 0);

  g.add(shell, print, closure, ring, stem, head, spout);
  center(g, 2.18);
  print.castShadow = false;
  return g;
}

/* ---------- Restorative Mist: bočica za zaron u heroju (prema fotografijama ambalaže) ---------- */
// Mjere s fotografija (Ladria pictures/Bocica za uron): mat bijelo tijelo, visina tijela ≈ 2,2 promjera,
// gotovo ravno rame, blago zaobljeno dno; kromirana glava raspršivača u tri stepenice.
// Ishodište je u sredini ukupne visine (kao kod ostalih modela). sea-scene.js iz ovoga uzima mjere.
export const MIST_HERO = { radius: 0.4, body: 1.74, height: 2.49, halfH: 1.245, capFrom: 1.74 / 2.49 };

// Tisak na tijelu: cijeli opseg na jednoj teksturi (sprijeda i straga su različiti).
// u = 0.25 je prednja strana (lokalni +z), u = 0.75 stražnja.
function mistPrint({ worldW, worldH, res }) {
  const H = res, W = Math.round((H * worldW) / worldH);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const k = H / worldH; // pikseli po jedinici svijeta
  const spaced = (px) => { if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`; };

  // Sprijeda: okomito, čita se odozdo prema gore. Zakrenuti sustav: x ide prema gore po bočici,
  // y prema desno, pa je "ispod" natpisa (veći y) desno na bočici.
  ctx.save();
  ctx.translate(W * 0.25, H * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#1B8790";
  ctx.font = `500 ${0.3 * k}px "Cormorant", Georgia, serif`;
  spaced(0.012 * k);
  // dužina natpisa ≈ 70 % tijela, sredina lijevo od osi bočice
  const brand = "L’ADRIA";
  const want = 0.7 * MIST_HERO.body * k;
  const w = ctx.measureText(brand).width;
  if (w > 0) ctx.font = `500 ${0.3 * k * (want / w)}px "Cormorant", Georgia, serif`;
  ctx.fillText(brand, 0, 0.035 * k);
  ctx.fillStyle = "#5B6970";
  ctx.font = `500 ${0.058 * k}px Inter, sans-serif`;
  spaced(0.017 * k);
  ctx.fillText("RESTORATIVE MIST", 0.07 * k, 0.115 * k);
  ctx.restore();

  // Straga: kratki blok sitnog teksta, lijevo poravnat
  const x0 = W * 0.75 - 0.25 * k;
  let y = H * 0.5 - 0.55 * k;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#59646B";
  const line = (txt, size, gap, weight = 400) => {
    ctx.font = `${weight} ${size * k}px Inter, sans-serif`;
    ctx.fillText(txt, x0, y);
    y += gap * k;
  };
  spaced(0.004 * k);
  line("RESTORATIVE MIST", 0.03, 0.06, 500);
  spaced(0);
  ["Apply generously on clean skin,", "before serum and moisturizer.", "It can also be used during the", "day, to restore skin’s lost", "moisture."]
    .forEach((s) => line(s, 0.027, 0.04));
  y += 0.07 * k;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(x0, y, 0.5 * k, Math.max(1, 0.003 * k));
  ctx.globalAlpha = 1;
  y += 0.14 * k;
  [["EN", "RESTORATIVE MIST"], ["FR", "BRUME RÉPARATRICE"], ["IT", "NEBBIA RICOSTITUENTE"], ["DE", "REGENERIERENDER NEBEL"], ["HR", "OBNAVLJAJUĆA MAGLICA"]]
    .forEach(([a, b]) => {
      ctx.font = `600 ${0.024 * k}px Inter, sans-serif`;
      ctx.fillText(a, x0, y);
      ctx.font = `400 ${0.024 * k}px Inter, sans-serif`;
      ctx.fillText(b, x0 + 0.06 * k, y);
      y += 0.036 * k;
    });
  y += 0.2 * k;
  line("125 ml", 0.04, 0.05, 300);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

// Krom odražava okolinu: uz svijetlu okolinu scene izgledao je kao bijela plastika. Vlastita
// "studijska" okolina s vodoravnim tamnim i svijetlim prugama daje pruge kao na fotografijama.
let chromeEnv = null;
function chromeEnvironment() {
  if (chromeEnv) return chromeEnv;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  // po visini: svijetlo nebo, svijetao horizont, tamnija traka ispod
  const gr = ctx.createLinearGradient(0, 0, 0, 256);
  [[0, "#FFFFFF"], [0.3, "#F2F4F5"], [0.42, "#C4CACE"], [0.5, "#E8EBED"], [0.58, "#B5BBC0"],
    [0.68, "#4A5055"], [0.78, "#2E3438"], [0.9, "#8A9196"], [1, "#5A6166"]].forEach(([o, col]) => gr.addColorStop(o, col));
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 512, 256);
  // po obodu: nekoliko mekih tamnih "zidova" studija → okomite pruge preko kroma
  [[0.08, 0.05], [0.37, 0.035], [0.62, 0.06], [0.86, 0.04]].forEach(([x, w]) => {
    const s = ctx.createLinearGradient((x - w) * 512, 0, (x + w) * 512, 0);
    s.addColorStop(0, "rgba(30,34,38,0)");
    s.addColorStop(0.5, "rgba(30,34,38,0.75)");
    s.addColorStop(1, "rgba(30,34,38,0)");
    ctx.fillStyle = s;
    ctx.fillRect((x - w) * 512, 0, 2 * w * 512, 256);
  });
  chromeEnv = new THREE.CanvasTexture(c);
  chromeEnv.mapping = THREE.EquirectangularReflectionMapping;
  chromeEnv.colorSpace = THREE.SRGBColorSpace;
  return chromeEnv;
}

export async function createMistHero({ low = false, body = "#ECEDED" } = {}) {
  await fontsReady();
  const seg = low ? 56 : 112;
  const div = low ? 10 : 18;
  const { radius: R, body: B } = MIST_HERO;
  const g = new THREE.Group();

  // Tijelo: blago zaobljeno dno, ravan plašt, gotovo ravno rame s malim zaobljenjem
  const shell = new THREE.Mesh(
    profile((p) => {
      p.moveTo(0, 0);
      p.lineTo(R - 0.07, 0);
      p.quadraticCurveTo(R, 0, R, 0.09);
      p.lineTo(R, B - 0.075);
      p.quadraticCurveTo(R, B, R - 0.075, B);
      p.lineTo(0, B);
    }, seg, div),
    new THREE.MeshPhysicalMaterial({
      color: body, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(0.5, 0.08, [2, 2]),
      normalMap: grainNormalTexture([7, 5]), normalScale: new THREE.Vector2(0.05, 0.05),
      specularIntensity: 0.65, sheen: 0.2, sheenRoughness: 0.7, sheenColor: new THREE.Color("#F4F7F8"),
    })
  );

  const printH = B - 0.24;
  const print = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.0016, R + 0.0016, printH, seg, 1, true, -Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: mistPrint({ worldW: 2 * Math.PI * R, worldH: printH, res: low ? 640 : 1280 }),
      transparent: true, depthWrite: false, roughness: 0.55, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
  );
  print.position.y = 0.12 + printH / 2;

  // Kromirana glava: široki prsten, uža stepenica, glava s tamnim umetkom na vrhu i rupicom sprijeda
  const chrome = new THREE.MeshPhysicalMaterial({
    color: "#E4E8EB", metalness: 1, roughness: 1, roughnessMap: roughnessNoise(0.1, 0.03, [1, 2]),
    envMap: chromeEnvironment(), envMapIntensity: 1.1,
  });
  const dark = new THREE.MeshStandardMaterial({ color: "#16191C", metalness: 0.2, roughness: 0.45 });
  const collar = new THREE.Mesh(roundedCyl(0.246, 0.36, 0.022, seg), chrome);
  collar.position.y = B + 0.18;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.012, 8, seg), chrome);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = B + 0.3;
  const step = new THREE.Mesh(roundedCyl(0.176, 0.14, 0.018, seg), chrome);
  step.position.y = B + 0.36 + 0.07;
  const head = new THREE.Mesh(roundedCyl(0.148, 0.25, 0.03, seg), chrome);
  head.position.y = B + 0.5 + 0.125;
  const insert = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, seg / 2), dark);
  insert.position.y = B + 0.75;
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16), dark);
  hole.rotation.x = Math.PI / 2;
  hole.position.set(0, B + 0.67, 0.147);

  g.add(shell, print, collar, lip, step, head, insert, hole);
  center(g, MIST_HERO.height);
  print.castShadow = false;
  g.userData.dims = MIST_HERO;
  return g;
}

/* ---------- Bočica s kapaljkom ---------- */
export async function createSerum({ low = false, body = "#8FB2B8", cap = "#0E1E2B", caption = "Revitalizing Serum" } = {}) {
  await fontsReady();
  const seg = low ? 28 : 56;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(
    lathe([[0, 0], [0.42, 0], [0.48, 0.06], [0.5, 0.18], [0.5, 1.1], [0.44, 1.24], [0.24, 1.34], [0.22, 1.42], [0, 1.42]], seg),
    frosted(body)
  ));
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.505, 0.505, 0.5, seg, 1, true, -Math.PI / 2),
    paper("#ffffff", { map: printTexture({ worldW: 2 * Math.PI * 0.505, worldH: 0.5, bg: "#F7F3EC", ink: "#0E1E2B", accent: "#2F6F7E", caption, brand: 0.55, res: low ? 384 : 768 }) })
  );
  label.position.y = 0.62;
  const collar = new THREE.Mesh(roundedCyl(0.27, 0.26, 0.04, seg), satin(cap, { roughness: 0.48 }));
  collar.position.y = 1.52;
  // Gumena kapaljka: mat
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 8, seg / 2), satin(cap, { roughness: 0.72 }));
  bulb.position.y = 1.95;
  g.add(label, collar, bulb);
  return center(g, 2.3);
}

/* ---------- Tuba (stoji na čepu, prema vrhu se spljošti) ---------- */
export async function createTube({ low = false, body = "#F4F1EA", cap = "#2F6F7E", caption = "Eye Cream" } = {}) {
  await fontsReady();
  const seg = low ? 32 : 64;
  const g = new THREE.Group();
  const h = 2.0, r = 0.42;
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 24, true, -Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) + h / 2) / h; // 0 dolje, 1 gore
    pos.setX(i, pos.getX(i) * (1 + t * 0.32));
    pos.setZ(i, pos.getZ(i) * (1 - t * 0.9));
  }
  geo.computeVertexNormals();
  const ink = isDark(body) ? "#F7F3EC" : "#0E1E2B";
  const tube = new THREE.Mesh(geo, satin("#ffffff", {
    roughness: 0.48,
    side: THREE.DoubleSide,
    map: printTexture({ worldW: 2 * Math.PI * r * 1.15, worldH: h, bg: body, ink, accent: isDark(body) ? "#E9F0F1" : "#2F6F7E", caption, brand: 0.2, y: 0.6, res: low ? 384 : 768 }),
  }));
  tube.position.y = 0.42 + h / 2;
  const crimp = new THREE.Mesh(new RoundedBoxGeometry(r * 2 * 1.36, 0.14, 0.09, 2, 0.03), satin(body, { roughness: 0.6 }));
  crimp.position.y = 0.42 + h + 0.05;
  const capM = new THREE.Mesh(roundedCyl(0.38, 0.42, 0.05, seg), satin(cap, { roughness: 0.5 }));
  capM.position.y = 0.21;
  g.add(tube, crimp, capM);
  return center(g, 0.42 + h + 0.12);
}

/* ---------- Sprej ---------- */
export async function createMist({ low = false, body = "#DCEBEC", cap = "#2F6F7E", caption = "Restorative Mist" } = {}) {
  await fontsReady();
  const seg = low ? 32 : 64;
  const g = new THREE.Group();
  const r = 0.5, h = 2.1;
  const bottle = new THREE.Mesh(roundedCyl(r, h, 0.08, seg), satin(body, { roughness: 0.4 }));
  bottle.position.y = h / 2;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.003, r + 0.003, h - 0.3, seg, 1, true, -Math.PI / 2),
    satin("#ffffff", {
      roughness: 0.45,
      map: printTexture({ worldW: 2 * Math.PI * r, worldH: h - 0.3, bg: body, ink: "#0E1E2B", accent: "#2F6F7E", caption, brand: 0.17, band: { color: "rgba(255,255,255,.55)", from: 0.34, to: 0.66 }, res: low ? 384 : 768 }),
    })
  );
  label.position.y = h / 2;
  const capMat = satin(cap, { roughness: 0.5 });
  const shoulder = new THREE.Mesh(lathe([[0, 0], [r - 0.04, 0], [r - 0.08, 0.06], [0.31, 0.17], [0.3, 0.18], [0, 0.18]], seg), satin(body, { roughness: 0.4 }));
  shoulder.position.y = h - 0.02;
  const collar = new THREE.Mesh(roundedCyl(0.28, 0.22, 0.03, seg), capMat);
  collar.position.y = h + 0.27;
  const actuator = new THREE.Mesh(roundedCyl(0.19, 0.36, 0.05, seg), capMat);
  actuator.position.y = h + 0.56;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 16), capMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(0.22, h + 0.62, 0);
  g.add(bottle, label, shoulder, collar, actuator, nozzle);
  return center(g, h + 0.76);
}

/* ---------- Kutija (setovi), s malom bočicom i teglicom ispred kao na ilustraciji ---------- */
export async function createBox({ low = false, body = "#2F6F7E", cap = "#E9F0F1", caption = "KIT", minis = true } = {}) {
  await fontsReady();
  const g = new THREE.Group();
  const w = 2, h = 1.6, d = 1.1;
  const ink = isDark(body) ? "#F7F3EC" : "#0E1E2B";
  const front = printTexture({ worldW: w, worldH: h, bg: body, ink, accent: isDark(body) ? "#E9F0F1" : "#2F6F7E", caption, repeat: 1, brand: 0.32, y: 0.36, band: { color: cap, from: 0.66, to: 0.74 }, res: low ? 384 : 768 });
  const side = paper(body);
  const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.03), [side, side, side, side, paper("#ffffff", { map: front }), side]);
  box.position.y = h / 2;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(w + 0.08, 0.22, d + 0.08, 3, 0.04), paper(darker(body, 0.88)));
  lid.position.y = h + 0.05;
  g.add(box, lid);
  center(g, h + 0.16);

  if (minis) {
    const miniBody = cap === "#0E1E2B" ? "#E9F0F1" : cap;
    const miniCap = darker(body, 0.85);
    const serum = await createSerum({ low, body: miniBody, cap: miniCap, caption: "Serum" });
    serum.scale.setScalar(0.42);
    serum.position.set(-0.55, -(h + 0.16) / 2 + (2.3 * 0.42) / 2, d / 2 + 0.35);
    const jar = await createJar({ low, body: miniBody, cap: miniCap, caption: "Cream" });
    jar.scale.setScalar(0.4);
    jar.position.set(0.5, -(h + 0.16) / 2 + (1.42 * 0.4) / 2, d / 2 + 0.4);
    g.add(serum, jar);
  }
  return g;
}

/* ---------- Vrećica sheet maske ---------- */
export async function createSachet({ low = false, body = "#2F6F7E", caption = "Sheet Mask" } = {}) {
  await fontsReady();
  const g = new THREE.Group();
  const w = 1.4, h = 2.4, d = 0.08;
  const ink = isDark(body) ? "#F7F3EC" : "#0E1E2B";
  const front = printTexture({ worldW: w, worldH: h, bg: body, ink, accent: isDark(body) ? "#E9F0F1" : "#2F6F7E", caption, repeat: 1, brand: 0.2, y: 0.4, face: true, res: low ? 384 : 768 });
  // Folija: satenska, malo sjajnija od kutije
  const side = satin(body, { roughness: 0.36 });
  const pack = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.035), [side, side, side, side, satin("#ffffff", { map: front, roughness: 0.36 }), side]);
  pack.position.y = h / 2;
  const crimpMat = satin(darker(body, 0.85), { roughness: 0.6 });
  const top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.16, d + 0.01, 2, 0.02), crimpMat);
  top.position.y = h - 0.08;
  const bottom = top.clone();
  bottom.position.y = 0.08;
  g.add(pack, top, bottom);
  return center(g, h);
}

/** Model za bilo koji proizvod iz products.js */
export async function createModel(product, { low = false } = {}) {
  const p = product.pack;
  const opts = { low, body: p.body, cap: p.cap, caption: p.short };
  switch (p.shape) {
    case "jar": return createJar(opts);
    case "patches": {
      const jar = await createJar({ ...opts, wide: 1.15 });
      // Dva gel jastučića položena na poklopac (vrh poklopca je na y ≈ 0.71)
      const geo = crescent(), mat = gelMat();
      [[-0.28, 0.745, 0.18, 0.3, 0.08], [0.3, 0.79, -0.12, -0.45, 0.3]].forEach(([x, y, z, spin, tilt]) => {
        const m = new THREE.Mesh(geo, mat);
        m.scale.setScalar(0.78);
        m.position.set(x, y, z);
        m.rotation.set(-Math.PI / 2 + tilt, 0, spin);
        m.castShadow = m.receiveShadow = true;
        jar.add(m);
      });
      return jar;
    }
    case "dropper": return createSerum(opts);
    case "tube": return createTube(opts);
    case "mist": return createMist(opts);
    case "sachet": return createSachet(opts);
    case "box": return createBox(opts);
    case "duo": {
      const [a, b] = p.items ?? ["mist", "jar"];
      const g = new THREE.Group();
      const ma = await createModel({ pack: { ...p, shape: a } }, { low });
      const mb = await createModel({ pack: { ...p, shape: b } }, { low });
      mb.scale.multiplyScalar(0.8);
      // Oba stoje na istom podu (dno na y = 0), pa cijelu grupu centriraj po visini
      const ba = new THREE.Box3().setFromObject(ma), bb = new THREE.Box3().setFromObject(mb);
      ma.position.set(-0.75, -ba.min.y, 0);
      mb.position.set(0.85, -bb.min.y, 0.3);
      const h = Math.max(ba.max.y - ba.min.y, bb.max.y - bb.min.y);
      g.add(ma, mb);
      g.children.forEach((m) => (m.position.y -= h / 2));
      return g;
    }
    default: return createJar(opts);
  }
}
