// Hero scena "Zaron u Jadran".
// Iznad vode: izlazak sunca (mekani disk, sjaj, tanki oblaci), more s krupnim valovima u geometriji
// i sitnim valovima iz normal mape (odraz neba i svjetlucava staza sunca), bočica koja pluta i
// njiše se s valovima (odraz, sjena i rub vode oko nje), krugovi na vodi pod mišem.
// Zaron: bočica se lagano podigne, uroni uz prsten pjene i mjehuriće, tone usporeno okrećući se
// i smiri se desno od poruke, s natpisom prema kameri (okret je gotov prije nego poruka stigne).
// Pri scrollu natrag isplivava najviše brzinom uzgona (MAX_RISE), ne iskače iz vode.
// Pod vodom: površina odozdo (sjajni "prozor" i zrcalna tamnija voda), snopovi svjetla, čestice
// s dubinskom neoštrinom, pješčano dno s kaustikama i busenima posidonije.
// Kamera ide glatkom krivuljom neprekinute brzine, najsporije kroz samu površinu; pri prolasku
// preko ekrana prijeđe valovita crta vode (na svim uređajima).
// Sva ublažavanja računaju se po vremenu, ne po sličici (isto na 60 i 144 Hz).
//
// Izgled: svjetlo iz okoline (PMREM od samog neba) + jedno nisko sunce s mekim sjenama,
// satenski materijali s neujednačenom hrapavošću, blag bloom samo na suncu i odsjaju,
// SMAA, lagano zrno i vinjeta.
// Učitavanje: shaderi se prevode u pozadini, prvi render tek kad su gotovi (bez zastoja glavne niti).
//
// state.dive (0–1) postavlja ScrollTrigger, state.pointer (-1..1) miš.

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { createMistHero, MIST_HERO } from "./products3d.js";
import { noiseTexture, waterNormalTexture, compileScene, compilePasses, breathe, CAUSTIC } from "./look.js";
import { watchVisibility } from "../lib/lazy.js";

/* ---------- Krupni valovi: isti parametri u JS-u i GLSL-u (mirno more) ---------- */
// [smjer x, smjer z, frekvencija, amplituda, brzina]
const WAVES = [
  [1.0, 0.3, 0.32, 0.085, 0.55],
  [-0.6, 1.0, 0.55, 0.05, 0.75],
  [0.2, -1.0, 0.95, 0.024, 1.1],
  [-1.0, -0.4, 1.7, 0.01, 1.5],
].map(([x, z, f, a, s]) => {
  const l = Math.hypot(x, z);
  return [x / l, z / l, f, a, s];
});

export function waveHeight(x, z, t) {
  let h = 0;
  for (const [dx, dz, f, a, s] of WAVES) h += a * Math.sin((dx * x + dz * z) * f + t * s);
  return h;
}
// Nagib površine (dh/dx, dh/dz): bočica se po njemu naginje dok pluta
function waveSlope(x, z, t, out) {
  let sx = 0, sz = 0;
  for (const [dx, dz, f, a, s] of WAVES) {
    const c = a * f * Math.cos((dx * x + dz * z) * f + t * s);
    sx += c * dx;
    sz += c * dz;
  }
  return out.set(sx, sz);
}

const GLSL_WAVES = WAVES.map(([dx, dz, f, a, s]) =>
  `h += ${a.toFixed(4)} * sin(dot(vec2(${dx.toFixed(4)}, ${dz.toFixed(4)}), p) * ${f.toFixed(4)} + t * ${s.toFixed(4)});`
).join("\n    ");

const FOG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec3 uCamPos;
  float fogAmount(vec3 wp) { return smoothstep(uFogNear, uFogFar, length(wp - uCamPos)); }
  vec3 applyFog(vec3 col, vec3 wp) { return mix(col, uFogColor, fogAmount(wp)); }
`;
// Magla mora: za sve što je pod površinom (dno, trava, snopovi, površina odozdo). Ne ovisi o tome
// je li kamera već zaronila: dok prolazi kroz površinu, dio kadra ispod crte vode odmah izgleda kao
// more. (Prije se magla cijele scene pretapala iz zraka u vodu, pa se usred prolaza pod bočicom
// nakratko vidjela blijeda "plićina" s dnom.)
const FOG_W = /* glsl */ `
  uniform vec3 uWFogColor;
  uniform float uWFogNear;
  uniform float uWFogFar;
  uniform vec3 uCamPos;
  float fogAmount(vec3 wp) { return smoothstep(uWFogNear, uWFogFar, length(wp - uCamPos)); }
  vec3 applyFog(vec3 col, vec3 wp) { return mix(col, uWFogColor, fogAmount(wp)); }
`;
// Nebo kao funkcija smjera: koriste je i nebo i odraz na vodi, da se uvijek slažu
const SKY = /* glsl */ `
  uniform vec3 uTop, uHorizon, uSunDir, uSunColor;
  vec3 skyBase(vec3 d) {
    float y = max(d.y, 0.0);
    float s = max(dot(d, uSunDir), 0.0);
    vec3 col = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.62, y), 0.7));
    // topli pojas uz horizont, najjači u smjeru sunca
    float toward = max(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)), 0.0);
    col = mix(col, vec3(1.0, 0.8, 0.55), exp(-y * 9.0) * (0.14 + 0.5 * pow(toward, 6.0)));
    // sjaj oko sunca: širok i slab, pa uži i jači uz sam disk (disk se stapa s nebom, nema tvrdog ruba)
    col += uSunColor * (pow(s, 10.0) * 0.12 + pow(s, 90.0) * 0.26 + pow(s, 520.0) * 0.42);
    return col;
  }
  // Disk sunca (rgb = boja, a = pokrivenost): svijetla jezgra, zlatni rub, crvenije uz horizont.
  // Polumjer ≈ 3,9° (manji od bočice), rub mekan ≈ 0,9°.
  vec4 sunDisc(vec3 d) {
    float s = dot(d, uSunDir);
    float edge = smoothstep(0.99690, 0.99815, s);
    float rr = clamp((1.0 - s) / 0.0027, 0.0, 1.0);
    vec3 c = mix(vec3(2.2, 1.7, 0.92), vec3(1.85, 1.05, 0.36), pow(rr, 1.4));
    c = mix(c, vec3(1.7, 0.78, 0.26), smoothstep(0.075, 0.0, d.y));
    return vec4(c, edge);
  }
`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
// Mjehurić ili mutna čestica (blur: 0 oštro, 1 izvan fokusa; kind: 0 mjehurić, 1 čestica)
const POINT_FRAG = /* glsl */ `
  varying float vAlpha, vBlur, vKind;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0 || vAlpha < 0.003) discard;
    float soft = smoothstep(1.0, 0.15, r);
    float ring = smoothstep(1.0, 0.84, r) * (0.22 + 0.78 * smoothstep(0.4, 0.95, r));
    float hl = smoothstep(0.36, 0.0, length(c - vec2(-0.15, -0.16)) * 2.0);
    float bubble = ring * 0.6 + hl * 0.85;
    float a = mix(mix(bubble, soft * 0.42, vBlur), soft * 0.5, vKind);
    vec3 col = mix(vec3(1.0), vec3(0.82, 0.96, 0.94), vKind);
    gl_FragColor = vec4(col, a * vAlpha);
    ${OUT}
  }
