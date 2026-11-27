// L'ADRIA Rejuvenating Oil za scenu obale (O nama), napravljena prema slikama u
// "Ladria pictures/Bocica O nama" (sprijeda, bok, odozgo). Mjere i boje izmjerene su na slici
// sprijeda: promjer tijela 155 px = 0,22 jedinice.
//
// Zašto ovako (27. 11. 2026.): prva verzija imala je stakleno tijelo s propusnošću (transmission),
// ulje kao zasebno tijelo unutra i natpis kao prozirni sloj preko. Sunce u sceni je iza bočice, pa je
// staklo propuštalo svijetlo nebo i more (bijele trake), slojevi su se lomili jedan kroz drugi, a
// prednja strana nije imala svjetla. Sada je tijelo jedno: boja, meniskus, mutno dno i natpis su u
// jednoj teksturi; materijali su satenski s blagim šumom u hrapavosti, a bočica ima vlastitu
// "studijsku" refleksiju (nebo scene + softbox, tamna ploha ispred, traka iza) kao na fotografiji.
import * as THREE from 'three';

const PX = 0.22 / 155; // jedinica svijeta po pikselu slike sprijeda
const R = 77.5 * PX; // polumjer tijela (0,11)
const BODY = 453 * PX; // visina tijela (2,92 promjera)
const R_BOTTOM = 15 * PX; // zaobljenje dna
const R_SHOULDER = 18 * PX; // zaobljenje ramena
const NECK = 30 * PX; // grlo ispod prstena (ne vidi se)
const COLLAR_R = 46 * PX; // kromirani prsten: 92 px širok
const COLLAR_H = 75 * PX; //                  75 px visok
const COLLAR_ROUND = 9 * PX; // zaobljen gornji rub prstena
const GAP_R = 31 * PX; // unutarnji rub prstena (tamni procjep oko kapaljke, slika odozgo)
const BULB_R0 = 24 * PX; // kapaljka: 48 px pri dnu
const BULB_R1 = 23 * PX; //           46 px pri vrhu valjka
const BULB_H = 83 * PX; //            visina
const BULB_DOME = 28 * PX; //         visina zaobljenog vrha (polu-elipsa)
export const OIL_BOTTLE_HEIGHT = BODY + COLLAR_H + BULB_H;

// Tisak (sa slike sprijeda): "L’ADRIA" od 17,4 % do 85,9 % visine tijela, slova 0,80 R visoka
// (po luku), osnovna linija 0,28 R desno od osi; "REJUVENATING OIL" od 30,5 % do 72 % visine,
// slova ≈ 0,15 R, osnovna linija 0,58 R desno od osi.
const BRAND = { text: 'L’ADRIA', v0: 0.174, v1: 0.859, cap: 0.8 * R, base: 0.281 * R };
const SUB = { text: 'REJUVENATING OIL', v0: 0.305, v1: 0.72, cap: 0.15 * R, base: 0.58 * R };

// Boje tijela po visini (sRGB, sa slike, prije svjetla): tirkiz koji prema dnu tamni, meniskus,
// mutno prozirno dno
// (slika: sredina tijela #006a81 gore → #005367 dolje, traka svjetla #008aa3; mutno dno #dddfdf od
// ≈ 10 % visine u sredini; meniskus je mekan)
const BODY_STOPS = [
  [1.0, '#08839b'], [0.6, '#07788f'], [0.3, '#066b81'], [0.125, '#055d70'],
  [0.085, '#dbe3e4'], [0.045, '#e2e8e9'], [0.014, '#d6dede'], [0.0, '#b6c2c3'],
];
const ROUGH_STOPS = [[1.0, 0.27], [0.125, 0.29], [0.085, 0.6], [0.0, 0.64]]; // satensko staklo, mutno dno

/** Točke profila za LatheGeometry, s lukovima na zaobljenjima */
function profile(build) {
  const pts = [];
  const api = {
    to: (r, y) => pts.push(new THREE.Vector2(r, y)),
    arc: (cx, cy, rad, a0, a1, n = 12) => {
      for (let i = 1; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        pts.push(new THREE.Vector2(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad));
      }
    },
  };
  build(api);
  return pts;
}

function bodyGeometry(seg) {
  const pts = profile(({ to, arc }) => {
    to(0, 0); to(R - R_BOTTOM, 0);
    arc(R - R_BOTTOM, R_BOTTOM, R_BOTTOM, -Math.PI / 2, 0);
    to(R, BODY - R_SHOULDER);
    arc(R - R_SHOULDER, BODY - R_SHOULDER, R_SHOULDER, 0, Math.PI / 2);
    to(NECK, BODY); to(NECK, BODY + 0.012); to(0, BODY + 0.012);
  });
  // šav na stražnjoj strani: u = 0,5 je prednja strana (+z)
  const geo = new THREE.LatheGeometry(pts, seg, Math.PI, Math.PI * 2);
  // v po visini (ne po rednom broju točke), da tekstura nije razvučena na zaobljenjima
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, THREE.MathUtils.clamp(pos.getY(i) / BODY, 0, 1));
  return geo;
}