`;

/* ---------- Boje (jutro na Jadranu) ---------- */
const COL = {
  skyTop: "#A9C1CC",
  horizon: "#E9DCC7",
  deep: "#2F5F6B",
  shallow: "#7FAAAB",
  sun: "#FFC66E", // sjaj oko sunca i odsjaj na vodi
  underNear: "#4F8F9C",
  underBottom: "#0E1E2B",
  sand: "#D8C7AE",
  weedDark: "#0F3238",
  weedLight: "#5E9A6E",
  ray: "#E4F6F1",
  bottle: "#ECEDED", // Restorative Mist: mat bijela
  cap: "#B9C0C6", // kromirana glava (samo za odraz na vodi)
};

// Izlazak sunca: središte diska točno na horizontu (y = 0), donja polovica je "u moru".
// Položaj je zadan u kadru (x od -1 do 1), a smjer se iz njega računa u resize(), pa sunce na
// svakom omjeru ekrana stoji na istom mjestu u odnosu na tekst i bočicu:
// široki kadar: u praznini između kraja naslova i bočice · uski (mobilni): lijevo, bočica je desno.
const SUN_FRAME_X = 0.27;
const SUN_FRAME_X_PORTRAIT = -0.34;
const SUN_DIR = new THREE.Vector3(0.15, 0, -1).normalize(); // početna vrijednost do prvog resize()
// Ključno svjetlo: na ekranu je sunce lijevo iza bočice, pa svjetlo grebe njezin lijevi rub i vrh
const KEY_ABOVE = new THREE.Vector3(-0.62, 0.34, -0.7).normalize();
// Pod vodom svjetlo dolazi odozgo, kroz površinu
const KEY_UNDER = new THREE.Vector3(-0.22, 0.92, -0.2).normalize();

const SEABED = -9.3;
// Mjere bočice (Restorative Mist, js/three/products3d.js), prije mjerila
const B_HALF = MIST_HERO.halfH, B_R = MIST_HERO.radius;
// visina središta bočice iznad vode dok pluta, × mjerilo. Uronjeno ≈ 9 % visine: okomiti natpis
// L'ADRIA počinje na 10 % visine bočice, pa je uz dublje plutanje "L'" bio pod vodom.
const FLOAT_C = 0.82 * B_HALF;
const SUNK_C = -(B_HALF + 0.13); // središte odmah nakon urona, × mjerilo (vrh je tik ispod površine: kamera je zatekne kad zaroni)
const MAX_RISE = 2.3; // najveća brzina kojom bočica isplivava pri scrollu natrag (jedinica u sekundi)
const UP = new THREE.Vector3(0, 1, 0);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Stabilni "slučajni" brojevi: isti raspored trave i čestica pri svakom učitavanju
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------- Ključne pozicije kamere kroz zaron ---------- */
// 0: kadar s naslovom · 0.2: prilaz · 0.34: nisko nad vodom (bočica tone) · 0.42: leća na površini
// · 0.5: tik ispod površine · 0.68: tonuće · 1: dubina.
// Prolaz kroz površinu (0.34–0.5) je namjerno najsporiji dio: to je glavni trenutak zarona.
// Pogled se cijelim putem samo spušta (bez "kimanja" gore-dolje).
const KEYS = [
  { d: 0, pos: [0, 1.5, 9], look: [0, 1.6, 0] },
  { d: 0.2, pos: [0.38, 1.0, 8.1], look: [0.85, 0.7, 0] },
  { d: 0.34, pos: [0.55, 0.48, 7.55], look: [1.05, 0.05, 0] },
  { d: 0.42, pos: [0.6, 0.02, 7.3], look: [1.2, -1.1, 0] },
  { d: 0.5, pos: [0.64, -0.6, 7.1], look: [1.3, -1.85, 0] },
  { d: 0.68, pos: [0.5, -2.8, 6.65], look: [1.0, -4.33, -2] },
  { d: 1, pos: [0.2, -6.4, 6.2], look: [0.6, -8.45, -5] },
];
// Pogled je pri prolasku kroz površinu nagnut oko 9° prema dolje (prije 6°) i do dna dođe do 10°:
// tek uronjena bočica, koja mora biti cijela pod površinom, tako stane u kadar. Uz blaži nagib bila
// je odrezana dnom kadra do 75 px kad se scroll zaustavi usred zarona.
// Kubična Hermiteova krivulja kroz ključne točke, s tangentama računatima po stvarnom razmaku
// u d: brzina kamere je neprekinuta i na ključnim točkama (prije je ondje skakala i do 2×).
const KEY_POS = KEYS.map((k) => new THREE.Vector3(...k.pos));
const KEY_LOOK = KEYS.map((k) => new THREE.Vector3(...k.look));
const tangents = (P) => P.map((_, i) => {
  const a = Math.max(i - 1, 0), b = Math.min(i + 1, P.length - 1);
  const t = new THREE.Vector3().subVectors(P[b], P[a]).divideScalar(KEYS[b].d - KEYS[a].d);
  return i === 0 || i === P.length - 1 ? t.multiplyScalar(0.5) : t; // meko kretanje i zaustavljanje
});
const TAN_POS = tangents(KEY_POS), TAN_LOOK = tangents(KEY_LOOK);
function hermite(P, T, i, t, h, out) {
  const t2 = t * t, t3 = t2 * t;
  return out.copy(P[i]).multiplyScalar(2 * t3 - 3 * t2 + 1)
    .addScaledVector(T[i], (t3 - 2 * t2 + t) * h)
    .addScaledVector(P[i + 1], -2 * t3 + 3 * t2)
    .addScaledVector(T[i + 1], (t3 - t2) * h);
}
function cameraAt(d, outPos, outLook) {
  d = clamp(d, 0, 1);
  let i = 0;
  while (i < KEYS.length - 2 && d > KEYS[i + 1].d) i++;
  const h = KEYS[i + 1].d - KEYS[i].d, t = (d - KEYS[i].d) / h;
  hermite(KEY_POS, TAN_POS, i, t, h, outPos);
  hermite(KEY_LOOK, TAN_LOOK, i, t, h, outLook);
}
// Ublažavanje neovisno o broju sličica u sekundi (60 / 120 / 144 Hz izgledaju isto)
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/* ---------- Zrno + vinjeta (nakon OutputPass-a, u sRGB-u) ---------- */
const GrainVignette = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.026 },
    uVignette: { value: 0.18 },
    // Crta vode na "leći" kamere pri prolasku kroz površinu (0–1 u visini ekrana) i jačina efekta
    uLineY: { value: -1 },
    uLineOn: { value: 0 },
    uUnder: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uGrain, uVignette, uLineY, uLineOn, uUnder;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      // Prolaz kroz površinu: valovita crta vode preko ekrana. Dio ispod crte gleda kroz vodu
      // (tirkizno, lom), dio iznad kroz zrak (svjetlije), neovisno o tome s koje strane je kamera.
      float below = 0.0, line = 0.0;
      if (uLineOn > 0.001) {
        line = uLineY + 0.012 * sin(vUv.x * 13.0 + uTime * 2.1) + 0.005 * sin(vUv.x * 31.0 - uTime * 3.3);
        below = smoothstep(line + 0.004, line - 0.004, vUv.y);
        uv.x += below * uLineOn * 0.0025 * sin(vUv.y * 42.0 + uTime * 3.0);
      }
      vec4 c = texture2D(tDiffuse, uv);
      if (uLineOn > 0.001) {
        // boja mora tik pod površinom, tamnija prema dnu kadra: ista koju kamera zatekne kad zaroni,
        // pa se pri prelasku slika ne "prebaci"
        vec3 sea = mix(vec3(0.27, 0.53, 0.58), vec3(0.16, 0.38, 0.45), 1.0 - smoothstep(0.0, max(line, 0.001), vUv.y));
        vec3 underTint = mix(c.rgb * vec3(0.55, 0.8, 0.84) + vec3(0.02, 0.09, 0.11), sea, 0.5);
        c.rgb = mix(c.rgb, underTint, below * (1.0 - uUnder) * 0.9 * uLineOn);
        // iznad crte je zrak: topla jutarnja izmaglica (boje neba uz horizont, hladnija prema vrhu)
        vec3 air = mix(vec3(0.93, 0.87, 0.78), vec3(0.78, 0.84, 0.87), smoothstep(line, 1.0, vUv.y));
        c.rgb = mix(c.rgb, air, (1.0 - below) * uUnder * 0.93 * uLineOn);
        // meniskus: tanka svijetla crta i tamniji rub odmah ispod
        float dy = vUv.y - line;
        c.rgb += uLineOn * (0.28 * exp(-dy * dy / 0.000008) - 0.1 * exp(-(dy + 0.008) * (dy + 0.008) / 0.00004));
      }
      float n = hash(vUv * 1024.0 + fract(uTime * 7.13)) - 0.5;
      c.rgb += n * uGrain;
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(q * vec2(1.15, 1.0)) * 1.4);
      gl_FragColor = c;
    }`,
};

export async function createSeaScene(canvas, { env, state }) {
  const low = env.quality === "low";
  const reduced = env.reducedMotion;
  const rnd = rng(20261113);

  // antialias: false jer se scena crta kroz EffectComposer (zaglađivanje rubova: vidi "Post-processing")
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(env.pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // čuva boje brenda
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 140);

  const noiseTex = noiseTexture(256);
  const waterTex = waterNormalTexture(low ? 256 : 512);
  waterTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const U = {
    uTime: { value: 0 },
    uNoise: { value: noiseTex },
    uWaterN: { value: waterTex },
    uTop: { value: new THREE.Color(COL.skyTop) },
    uHorizon: { value: new THREE.Color(COL.horizon) },
    uFogColor: { value: new THREE.Color(COL.horizon) },
    uFogNear: { value: 26 },
    uFogFar: { value: 110 },
    uCamPos: { value: new THREE.Vector3() },
    uWFogColor: { value: new THREE.Color(COL.underNear) },
    uWFogNear: { value: 1.5 },
    uWFogFar: { value: 22 },
    uUnder: { value: 0 },
    uMouse: { value: new THREE.Vector3(0, 0, 100) },
    uMouseStrength: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uKeyDir: { value: KEY_ABOVE.clone() },
    // Visina vidljive crte mora na nebu (y smjera): rub plohe vode je malo ispod pravog horizonta
    uSeaLine: { value: 0 },
    uSunColor: { value: new THREE.Color(COL.sun) },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uViewH: { value: 900 },
    uFocus: { value: 6 }, // udaljenost bočice: čestice bliže i dalje od nje su mutnije
    // Bočica za odraz, sjenu i rub vode: središte, (polumjer, pola visine)
    uBottle: { value: new THREE.Vector3(0, 2, 0) },
    uBottleSize: { value: new THREE.Vector2(0.5, 1) },
    uBottleVis: { value: 1 }, // koliko bočice viri iz vode (odraz i sjena)
    uWaterline: { value: 1 }, // siječe li bočica površinu (rub vode oko nje)
    uBottleCol: { value: new THREE.Color(COL.bottle) },
    uBottleCap: { value: new THREE.Color(COL.cap) },
    // Uron: mjesto, jačina krugova, polumjer i jačina prstena pjene
    uSplashPos: { value: new THREE.Vector2(0, 0) },
    uSplash: { value: 0 },
    uFoamR: { value: 0 },
    uFoamA: { value: 0 },
  };

  /* ---------- Nebo (kugla oko kamere) ---------- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(70, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...U, uCloud: { value: 0.5 } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uWFogColor, uCamPos;
        uniform sampler2D uNoise;
        uniform float uUnder, uSeaLine, uTime, uCloud;
        varying vec3 vDir;
        ${SKY}
        void main() {
          // normalizirati po pikselu: interpolirani smjer je kraći od 1 u sredini trokuta
          vec3 d = normalize(vDir);
          vec3 above = skyBase(d);
          // Ispod horizonta (vidi se samo u PMREM okolini): tamnije more
          above = mix(above, vec3(0.3, 0.42, 0.45), smoothstep(0.0, -0.22, d.y));
          // Sunce: disk je odrezan na crti mora (pola sunca "u moru")
          vec4 sd = sunDisc(d);
          above = mix(above, sd.rgb, sd.a * smoothstep(uSeaLine - 0.0015, uSeaLine + 0.0025, d.y));
          // Tanki slojeviti oblaci nisko nad horizontom; uz sunce ih ono obasjava odozdo
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.1);
            float n = texture2D(uNoise, p * vec2(0.022, 0.085) + vec2(uTime * 0.0012, 0.0)).r * 0.7
                    + texture2D(uNoise, p * vec2(0.07, 0.26) + vec2(-uTime * 0.0008, 0.37)).r * 0.3;
            float cov = smoothstep(0.5, 0.76, n) * smoothstep(0.0, 0.045, d.y) * (1.0 - smoothstep(0.2, 0.46, d.y));
            float s = max(dot(d, uSunDir), 0.0);
            vec3 cc = mix(vec3(0.76, 0.74, 0.76), vec3(1.22, 0.96, 0.7), pow(s, 5.0));
            above = mix(above, cc, cov * uCloud);
          }
          // Pod vodom: boja mora, svjetlija prema površini, tamnija prema dnu
          vec3 below = mix(uWFogColor, uWFogColor * 0.5, smoothstep(0.0, -0.75, d.y));
          below = mix(below, uWFogColor * 1.45 + vec3(0.02, 0.06, 0.06), smoothstep(0.1, 0.95, d.y) * 0.5);
          // dok kamera prolazi kroz površinu, dio neba ispod razine mora već je "u moru"
          float sub = smoothstep(0.0, 0.2, uUnder) * step(d.y * 70.0 + uCamPos.y, 0.0);
          gl_FragColor = vec4(mix(above, below, max(uUnder, sub)), 1.0);
          ${OUT}
        }`,
    })
  );
  sky.renderOrder = -10;
  scene.add(sky);

  // Okolinsko svjetlo iz samog neba: bočica dobije istu jutarnju boju kao scena.
  // Tekstura se radi na kraju (vidi "Priprema"), kad su shaderi prevedeni i sunce na svom mjestu.
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  let envTex = null;
  scene.environmentIntensity = 0.85;
  await breathe();

  /* ---------- Površina mora ---------- */
  const seg = low ? 110 : 220;
  const waterGeo = new THREE.PlaneGeometry(90, 90, seg, seg).rotateX(-Math.PI / 2);
  waterGeo.translate(0, 0, -25);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        uDeep: { value: new THREE.Color(COL.deep) },
        uShallow: { value: new THREE.Color(COL.shallow) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uMouseStrength, uBottleVis, uSplash;
        uniform vec3 uMouse, uBottle;
        uniform vec2 uSplashPos;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vH;
        float heightAt(vec2 p) {
          float t = uTime;
          float h = 0.0;
          ${GLSL_WAVES}
          float d = distance(p, uMouse.xz);
          h += uMouseStrength * 0.08 * sin(d * 3.2 - uTime * 4.0) * exp(-d * 0.6);
          // blagi krugovi oko bočice koja se njiše na vodi
          float b = distance(p, uBottle.xz);
          h += uBottleVis * 0.011 * sin(b * 8.5 - uTime * 2.1) * exp(-b * 0.95);
          // uron bočice: jači krugovi koji se šire od mjesta ulaska
          float s = distance(p, uSplashPos);
          h += uSplash * 0.085 * sin(s * 7.5 - uTime * 6.0) * exp(-s * 0.8);
          return h;
        }
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float e = 0.08;
          float h = heightAt(wp.xz);
          float hx = heightAt(wp.xz + vec2(e, 0.0));
          float hz = heightAt(wp.xz + vec2(0.0, e));
          vNormal = normalize(vec3(h - hx, e, h - hz));
          wp.y += h;
          vH = h;
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uDeep, uShallow, uKeyDir;
        uniform vec3 uBottle, uBottleCol, uBottleCap;
        uniform vec2 uBottleSize, uSplashPos;
        uniform sampler2D uWaterN, uNoise;
        uniform float uTime, uBottleVis, uUnder, uWaterline, uFoamR, uFoamA, uMouseStrength;
        uniform vec3 uMouse;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vH;
        uniform vec3 uWFogColor;
        uniform float uWFogNear, uWFogFar;
        ${FOG}
        ${SKY}

        // Sitni valovi: ista normal mapa u pet mjerila koja klize u različitim smjerovima.
        // Uzorak je razvučen po x (grebeni leže poprijeko na pogled, kao pravi valovi), a krupni sloj
        // je oslabljen: prije su tri okrugla, krupna sloja u prvom planu davala mrlje nalik oblacima.
        // Dva najsitnija sloja daju mreškanje i iskrice blizu kamere; u daljini se gase (a mipmape
        // ostale same izglade, pa nema treperenja na horizontu).
        vec2 ripples(vec2 p, float t, float dist) {
          vec2 a = texture2D(uWaterN, p * vec2(0.03, 0.07) + t * vec2(0.005, 0.0031)).xy - 0.5;
          vec2 b = texture2D(uWaterN, p * vec2(0.085, 0.2) + t * vec2(-0.0093, 0.0061)).xy - 0.5;
          vec2 c = texture2D(uWaterN, p * vec2(0.27, 0.52) + t * vec2(0.014, -0.017)).xy - 0.5;
          float near = 1.0 - smoothstep(5.0, 22.0, dist);
          vec2 d = texture2D(uWaterN, p * vec2(0.8, 1.35) + t * vec2(-0.021, 0.026)).xy - 0.5;
          vec2 e = texture2D(uWaterN, p * vec2(2.3, 3.1) + t * vec2(0.034, 0.029)).xy - 0.5;
          return a * 0.55 + b * 0.7 + c * 0.55 + (d * 0.42 + e * 0.22) * near;
        }

        void main() {
          vec3 V = normalize(uCamPos - vWorld);
          vec3 N = normalize(vNormal);
          float dist = length(uCamPos - vWorld);
          vec2 rp = ripples(vWorld.xz, uTime, dist);
          vec3 col;
          if (gl_FrontFacing) {
            N = normalize(N + vec3(rp.x, 0.0, rp.y) * 0.34);
            // Mreškanje pod mišem: krugovi u nagibu površine (lome odraz neba), računati po pikselu.
            // Samo pomak vrhova mreže (1–2 cm) nije se vidio.
            if (uMouseStrength > 0.004) {
              vec2 mo = vWorld.xz - uMouse.xz;
              float md = length(mo);
              float mr = sin(md * 8.5 - uTime * 5.0) * exp(-md * 1.05) * uMouseStrength;
              N = normalize(N + vec3(mo.x, 0.0, mo.y) / max(md, 0.06) * mr * 0.27);
            }
            float ndv = clamp(dot(N, V), 0.0, 1.0);
            float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

            // Odraz neba i sunca. Disk se u sitnim valovima razbije u svjetlucavu stazu.
            vec3 R = reflect(-V, N);
            R.y = abs(R.y) + 0.012;
            R = normalize(R);
            vec3 refl = skyBase(R);
            float sr = max(dot(R, uSunDir), 0.0);
            refl += vec3(2.0, 1.4, 0.66) * smoothstep(0.9935, 0.9985, sr) + uSunColor * pow(sr, 40.0) * 0.22;

            // Boja vode: tamnija u dolovima, svjetlija na vrhovima i kad se gleda ravno u nju
            vec3 body = mix(uDeep, uShallow, smoothstep(-0.1, 0.14, vH) * 0.55 + 0.25 * ndv);
            // svjetlo sunca kroz vrhove valova (gledano prema suncu)
            float back = pow(max(dot(-V, normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 3.0);
            body += vec3(0.05, 0.19, 0.16) * back * smoothstep(-0.02, 0.12, vH);
            col = mix(body, refl, clamp(0.05 + fres, 0.0, 1.0));

            vec2 o = vWorld.xz - uBottle.xz;
            float r = uBottleSize.x;
            float bd = length(o);

            // Odraz bočice: presjek odbijene zrake s okomitim valjkom
            vec2 dR = R.xz;
            float a = dot(dR, dR);
            if (a > 1e-5 && uBottleVis > 0.001) {
              float b = dot(o, dR);
              float c = dot(o, o) - r * r;
              float disc = b * b - a * c;
              if (disc > 0.0) {
                float tHit = (-b - sqrt(disc)) / a;
                if (tHit > 0.0) {
                  float y = vWorld.y + R.y * tHit;
                  float rel = (y - (uBottle.y - uBottleSize.y)) / (2.0 * uBottleSize.y);
                  float inside = smoothstep(0.0, 0.03, rel) * (1.0 - smoothstep(0.94, 1.0, rel));
                  // meki rubovi i slabljenje s udaljenošću (odraz u vodi nije zrcalo)
                  float cover = smoothstep(0.0, 0.4 * r * r, disc / a) * inside * exp(-tHit * 0.16);
                  float mid = sqrt(clamp(disc / a, 0.0, r * r)) / r; // svjetlije u sredini valjka
                  vec3 bc = mix(uBottleCol, uBottleCap, step(${MIST_HERO.capFrom.toFixed(3)}, rel)) * (0.4 + 0.3 * mid);
                  col = mix(col, bc, cover * (0.25 + 0.6 * fres) * uBottleVis);
                }
              }
            }

            // Duga meka sjena niz vodu, od svjetla prema gledatelju
            vec2 sdir = normalize(-uKeyDir.xz);
            float along = dot(o, sdir);
            float perp = abs(o.x * sdir.y - o.y * sdir.x);
            float shade = smoothstep(r * (1.2 + max(along, 0.0) * 0.14), r * 0.3, perp)
                        * smoothstep(-r * 0.6, r * 0.7, along) * exp(-max(along, 0.0) * 0.36);
            col *= 1.0 - 0.2 * shade * uBottleVis;

            // Rub vode oko bočice: zatamnjenje uz dodir i tanka svijetla crta meniskusa
            float ringD = bd - r;
            col *= 1.0 - 0.3 * uWaterline * exp(-max(ringD, 0.0) * 4.2);
            col += 0.1 * uWaterline * exp(-ringD * ringD / 0.0014);

            // Prsten pjene koji se širi od mjesta urona
            if (uFoamA > 0.001) {
              float sdist = distance(vWorld.xz, uSplashPos);
              float fn = texture2D(uNoise, vWorld.xz * 0.85 + uTime * 0.03).r;
              float fq = (sdist - uFoamR) / (0.1 + uFoamR * 0.07);
              float foam = uFoamA * exp(-fq * fq) * smoothstep(0.25, 0.7, fn + 0.2);
              col = mix(col, vec3(0.94, 0.97, 0.96), clamp(foam, 0.0, 1.0) * 0.78);
            }

            // Izmaglica prema horizontu ima boju neba u tom smjeru (toplija prema suncu)
            vec3 haze = skyBase(normalize(vec3(vWorld.x - uCamPos.x, 0.01 * dist, vWorld.z - uCamPos.z)));
            col = mix(col, mix(haze, uFogColor, uUnder), fogAmount(vWorld));
          } else {
            // Pogled odozdo. Unutar "prozora" (do ~48° od okomice) vidi se nebo kroz vodu,
            // izvan njega površina je zrcalo dubine. Sitni valovi rub prozora razbiju u treperenje.
            vec3 Nd = normalize(-N + vec3(rp.x, 0.0, rp.y) * 0.5);
            float cosi = clamp(dot(V, Nd), 0.0, 1.0);
            float k = 1.0 - 1.777 * (1.0 - cosi * cosi);
            float win = smoothstep(-0.05, 0.14, k);
            vec3 T = refract(-V, Nd, 1.333);
            T = normalize(vec3(T.x, abs(T.y) + 0.06, T.z));
            vec3 window = skyBase(T) * vec3(0.8, 0.97, 0.98);
            window += uSunColor * pow(max(dot(T, uSunDir), 0.0), 24.0) * 0.7;
            vec3 mirror = uWFogColor * mix(0.7, 1.3, smoothstep(-0.35, 0.35, rp.x + rp.y));
            col = mix(mirror, window, win);
            col = mix(col, uWFogColor, smoothstep(uWFogNear, uWFogFar, dist));
          }
          gl_FragColor = vec4(col, 1.0);
          ${OUT}
        }`,
    })
  );
  scene.add(water);
  await breathe();

  /* ---------- Pješčano dno s kaustikama ---------- */
  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140, 1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { ...U, uSand: { value: new THREE.Color(COL.sand) } },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSand;
        uniform sampler2D uNoise;
        uniform float uTime;
        varying vec3 vWorld;
        ${FOG_W}
        ${CAUSTIC}
        void main() {
          vec2 p = vWorld.xz;
          float dist = length(uCamPos - vWorld);
          float n = texture2D(uNoise, p * 0.021).r;
          float n2 = texture2D(uNoise, p * 0.13 + 0.37).r;
          float n3 = texture2D(uNoise, p * 0.71).r;
          // Valovit pijesak: grebeni poprijeko na struju, izobličeni šumom; u daljini se stope
          float ph = p.x * 2.1 + p.y * 0.5 + (n - 0.5) * 14.0 + (n2 - 0.5) * 3.0;
          float lit = 0.5 + 0.5 * cos(ph + 0.9);
          float close = 1.0 - smoothstep(6.0, 20.0, dist);
          vec3 col = uSand * (0.5 + 0.3 * n + 0.12 * (n3 - 0.5));
          col *= 1.0 + (lit - 0.5) * 0.36 * close;
          // tamnije mrlje (ostaci trave, sitno kamenje)
          col *= 1.0 - 0.28 * smoothstep(0.6, 0.8, n2);
          // kaustike: dva sloja, mekše i nepravilnije od jednog
          float c = caustic(p * 0.15, uTime * 0.38) * 0.75 + caustic(p * 0.09 + 0.31, uTime * 0.27) * 0.45;
          col *= 0.6 + c * 0.9 * (1.0 - smoothstep(9.0, 24.0, dist));
          col *= vec3(0.6, 0.9, 0.96); // na dubini se crvena prva gubi
          gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          ${OUT}
        }`,
    })
  );
  seabed.position.y = SEABED;
  scene.add(seabed);

  /* ---------- Posidonija: buseni tankih listova koji se povijaju u struji ---------- */
  const clumps = low ? 16 : 44;
  const perClump = low ? 9 : 13;
  const bladeGeo = new THREE.PlaneGeometry(1, 1, 1, low ? 5 : 8).translate(0, 0.5, 0);
  const bladePhase = new Float32Array(clumps * perClump);
  const bladeTint = new Float32Array(clumps * perClump);
  bladeGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(bladePhase, 1));
  bladeGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(bladeTint, 1));
  const weeds = new THREE.InstancedMesh(
    bladeGeo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...U, uDark: { value: new THREE.Color(COL.weedDark) }, uLight: { value: new THREE.Color(COL.weedLight) } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute float aPhase, aTint;
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vTint;
        void main() {
          vUv = uv;
          vTint = aTint;
          vec3 p = position;
          p.x *= mix(1.0, 0.3, uv.y * uv.y); // list se sužava prema vrhu
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
          float hgt = length(instanceMatrix[1].xyz);
          float bend = uv.y * uv.y * hgt;
          // struja nosi sve listove na istu stranu, svaki se uz to njiše u svom ritmu
          wp.x += (0.16 + sin(uTime * 0.7 + aPhase + wp.z * 0.35) * 0.2) * bend;
          wp.z += cos(uTime * 0.55 + aPhase * 1.3) * 0.09 * bend;
          wp.y -= uv.y * uv.y * bend * 0.07;
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uDark, uLight;
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vTint;
        ${FOG_W}
        void main() {
          float x = abs(vUv.x - 0.5) * 2.0;
          vec3 light = mix(uLight, vec3(0.5, 0.52, 0.3), vTint * 0.55); // poneki list je žućkast
          vec3 col = mix(uDark, light, pow(vUv.y, 1.3) * 0.9);
          col *= 0.78 + 0.22 * (1.0 - x);           // rubovi tamniji
          col *= 1.0 - 0.18 * smoothstep(0.12, 0.0, x); // središnja žila
          col *= vec3(0.62, 0.92, 0.96);
          gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          ${OUT}
        }`,
    }),
    clumps * perClump
  );
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let i = 0;
    for (let c = 0; c < clumps; c++) {
      // nekoliko busena sasvim blizu, uz lijevi i desni rub kadra, ostali raštrkani u dubinu
      const front = c < 4;
      const cx = front ? (c % 2 ? 1 : -1) * (4.6 + rnd() * 2.2) : (rnd() - 0.5) * 34;
      const cz = front ? 0.5 + rnd() * 2.2 : -24 + rnd() * 23;
      const size = 0.7 + rnd() * 0.8;
      for (let b = 0; b < perClump; b++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.55 * size;
        const h = (1.1 + rnd() * 1.7) * size;
        p.set(cx + Math.cos(a) * r, SEABED - 0.02, cz + Math.sin(a) * r);
        e.set((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3);
        s.set(0.1 + rnd() * 0.07, h, 1);
        weeds.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s));
        bladePhase[i] = rnd() * 6.28;
        bladeTint[i] = rnd();
        i++;
      }
    }
  }
  weeds.frustumCulled = false;
  scene.add(weeds);
  await breathe();

  /* ---------- Snopovi svjetla ispod površine ---------- */
  // Velike plohe okrenute prema kameri; snopove unutar njih crta šum koji polako klizi,
  // pa se svjetlo prelijeva umjesto da stoji kao pruge.
  const rays = new THREE.Group();
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { ...U, uColor: { value: new THREE.Color(COL.ray) }, uPhase: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform sampler2D uNoise;
      uniform float uTime, uUnder, uPhase;
      varying vec2 vUv;
      varying vec3 vWorld;
      ${FOG_W}
      void main() {
        // uži snopovi (prije su se čitali kao široke pravokutne ploče)
        float n = texture2D(uNoise, vec2(vUv.x * 0.95 + uPhase, uTime * 0.014 + uPhase * 3.1)).r * 0.6
                + texture2D(uNoise, vec2(vUv.x * 3.1 - uPhase, uTime * 0.023)).r * 0.4;
        float beam = smoothstep(0.5, 0.84, n);
        float sides = smoothstep(0.0, 0.3, vUv.x) * (1.0 - smoothstep(0.7, 1.0, vUv.x));
        // najjače pod površinom, gasi se prema dnu
        float fall = smoothstep(0.0, 0.55, vUv.y);
        // ugase se prije same površine: ploha je inače "presiječe" u tvrdu vodoravnu crtu preko kadra
        float surf = 1.0 - smoothstep(-0.95, -0.08, vWorld.y);
        float a = beam * sides * fall * surf * 0.26 * uUnder * (1.0 - fogAmount(vWorld) * 0.85);
        gl_FragColor = vec4(uColor, a);
        ${OUT}
      }`,
  });
  const rayCount = low ? 3 : 6;
  for (let i = 0; i < rayCount; i++) {
    const mat = rayMat.clone();
    mat.uniforms = { ...U, uColor: rayMat.uniforms.uColor, uPhase: { value: rnd() * 6.28 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7 + rnd() * 4, 13), mat);
    m.position.set(-9 + (i / (rayCount - 1)) * 18 + (rnd() - 0.5) * 2, -5.6, -1 - rnd() * 9);
    m.rotation.z = -0.3 + (rnd() - 0.5) * 0.12; // nagnuti prema niskom suncu
    rays.add(m);
  }
  rayMat.dispose();
  scene.add(rays);

  /* ---------- Mjehurići i sitne čestice (dubinska neoštrina) ---------- */
  const bubbleCount = low ? 80 : 210;
  const dustCount = low ? 140 : 460;
  const pCount = bubbleCount + dustCount;
  const SPAN = -SEABED;
  const bGeo = new THREE.BufferGeometry();
  const bPos = new Float32Array(pCount * 3);
  const bSpeed = new Float32Array(pCount);
  const bPhase = new Float32Array(pCount);
  const bSize = new Float32Array(pCount);
  const bKind = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    const dust = i >= bubbleCount;
    bPos.set([(rnd() - 0.5) * 20, -rnd() * SPAN, -10 + rnd() * 15.5], i * 3);
    bSpeed[i] = dust ? (rnd() - 0.6) * 0.07 : 0.28 + rnd() * 0.9;
    bPhase[i] = rnd() * 6.28;
    // većina mjehurića je sitna, poneki velik
    bSize[i] = dust ? 0.35 + rnd() * 0.75 : 0.5 + Math.pow(rnd(), 2.4) * 3.2;
    bKind[i] = dust ? 1 : 0;
  }
  bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  bGeo.setAttribute("aSpeed", new THREE.BufferAttribute(bSpeed, 1));
  bGeo.setAttribute("aPhase", new THREE.BufferAttribute(bPhase, 1));
  bGeo.setAttribute("aSize", new THREE.BufferAttribute(bSize, 1));
  bGeo.setAttribute("aKind", new THREE.BufferAttribute(bKind, 1));
  const bubbles = new THREE.Points(
    bGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      vertexShader: /* glsl */ `
        uniform float uTime, uPixelRatio, uUnder, uViewH, uFocus, uWFogFar;
        attribute float aSpeed, aPhase, aSize, aKind;
        varying float vAlpha, vBlur, vKind;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * aSpeed, ${SPAN.toFixed(1)}) - ${SPAN.toFixed(1)};
          // mjehurići se penju vijugajući, čestice nosi struja
          p.x += sin(uTime * 1.3 + aPhase) * 0.15 * (1.0 - aKind) + sin(uTime * 0.21 + aPhase) * 0.5 * aKind;
          p.x = mod(p.x + uTime * 0.07 * aKind + 10.0, 20.0) - 10.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          // što dalje od ravnine bočice, to veće i mutnije
          float coc = clamp(abs(dist - uFocus) / max(uFocus, 1.0), 0.0, 1.0);
          gl_PointSize = min(aSize * (1.0 + coc * 2.3) * uViewH * 0.047 / dist, 110.0) * uPixelRatio;
          // nestaju pri površini i blago se pojave pri dnu (bez iskakanja)
          float fade = smoothstep(0.0, -0.6, p.y) * smoothstep(-${SPAN.toFixed(1)}, -${(SPAN - 1.4).toFixed(1)}, p.y);
          vAlpha = uUnder * fade * smoothstep(0.25, 1.1, dist) * (1.0 - smoothstep(uWFogFar * 0.55, uWFogFar, dist)) / (1.0 + coc * coc * 3.5);
          vBlur = coc;
          vKind = aKind;
        }`,
      fragmentShader: POINT_FRAG,
    })
  );
  bubbles.frustumCulled = false;
  scene.add(bubbles);

  /* ---------- Mjehurići oko bočice: nalet pri uronu i trag dok tone ---------- */
  // Računa se u JS-u (malo čestica): nastaju uz bočicu, dižu se vijugajući i nestaju.
  const TRAIL = low ? 40 : 96;
  const tPos = new Float32Array(TRAIL * 3);
  const tAlpha = new Float32Array(TRAIL);
  const tSize = new Float32Array(TRAIL);
  const trail = Array.from({ length: TRAIL }, () => ({ age: 1, life: 1, vy: 0, ph: 0, size: 1 }));
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute("aAlpha", new THREE.BufferAttribute(tAlpha, 1));
  tGeo.setAttribute("aSize", new THREE.BufferAttribute(tSize, 1));
  const trailPoints = new THREE.Points(
    tGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      vertexShader: /* glsl */ `
        uniform float uPixelRatio, uViewH;
        attribute float aAlpha, aSize;
        varying float vAlpha, vBlur, vKind;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(aSize * uViewH * 0.047 / -mv.z, 90.0) * uPixelRatio;
          vAlpha = aAlpha;
          vBlur = 0.0;
          vKind = 0.0;
        }`,
      fragmentShader: POINT_FRAG,
    })
  );
  trailPoints.frustumCulled = false;
  scene.add(trailPoints);
  let trailNext = 0, trailAcc = 0;
  const lastBottle = new THREE.Vector3(0, 99, 0);
  function emit(from, scale, spread, fast) {
    const i = trailNext;
    trailNext = (trailNext + 1) % TRAIL;
    const p = trail[i];
    p.age = 0;
    p.life = 1.6 + Math.random() * 1.8;
    p.vy = (0.5 + Math.random() * 0.8) * (fast ? 1.7 : 1);
    p.ph = Math.random() * 6.28;
    p.size = 0.45 + Math.pow(Math.random(), 2) * (fast ? 2.6 : 1.5);
    const a = Math.random() * 6.28, r = (0.25 + Math.random() * 0.4) * spread * scale;
    tPos.set([from.x + Math.cos(a) * r, from.y + (Math.random() - 0.35) * 1.3 * scale, from.z + Math.sin(a) * r], i * 3);
  }
  function updateTrail(dt, t, from, scale) {
    const moved = lastBottle.y > 90 ? 0 : from.distanceTo(lastBottle);
    lastBottle.copy(from);
    // nastaju samo pod vodom: puno dok se bočica pomiče, malo dok miruje
    if (from.y < -0.25) trailAcc += Math.min(moved, 0.5) * 16 + dt * 0.7;
    while (trailAcc >= 1) {
      trailAcc -= 1;
      emit(from, scale, 1, false);
    }
    for (let i = 0; i < TRAIL; i++) {
      const p = trail[i];
      if (p.age >= p.life) {
        tAlpha[i] = 0;
        continue;
      }
      p.age += dt;
      const k = p.age / p.life;
      tPos[i * 3] += Math.sin(t * 2.2 + p.ph) * 0.14 * dt;
      tPos[i * 3 + 1] = Math.min(tPos[i * 3 + 1] + p.vy * dt, -0.05);
      tSize[i] = p.size;
      tAlpha[i] = Math.min(1, k * 8) * (1 - k) * Math.max(U.uUnder.value, 0.0);
    }
    tGeo.attributes.position.needsUpdate = true;
    tGeo.attributes.aAlpha.needsUpdate = true;
    tGeo.attributes.aSize.needsUpdate = true;
  }

  /* ---------- Bočica (Restorative Mist) + jedno nisko sunce (jedino izravno svjetlo) ---------- */
  const bottle = await createMistHero({ low, body: COL.bottle });
  scene.add(bottle);

  // Pod vodom bočica dobiva boju dubine, izmaglicu i treperava svjetla kroz površinu (kaustike),
  // inače izgleda zalijepljeno preko podvodne scene. Iznad vode (uUnder = 0) nema promjene.
  bottle.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    m.customProgramCacheKey = () => "ladria-underwater";
    m.onBeforeCompile = (sh) => {
      ["uUnder", "uTime", "uFogColor", "uFogNear", "uFogFar"].forEach((k) => (sh.uniforms[k] = U[k]));
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWorldU;\nvarying vec3 vNormalU;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWorldU = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNormalU = normalize(mat3(modelMatrix) * objectNormal);");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform float uUnder, uTime, uFogNear, uFogFar;
          uniform vec3 uFogColor;
          varying vec3 vWorldU;
          varying vec3 vNormalU;
          ${CAUSTIC}`)
        .replace("#include <opaque_fragment>", `
          if (uUnder > 0.001) {
            float up = clamp(vNormalU.y * 0.6 + 0.4, 0.0, 1.0);
            // apsorpcija: crvena se gubi prva; plohe okrenute prema dnu su tamnije.
            // Blago: bočica mora ostati krem (prije je pod vodom postajala sivo-maslinasta).
            outgoingLight *= mix(vec3(1.0), vec3(0.87, 0.96, 0.97) * (0.86 + 0.22 * up), uUnder);
            // kaustike odozgo, jače bliže površini i samo na plohama okrenutima gore
            // (na boku bočice izgledale su kao udubine)
            float nearTop = exp(min(vWorldU.y, 0.0) * 0.22);
            float topSide = smoothstep(0.35, 0.9, vNormalU.y);
            outgoingLight += uUnder * caustic(vWorldU.xz * 0.34 + vWorldU.y * 0.07, uTime * 0.6) * topSide * nearTop * vec3(0.5, 0.72, 0.7) * 0.5;
            // podvodna izmaglica istom bojom kao more oko nje (slaba: bočica je u prvom planu)
            float f = smoothstep(uFogNear, uFogFar, length(vWorldU - cameraPosition)) * uUnder * 0.3;
            outgoingLight = mix(outgoingLight, uFogColor, f);
          }
          #include <opaque_fragment>`);
    };
  });

  const sun = new THREE.DirectionalLight("#FFDDB0", 2.6);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 1, far: 16 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  sun.target = bottle;
  scene.add(sun);

  /* ---------- Raspored (ovisi o omjeru ekrana) ---------- */
  // float: gdje bočica pluta (x, z) · fin: gdje se smiri pod vodom, u koordinatama kadra
  // (x, y od -1 do 1, udaljenost od kamere) · sub: ista mjera u trenutku kad je tek uronila
  let layout;
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), upV = new THREE.Vector3(), tmp = new THREE.Vector3();
  const basis = (cp, lk) => {
    fwd.subVectors(lk, cp).normalize();
    right.crossVectors(fwd, UP).normalize();
    upV.crossVectors(right, fwd);
    return Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  };
  // Točka u kadru → svijet
  function fromFrame(nx, ny, dist, cp, lk, out) {
    const ty = basis(cp, lk);
    return out.copy(cp).addScaledVector(fwd, dist).addScaledVector(right, nx * dist * ty * camera.aspect).addScaledVector(upV, ny * dist * ty);
  }
  // Svijet → točka u kadru
  function toFrame(p, cp, lk) {
    const ty = basis(cp, lk);
    tmp.subVectors(p, cp);
    const dist = Math.max(tmp.dot(fwd), 0.1);
    return { x: tmp.dot(right) / (dist * ty * camera.aspect), y: tmp.dot(upV) / (dist * ty), dist };
  }
  const probePos = new THREE.Vector3(), probeLook = new THREE.Vector3();
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    const portrait = w / h < 0.9;
    camera.fov = portrait ? 56 : 38;
    camera.updateProjectionMatrix();
    if (portrait) {
      // lookLift: na početku kamera gleda malo više, pa horizont (i sunce na njemu) padne ispod gumba
      layout = { float: [0.7, 2.9], scale: 0.78, fin: [0.24, 0.3, 6.5], lookLift: 1.1 }; // ispod gumba, iznad poruke
    } else {
      // desna trećina kadra bez obzira na širinu prozora; na kraju desno od poruke, koja je lijevo
      const fz = 1.6, ty = Math.tan(THREE.MathUtils.degToRad(19));
      layout = { float: [clamp(0.64 * (9 - fz) * ty * camera.aspect, 1.7, 3.1), fz], scale: 1.02, fin: [0.46, -0.05, 6.6], lookLift: 0 };
    }
    // Gdje je uronjena bočica u kadru u trenutku kad je kamera tik ispod površine: odatle je kadar
    // preuzima. Ograničeno tako da je cijela vidljiva i kad se scroll zaustavi usred zarona.
    cameraAt(0.5, probePos, probeLook);
    layout.sub = toFrame(tmp.set(layout.float[0], SUNK_C * layout.scale - 0.5, layout.float[1]).clone(), probePos, probeLook);
    // granice iz veličine obrisa bočice na toj udaljenosti (s nagibom dok se prevrće) + mali rub
    const tyF = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfY = (B_HALF * 1.1 * layout.scale) / (layout.sub.dist * tyF);
    const halfX = (B_HALF * 0.96 * layout.scale) / (layout.sub.dist * tyF * camera.aspect);
    const limX = Math.max(0, 0.93 - halfX), limY = Math.max(0, 0.91 - halfY);
    layout.sub.x = clamp(layout.sub.x, -limX, limX);
    layout.sub.y = clamp(layout.sub.y, -limY, limY);
    bottle.scale.setScalar(layout.scale);
    // Smjer sunca iz željenog mjesta u kadru (početni kadar gleda gotovo ravno niz -z)
    const sunX = (portrait ? SUN_FRAME_X_PORTRAIT : SUN_FRAME_X) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    U.uSunDir.value.set(sunX, 0, -1).normalize();
    U.uBottleSize.value.set(B_R * layout.scale, B_HALF * layout.scale);
    U.uSplashPos.value.set(layout.float[0], layout.float[1]);
    U.uViewH.value = h;
    placed = false;
    if (reduced) render();
  }

  /* ---------- Post-processing ---------- */
  // Svi uređaji: crta vode na "leći" pri prolasku kroz površinu (bez nje se na mobitelu vidio goli
  // prijelaz zrak → voda), zrno i vinjeta. Samo jači uređaji: sjaj oko sunca i SMAA.
  let bloom = null;
  // Zaglađivanje rubova: jači uređaji SMAA; slabiji i mobiteli MSAA ×4 u samom render targetu.
  // Ondje se crta u maloj razlučivosti (omjer piksela najviše 1,25), pa je MSAA jeftin, a bez
  // njega su rubovi bočice bili nazubljeni na svakom mobitelu.
  const composer = new EffectComposer(renderer, low ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }) : undefined);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(new RenderPass(scene, camera));
  if (!low) {
    // blag sjaj, s visokim pragom: hvata samo disk sunca i njegov odsjaj na vodi
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.8, 1.15);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  if (!low) composer.addPass(new SMAAPass(1, 1));
  const grainPass = new ShaderPass(GrainVignette);
  composer.addPass(grainPass);

  /* ---------- Miš ---------- */
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const lastHit = new THREE.Vector3(0, 0, 100);
  const pointerSmooth = new THREE.Vector2();

  /* ---------- Petlja ---------- */
  const clock = new THREE.Clock();
  const camBase = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const cFog = new THREE.Color();
  const cAbove = new THREE.Color(COL.horizon);
  const cUnderNear = new THREE.Color(COL.underNear);
  const cUnderDeep = new THREE.Color(COL.underBottom);
  const target = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const prev = new THREE.Vector3();
  const slope = new THREE.Vector2();
  const lean = { x: 0, z: 0 };
  let placed = false; // prva sličica (i nakon promjene veličine): bočica odmah na svoje mjesto
  let wasUnder = false;
  let ready = false; // crta se tek kad su shaderi prevedeni (vidi "Priprema" na dnu)

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  function render() {
    if (!ready) return;
    const dt = reduced ? 0 : Math.min(clock.getDelta(), 0.05);
    const t = reduced ? 2.4 : clock.elapsedTime;
    const d = state.dive;
    U.uTime.value = t;

    // Kamera: krivulja zarona + lagani pomak za mišem + jedva primjetno "disanje" kadra
    if (!reduced) pointerSmooth.lerp(state.pointer, damp(3, dt));
    cameraAt(d, camBase, look);
    // uski kadar: na početku pogled malo više (horizont ispod gumba), do prolaska kroz površinu se izravna
    look.y += layout.lookLift * (1 - smooth(0.22, 0.46, d));
    camPos.copy(camBase);
    camPos.x += pointerSmooth.x * 0.22 + (reduced ? 0 : Math.sin(t * 0.23) * 0.03);
    camPos.y += pointerSmooth.y * 0.12 + (reduced ? 0 : Math.sin(t * 0.31 + 1) * 0.018);
    camera.position.copy(camPos);
    camera.lookAt(look);
    U.uCamPos.value.copy(camPos);
    sky.position.copy(camPos);
    // daleki rub vode je na z = -70: pod tim kutom ispod horizonta "počinje more"
    U.uSeaLine.value = -camPos.y / Math.hypot(camPos.z + 70, camPos.y);

    // Iznad / ispod vode. Prijelaz je uzak (≈ 13 cm oko stvarne visine vala kod kamere): međustanje,
    // u kojem magla i boje nisu ni zrak ni voda, traje djelić scrolla, a prolaz nosi crta vode na leći.
    // Prije je bio širok 60 cm, pa se usred prolaza vidjela blijeda "plićina" s dnom tik ispod bočice.
    const under = smooth(0.05, -0.08, camPos.y - waveHeight(camPos.x, camPos.z, t));
    const depth = Math.min(1, Math.max(0, -camPos.y / 7));
    U.uUnder.value = under;
    cFog.copy(cUnderNear).lerp(cUnderDeep, depth * 0.8);
    U.uFogColor.value.copy(cAbove).lerp(cFog, under);
    U.uFogNear.value = lerp(26, 1.5, under);
    U.uFogFar.value = lerp(110, 22 - depth * 3, under);
    U.uWFogColor.value.copy(cFog);
    U.uWFogFar.value = 22 - depth * 3;
    U.uKeyDir.value.copy(KEY_ABOVE).lerp(KEY_UNDER, under).normalize();
    // svjetlo slabi s dubinom (blago: proizvod mora ostati čitljiv)
    sun.intensity = lerp(2.6, 2.1 - depth * 0.45, under);
    scene.environmentIntensity = lerp(0.85, 0.72 - depth * 0.1, under);
    if (bloom) bloom.enabled = under < 0.98;

    // Mreškanje ispod miša (samo iznad vode)
    if (!reduced && under < 0.5 && state.pointerActive) {
      ray.setFromCamera(state.pointer, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        const moved = hit.distanceTo(lastHit);
        U.uMouseStrength.value = Math.min(1, U.uMouseStrength.value + Math.min(moved, 1) * 0.4);
        lastHit.copy(hit);
        U.uMouse.value.lerp(hit, damp(13, dt));
      }
    }
    U.uMouseStrength.value *= Math.pow(0.986, dt * 60); // smiri se za oko 2 s

    /* ----- Bočica ----- */
    const sc = layout.scale, halfH = B_HALF * sc;
    const [fx, fz] = layout.float;
    const wy = waveHeight(fx, fz, t);
    waveSlope(fx, fz, t, slope);
    // Faze zarona (d): 0.14–0.28 zamah (bočica se malo podigne i nagne) · 0.22–0.36 uron ·
    // 0.36–0.6 polako tone dalje dok je kamera ne sustigne · 0.36–0.84 kadar je preuzima i vodi
    // na njezino mjesto · 0.26–0.64 okret (gotov prije nego stigne poruka)
    const wind = smooth(0.14, 0.22, d) * (1 - smooth(0.22, 0.28, d));
    const sink = smooth(0.22, 0.36, d);
    const afloat = 1 - sink;
    const floatY = wy + FLOAT_C * sc + (reduced ? 0 : Math.sin(t * 0.8) * 0.018) + wind * 0.1 * sc;
    target.set(fx, lerp(floatY, SUNK_C * sc, Math.pow(sink, 1.5)) - smooth(0.36, 0.6, d) * 0.9, fz);
    // Pod vodom se bočica veže uz kadar: ostaje cijela vidljiva na svakom omjeru ekrana,
    // i kad se scroll zaustavi usred zarona
    // (veže se dok je kamera još iznad vode i bočicu ne vidi: kad kamera zaroni, već je u kadru)
    const hold = smooth(0.36, 0.45, d);
    if (hold > 0) {
      const e = smooth(0.44, 0.84, d);
      const [ax, ay, ad] = layout.fin, sub = layout.sub;
      fromFrame(lerp(sub.x, ax, e), lerp(sub.y, ay, e), lerp(sub.dist, ad, e), camBase, look, anchor);
      if (!reduced) {
        anchor.x += Math.sin(t * 0.6) * 0.1;
        anchor.y += Math.sin(t * 0.45 + 1) * 0.07;
      }
      target.lerp(anchor, hold);
      // uronjena bočica ne smije probiti površinu odozdo
      target.y = Math.min(target.y, waveHeight(target.x, target.z, t) - halfH * 1.04);
    }
    // Položaj kasni za ciljem (tromost u vodi); brzina kretanja naginje bočicu
    if (reduced || !placed || dt === 0) {
      bottle.position.copy(target);
      prev.copy(target);
      vel.set(0, 0, 0);
      placed = true;
    } else {
      // tromost u vodi; uz kadar se drži čvršće, da pri brzom scrollu ne zaostane izvan kadra
      bottle.position.lerp(target, damp(lerp(lerp(14, 5.5, sink), 11, hold), dt));
      // Izron (scroll natrag): bočica isplivava najviše brzinom uzgona, ma koliko brzo išao scroll.
      // Bez ograničenja je iz vode iskakala s oko 900 px/s. Vrijedi samo dok nije vezana uz kadar.
      const rise = MAX_RISE * dt;
      if (hold < 0.001 && bottle.position.y - prev.y > rise) bottle.position.y = prev.y + rise;
      tmp.subVectors(bottle.position, prev).divideScalar(dt);
      vel.lerp(tmp, damp(6, dt));
      prev.copy(bottle.position);
    }
    const pos = bottle.position;
    lean.x += (clamp(-vel.y * 0.035 + vel.z * 0.08, -0.3, 0.3) - lean.x) * damp(3.5, dt);
    lean.z += (clamp(-vel.x * 0.1, -0.3, 0.3) - lean.z) * damp(3.5, dt);

    // Natpis gleda prema kameri: malo ukoso na početku, puni okret dok tone, pa opet prema kameri
    const faceCam = Math.atan2(camBase.x - pos.x, camBase.z - pos.z);
    const turn = smooth(0.26, 0.64, d);
    const idle = reduced ? 0 : 1;
    const tumble = Math.sin(Math.PI * smooth(0.26, 0.6, d)); // 0 → 1 → 0 kroz uron
    const settle = smooth(0.4, 0.9, d);
    bottle.rotation.set(
      (slope.y * 1.7 + idle * Math.sin(t * 0.63) * 0.02) * afloat - wind * 0.13 + tumble * 0.26 + settle * 0.05 + lean.x,
      // početni zakret 0.1: okomiti natpis je uzak, pa je na početku gotovo prema kameri (stara etiketa: -0.28)
      faceCam + lerp(0.1, 0.2, turn) + turn * Math.PI * 2 + idle * Math.sin(t * 0.21) * 0.09 * afloat,
      (-slope.x * 1.7 + idle * Math.sin(t * 0.5 + 0.7) * 0.025) * afloat + tumble * 0.3
        + Math.sin(settle * Math.PI * 2.2) * 0.16 * (1 - settle) - settle * 0.09 + idle * Math.sin(t * 0.7) * 0.03 * settle + lean.z
    );

    U.uBottle.value.copy(pos);
    const top = pos.y + halfH - wy;
    U.uBottleVis.value = smooth(0, 0.7 * sc, top);
    U.uWaterline.value = 1 - smooth(halfH * 0.85, halfH * 1.05, Math.abs(pos.y - wy));
    // Uron: krugovi i prsten pjene šire se kako bočica nestaje pod površinom. Najjači su na
    // d ≈ 0.33, dok je kamera još iznad vode (prije su bili najjači kad je već bila ispod: nisu se vidjeli).
    const splash = reduced ? 0 : Math.sin(Math.PI * smooth(0.23, 0.43, d));
    U.uSplash.value = splash;
    U.uFoamA.value = Math.pow(splash, 0.8);
    U.uFoamR.value = B_R * sc + 0.1 + smooth(0.23, 0.43, d) * 3.2;
    if (!reduced) {
      // nalet mjehurića u trenutku kad vrh bočice prođe kroz površinu (u oba smjera scrolla)
      const isUnder = top < 0;
      if (isUnder !== wasUnder && placed && lastBottle.y < 90) for (let i = 0; i < (low ? 14 : 34); i++) emit(pos, sc, 1.5, true);
      wasUnder = isUnder;
      updateTrail(dt, t, pos, sc);
    }
    sun.position.copy(pos).addScaledVector(U.uKeyDir.value, 8);
    U.uFocus.value = pos.distanceTo(camPos);

    // Snopovi svjetla se okreću prema kameri (samo oko osi y)
    rays.children.forEach((r) => (r.rotation.y = Math.atan2(camPos.x - r.position.x, camPos.z - r.position.z)));

    grainPass.uniforms.uTime.value = t;
    // Crta vode na zamišljenoj "leći" 1 jedinicu ispred kamere: gdje ta ploha siječe površinu mora
    const L = 1.0;
    fwd.subVectors(look, camPos).normalize();
    const upY = Math.sqrt(Math.max(1e-4, 1 - fwd.y * fwd.y));
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const hW = waveHeight(camPos.x + fwd.x * L, camPos.z + fwd.z * L, t);
    const ndc = (hW - camPos.y - L * fwd.y) / (L * tanY * upY);
    grainPass.uniforms.uLineY.value = ndc * 0.5 + 0.5;
    grainPass.uniforms.uLineOn.value = reduced ? 0 : smooth(1.25, 0.9, Math.abs(ndc));
    grainPass.uniforms.uUnder.value = under;
    composer.render();
  }

  /* ---------- Priprema: sve se prevede u pozadini, pa tek onda prvi render ---------- */
  // Redoslijed je bitan: nebo → tekstura okoline iz neba → materijali scene (ovise o okolini) i prolazi.
  // Glavna nit za to vrijeme ostaje slobodna, pa ulazna animacija naslova teče bez zastoja.
  performance.mark("ladria-hero-built");
  await breathe();
  await compileScene(renderer, envScene, camera, composer.renderTarget1);
  performance.mark("ladria-hero-sky");
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
  scene.environment = envTex;
  performance.mark("ladria-hero-env");
  await breathe();
  await Promise.all([compileScene(renderer, scene, camera, composer.renderTarget1), compilePasses(renderer, composer)]);
  performance.mark("ladria-hero-compiled");
  ready = true;

  let running = false;
  const setRunning = (on) => {
    if (reduced) return render();
    if (on === running) return;
    running = on;
    renderer.setAnimationLoop(on ? render : null);
  };
  const stopWatching = watchVisibility(canvas, setRunning);
  render();
  performance.mark("ladria-hero-first-frame");

  // Za pregled u devtools-ima (threejs-devtools-mcp)
  if (typeof window !== "undefined") window.__LADRIA_HERO__ = { scene, camera, renderer, state };

  return {
    render,
    dispose() {
      stopWatching();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) {
          o.material.map?.dispose();
          o.material.roughnessMap?.dispose();
          o.material.normalMap?.dispose();
          o.material.bumpMap?.dispose();
          o.material.dispose();
        }
      });
      weeds.dispose();
      envTex?.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