/** Tekstura tijela (boja ili hrapavost): cijeli opseg, v po visini */
function bodyTexture({ W, mode, maxAniso }) {
  const H = Math.round((W * BODY) / (2 * Math.PI * R));
  const kx = W / (2 * Math.PI * R), ky = H / BODY; // piksela po jedinici (oko i po visini)
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const Y = (v) => (1 - v) * H;

  // podloga po visini
  const g = x.createLinearGradient(0, 0, 0, H);
  if (mode === 'color') BODY_STOPS.forEach(([v, col]) => g.addColorStop(1 - v, col));
  else ROUGH_STOPS.forEach(([v, r]) => { const s = Math.round(r * 255); g.addColorStop(1 - v, `rgb(${s},${s},${s})`); });
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  if (mode === 'rough') {
    // blag šum u hrapavosti: jednolika hrapavost izgleda kao CG
    const n = 64, img = new ImageData(n, n);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n * n; i++) { const v = 100 + rnd() * 55; img.data.set([v, v, v, 255], i * 4); }
    const nc = document.createElement('canvas'); nc.width = nc.height = n;
    nc.getContext('2d').putImageData(img, 0, 0);
    x.globalAlpha = 0.12;
    x.imageSmoothingEnabled = true;
    x.drawImage(nc, 0, 0, W, H);
    x.globalAlpha = 1;
  }

  // tisak: bijela boja, nešto hrapaviji od stakla
  x.fillStyle = x.strokeStyle = mode === 'color' ? '#f1f4f4' : 'rgb(140,140,140)';
  const line = (spec, weight, family, stroke) => {
    // stvarna visina verzala za ovaj font, da slova budu visoka kao na slici
    x.font = `${weight} 100px ${family}`;
    const capRatio = (x.measureText('H').actualBoundingBoxAscent || 66) / 100;
    const size = (spec.cap * kx) / capRatio;
    x.font = `${weight} ${size.toFixed(1)}px ${family}`;
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    const w0 = x.measureText(spec.text).width;
    const want = (spec.v1 - spec.v0) * BODY * ky;
    // kraći od zadanog: razmak između slova; duži: slova se suze (Cormorant je širi od pisma na bočici)
    const s = Math.max(0, (want - w0) / spec.text.length);
    const squeeze = Math.min(1, want / w0);
    if ('letterSpacing' in x) x.letterSpacing = `${s}px`;
    x.save();
    // okomito, čita se odozdo prema gore: lokalna x os ide prema vrhu bočice, y prema desno
    x.translate(W / 2 + spec.base * kx, Y((spec.v0 + spec.v1) / 2));
    x.rotate(-Math.PI / 2);
    x.scale(squeeze, 1);
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.fillText(spec.text, s / 2, 0);
    if (stroke) { x.lineWidth = size * 0.012; x.lineJoin = 'round'; x.strokeText(spec.text, s / 2, 0); }
    x.restore();
  };
  line(BRAND, 600, '"Cormorant", "Cormorant Garamond", Georgia, serif', true);
  line(SUB, 600, 'Inter, "Helvetica Neue", Arial, sans-serif', false);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = mode === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

/** Blagi šum hrapavosti za krom i gumu */
function noiseRoughness(base, spread, maxAniso) {
  const n = 128, c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d'), img = x.createImageData(n, n);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = Math.round(THREE.MathUtils.clamp(base + (rnd() - 0.5) * 2 * spread, 0, 1) * 255);
    img.data.set([v, v, v, 255], i * 4);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}

/**
 * Okruženje samo za bočicu: nebo scene (isti shader) + studijske plohe. Smjerovi su u svijetu:
 * azimut od +z (prema kameri) prema +x. Sunce scene je iza bočice, lijevo.
 */
function studioScene(skyMaterial) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), skyMaterial));
  const panel = (w, h, rgb, azDeg, elDeg, dist = 6) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...rgb), side: THREE.DoubleSide }));
    const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
    m.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    m.lookAt(0, 0, 0);
    s.add(m);
    return m;
  };
  // tamna ploha ispred: kontrast na kromu (tamna sredina kao na fotografiji). Mala je: veća je
  // gasila i difuzno svjetlo, pa je prednja strana tijela bila pretamna
  panel(3.4, 3.0, [0.035, 0.04, 0.045], 10, 4);
  // staklo odbija samo ≈ 4 % svjetla, pa softbox mora biti jak da se traka na tirkizu vidi
  panel(1.5, 6.5, [6.0, 5.8, 5.4], 48, 10); // visoki softbox desno sprijeda: svijetla okomita traka
  panel(3.6, 5, [1.1, 1.08, 1.02], -58, 8); // ispuna lijevo
  panel(5, 2.2, [0.7, 0.75, 0.74], 0, -28); // odsjaj kamena i mora odozdo sprijeda
  panel(0.9, 6.5, [4.0, 3.8, 3.5], -150, 10); // uska traka iza lijevo: svijetli rub na lijevoj strani
  panel(4, 4, [1.7, 1.65, 1.55], 0, 82); // odozgo: vrh kapaljke i rame
  return s;
}

/**
 * @returns {{ group: THREE.Group, envScene: THREE.Scene, setEnvironment(tex): void, dispose(): void }}
 * Okruženje (envScene) se pretvara u PMREM u sceni koja bočicu koristi, pa se preda setEnvironment().
 */
export function createOilBottle({ low = false, maxAniso = 8, skyMaterial }) {
  const seg = low ? 72 : 128;
  const group = new THREE.Group();

  // tijelo: staklo s uljem, mutno dno i tisak u jednoj teksturi
  const body = new THREE.Mesh(bodyGeometry(seg), new THREE.MeshPhysicalMaterial({
    map: bodyTexture({ W: low ? 1024 : 2048, mode: 'color', maxAniso }),
    roughness: 1, roughnessMap: bodyTexture({ W: 512, mode: 'rough', maxAniso }),
    metalness: 0, ior: 1.5, specularIntensity: 1,
  }));
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  // kromirani prsten: ravan valjak, zaobljen gornji rub koji se spušta u tamni procjep
  const collarTop = BODY + COLLAR_H;
  const collarPts = profile(({ to, arc }) => {
    to(NECK, BODY - 0.004); to(COLLAR_R - 0.002, BODY - 0.004);
    arc(COLLAR_R - 0.002, BODY - 0.002, 0.002, -Math.PI / 2, 0, 4);
    to(COLLAR_R, collarTop - COLLAR_ROUND);
    arc(COLLAR_R - COLLAR_ROUND, collarTop - COLLAR_ROUND, COLLAR_ROUND, 0, Math.PI / 2, 10);
    to(GAP_R, collarTop); to(GAP_R, collarTop - 0.006);
  });
  const chrome = new THREE.MeshPhysicalMaterial({
    color: '#e4e8ea', metalness: 1, roughness: 1, roughnessMap: noiseRoughness(0.17, 0.03, maxAniso),
  });
  const collar = new THREE.Mesh(new THREE.LatheGeometry(collarPts, seg), chrome);
  collar.castShadow = collar.receiveShadow = true;
  group.add(collar);

  // tamni procjep između prstena i kapaljke (slika odozgo)
  const gapMat = new THREE.MeshStandardMaterial({ color: '#1f252a', roughness: 0.7, metalness: 0 });
  const gap = new THREE.Mesh(new THREE.RingGeometry(BULB_R0 - 0.001, GAP_R + 0.0005, seg), gapMat);
  gap.rotation.x = -Math.PI / 2;
  gap.position.y = collarTop - 0.004;
  group.add(gap);

  // bijela mat gumena kapaljka: valjak koji se blago sužava i polu-elipsa na vrhu
  const bulbBase = collarTop - 0.006, bulbTop = collarTop + BULB_H;
  const bulbPts = profile(({ to }) => {
    to(0, bulbBase); to(BULB_R0, bulbBase); to(BULB_R1, bulbTop - BULB_DOME);
    for (let i = 1; i <= 14; i++) {
      const a = (i / 14) * (Math.PI / 2);
      to(BULB_R1 * Math.cos(a), bulbTop - BULB_DOME + BULB_DOME * Math.sin(a));
    }
  });
  const rubber = new THREE.MeshPhysicalMaterial({
    color: '#f3f4f4', roughness: 1, roughnessMap: noiseRoughness(0.6, 0.05, maxAniso), metalness: 0,
    sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff'),
  });
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, seg), rubber);
  bulb.castShadow = bulb.receiveShadow = true;
  group.add(bulb);

  const envScene = studioScene(skyMaterial);
  const lit = [body.material, chrome, rubber, gapMat];

  return {
    group,
    envScene,
    setEnvironment(tex) {
      lit.forEach((m) => { m.envMap = tex; m.needsUpdate = true; });
    },
    dispose() {
      envScene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material && o.material !== skyMaterial) o.material.dispose();
      });
    },
  };
}
