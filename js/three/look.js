// Zajednički "HD, ne sjajno" izgled za 3D proizvode i sastojke:
// - studijsko okruženje (meki gradijent + dva velika softboxa) umjesto RoomEnvironmenta,
// - jedno ključno svjetlo s mekom sjenom,
// - kontaktna sjena ispod predmeta (prava sjena + mekana mrlja), radi i na prozirnoj pozadini,
// - zajedničke proceduralne teksture: šum, normal mape (valovi, zrnatost), hrapavost, rebra
//   (da površina nije jednolično glatka). Sve se ponavljaju bez šava i računaju samo jednom.

import * as THREE from "three";

/* ---------- Učitavanje bez zastoja ---------- */
// Prvi render inače zaustavi glavnu nit dok GPU ne prevede sve shadere (1–2,5 s): animacije
// teksta stanu, scroll zapne. Zato se shaderi prevode unaprijed i u pozadini
// (KHR_parallel_shader_compile), a scena se prikaže tek kad su gotovi.

/** Prepusti glavnu nit pregledniku između teških koraka gradnje scene. */
export const breathe = () => new Promise((r) => setTimeout(r, 0));

const withTimeout = (p, ms = 8000) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

/**
 * Prevede materijale scene u pozadini. target = render target u koji će se scena crtati
 * (null = ravno na ekran): o njemu ovise tone mapping i prostor boja u shaderu.
 */
export function compileScene(renderer, scene, camera, target = null) {
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  let p;
  try {
    p = renderer.compileAsync(scene, camera);
  } finally {
    renderer.setRenderTarget(prev);
  }
  return withTimeout(p);
}

// OutputPass pri prvom renderu sam mijenja svoje definicije (pa bi se prevodio ponovo): postavi ih unaprijed
function primeOutputPass(pass, renderer) {
  pass._outputColorSpace = renderer.outputColorSpace;
  pass._toneMapping = renderer.toneMapping;
  const d = (pass.material.defines = {});
  if (THREE.ColorManagement.getTransfer(renderer.outputColorSpace) === THREE.SRGBTransfer) d.SRGB_TRANSFER = "";
  const name = {
    [THREE.LinearToneMapping]: "LINEAR_TONE_MAPPING", [THREE.ReinhardToneMapping]: "REINHARD_TONE_MAPPING",
    [THREE.CineonToneMapping]: "CINEON_TONE_MAPPING", [THREE.ACESFilmicToneMapping]: "ACES_FILMIC_TONE_MAPPING",
    [THREE.AgXToneMapping]: "AGX_TONE_MAPPING", [THREE.NeutralToneMapping]: "NEUTRAL_TONE_MAPPING",
  }[renderer.toneMapping];
  if (name) d[name] = "";
  pass.material.needsUpdate = true;
}

/** Prevede shadere svih prolaza EffectComposera u pozadini. */
export function compilePasses(renderer, composer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.PlaneGeometry(2, 2);
  const toTarget = new THREE.Scene(), toScreen = new THREE.Scene();
  const lastOn = [...composer.passes].reverse().find((p) => p.enabled);
  for (const pass of composer.passes) {
    if ("_toneMapping" in pass && pass.material) primeOutputPass(pass, renderer);
    const mats = new Set();
    const add = (m) => m?.isShaderMaterial && mats.add(m);
    for (const v of Object.values(pass)) {
      if (Array.isArray(v)) v.forEach(add);
      else if (v && typeof v === "object") { add(v); add(v.material); }
    }
    // zadnji prolaz crta na ekran, svi ostali u render target
    for (const m of mats) (pass === lastOn && m === pass.material ? toScreen : toTarget).add(new THREE.Mesh(geo, m));
  }
  const jobs = [];
  if (toTarget.children.length) jobs.push(compileScene(renderer, toTarget, cam, composer.renderTarget1));
  if (toScreen.children.length) jobs.push(compileScene(renderer, toScreen, cam, null));
  return Promise.all(jobs).then(() => geo.dispose());
}

/* ---------- Pod vodom ---------- */
// Kaustike: treperava mreža svjetla koje se lomi kroz valove (prilagođeno poznatom "tileable water
// caustic" shaderu). Koriste je dno i bočica u heroju te sastojci.
export const CAUSTIC = /* glsl */ `
  float caustic(vec2 uv, float time) {
    vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
    vec2 i = p;
    float c = 1.0;
    const float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float t = time * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
    }
    c = 1.17 - pow(c / 4.0, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 1.0);
  }
`;

/**
 * Podvodni izgled za Standard/Physical materijal: kaustike odozgo, blagi gubitak crvene (plohe
 * okrenute dnu su tamnije) i dubinska magla u boji vode. Isti dodatak na svim materijalima scene
 * povezuje ih u jedan prostor, kakvi god im bili boja i sjaj.
 * U: { uTime, uWaterFog (Color), uWaterNear, uWaterFar } (zajednički uniformi scene)
 * caustics: jačina · scale: sitnoća mreže (jedno oko mreže ≈ 1 / scale jedinica; predmet veličine
 *   1–2 jedinice treba scale ≈ 1,5 da se na njemu vidi više od jedne mrlje)
 */
export function underwater(material, U, { caustics = 0.5, scale = 1.5 } = {}) {
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${prevKey()}|uw|${caustics}|${scale}`;
  material.onBeforeCompile = (sh, renderer) => {
    prevCompile.call(material, sh, renderer);
    for (const k of ["uTime", "uWaterFog", "uWaterNear", "uWaterFar"]) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vUwPos;\nvarying vec3 vUwNormal;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvUwPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvUwNormal = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        ${sh.fragmentShader.includes("uniform float uTime;") ? "" : "uniform float uTime;"}
        uniform float uWaterNear, uWaterFar;
        uniform vec3 uWaterFog;
        varying vec3 vUwPos;
        varying vec3 vUwNormal;
        ${CAUSTIC}`)
      .replace("#include <opaque_fragment>", `
        {
          float uwUp = normalize(vUwNormal).y;
          outgoingLight *= vec3(0.88, 0.97, 0.98) * (0.84 + 0.2 * clamp(uwUp * 0.6 + 0.4, 0.0, 1.0));
          float uwC = caustic(vUwPos.xz * ${scale.toFixed(3)} + vUwPos.y * ${(scale * 0.3).toFixed(3)}, uTime * 0.55);
          outgoingLight += uwC * smoothstep(-0.25, 0.8, uwUp) * vec3(0.6, 0.8, 0.76) * ${caustics.toFixed(3)};
          outgoingLight = mix(outgoingLight, uWaterFog, smoothstep(uWaterNear, uWaterFar, length(vUwPos - cameraPosition)));
        }
        #include <opaque_fragment>`);
  };
  material.needsUpdate = true;
  return material;
}

/** Renderer: boje, tone mapping, sjene. */
export function setupRenderer(renderer, { exposure = 1, shadows = true } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // čuva boje brenda
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCF poštuje shadow.radius → mekan rub
  return renderer;
}

/**
 * Studijsko okruženje kao PMREM tekstura.
 * warm: boja svjetla (pijesak), sky: boja gornjeg dijela, floor: boja poda.
 */
export function studioEnvironment(renderer, opts) {
  return bakeEnvironment(renderer, studioScene(opts));
}

/** Isto, ali se shaderi okruženja prvo prevedu u pozadini (bez zastoja glavne niti). */
export async function studioEnvironmentAsync(renderer, opts) {
  const envScene = studioScene(opts);
  const rt = new THREE.WebGLRenderTarget(4, 4); // bilo koji render target: PMREM također crta u njega
  await compileScene(renderer, envScene, new THREE.PerspectiveCamera(), rt);
  rt.dispose();
  return bakeEnvironment(renderer, envScene);
}

function studioScene({ sky = "#F4F1EA", horizon = "#E7DFD2", floor = "#9C9488", softbox = 2.4 } = {}) {
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uSky: { value: new THREE.Color(sky) },
        uHorizon: { value: new THREE.Color(horizon) },
        uFloor: { value: new THREE.Color(floor) },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uSky, uHorizon, uFloor; varying vec3 vDir;
        void main(){
          float h = vDir.y;
          vec3 c = h > 0.0 ? mix(uHorizon, uSky, smoothstep(0.0, 0.6, h)) : mix(uHorizon, uFloor, smoothstep(0.0, -0.35, h)) * 0.8;
          gl_FragColor = vec4(c * 0.9, 1.0);
        }`,
    })
  );
  envScene.add(dome);

  // Softboxi: veliki, mekani izvori → izdužen, mekan odsjaj umjesto točkastog
  const box = (w, h, pos, intensity) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.97, 0.92).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  box(5, 7, new THREE.Vector3(-6, 3.5, 5), softbox); // glavni, lijevo sprijeda
  box(3, 7, new THREE.Vector3(7, 2, -3), softbox * 0.55); // rub zdesna straga
  box(8, 3, new THREE.Vector3(0, 8, 0), softbox * 0.35); // strop
  return envScene;
}

function bakeEnvironment(renderer, envScene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.035).texture;
  pmrem.dispose();
  envScene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return tex;
}

/** Jedno ključno svjetlo s mekom sjenom, uokvireno oko predmeta veličine `extent`. */
export function keyLight({ color = "#FFF3E4", intensity = 1.6, dir = [-0.55, 0.85, 0.5], extent = 2, shadows = true, mapSize = 1024 } = {}) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...dir).normalize().multiplyScalar(10);
  light.castShadow = shadows;
  light.shadow.mapSize.set(mapSize, mapSize);
  Object.assign(light.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 25 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;
  light.shadow.radius = 6;
  return light;
}

let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  // Dvije razine: tamna jezgra uz sam dodir + široka mekana sjena
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(14,30,43,0.55)");
  g.addColorStop(0.35, "rgba(14,30,43,0.32)");
  g.addColorStop(0.7, "rgba(14,30,43,0.08)");
  g.addColorStop(1, "rgba(14,30,43,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  blobTex = new THREE.CanvasTexture(c);
  blobTex.colorSpace = THREE.SRGBColorSpace;
  return blobTex;
}

/**
 * Kontaktna sjena za predmet koji stoji na y = 0.
 * width/depth: tlocrt predmeta. Vraća grupu (mekana mrlja + ploha koja hvata pravu sjenu).
 */
export function contactShadow({ width = 1, depth = 1, opacity = 0.32, catcher = true } = {}) {
  const g = new THREE.Group();
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(width * 1.35, depth * 1.35, 1);
  blob.position.y = 0.001;
  blob.renderOrder = -1;
  g.add(blob);
  if (catcher) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ color: 0x0e1e2b, opacity }));
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    g.add(plane);
  }
  g.userData.blob = blob;
  return g;
}

/* ---------- Proceduralni šum koji se ponavlja bez šava ---------- */
function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function tileNoise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (n) => ((n % period) + period) % period;
  const a = hash(w(xi), w(yi), seed), b = hash(w(xi + 1), w(yi), seed);
  const c = hash(w(xi), w(yi + 1), seed), d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Polje fraktalnog šuma (0–1, razvučeno na puni raspon) veličine size × size.
 * basePeriod: broj "ćelija" najkrupnijeg sloja; svaki sljedeći sloj je dvostruko sitniji.
 */
export function fbmField(size, basePeriod = 4, octaves = 5, seed = 1, gain = 0.5) {
  const out = new Float32Array(size * size);
  let min = Infinity, max = -Infinity;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let amp = 1, sum = 0, norm = 0, p = basePeriod;
    for (let o = 0; o < octaves; o++) {
      sum += amp * tileNoise((x / size) * p, (y / size) * p, p, seed + o * 17);
      norm += amp; amp *= gain; p *= 2;
    }
    const v = sum / norm;
    out[y * size + x] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const k = 1 / (max - min || 1);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - min) * k;
  return out;
}

function pixelTexture(size, fill, { srgb = false, repeat = [1, 1] } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = fill(i % size, (i / size) | 0, i);
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8; // three ga sam ograniči na maksimum GPU-a
  return t;
}

/** Siva tekstura iz polja (isti iznos u sva tri kanala). */
export function fieldTexture(field, size, opts) {
  return pixelTexture(size, (x, y, i) => { const v = field[i] * 255; return [v, v, v]; }, opts);
}

/** Normal mapa iz visinskog polja; strength = strmina. */
export function normalFromField(field, size, strength = 4, opts) {
  const s = (x, y) => field[((y + size) % size) * size + ((x + size) % size)];
  return pixelTexture(size, (x, y) => {
    const dx = (s(x + 1, y) - s(x - 1, y)) * strength;
    const dy = (s(x, y + 1) - s(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }, opts);
}

/* ---------- Zajedničke teksture (računaju se jednom, dijele se između scena) ---------- */
const shared = new Map();
function once(key, make) {
  if (!shared.has(key)) shared.set(key, make());
  return shared.get(key);
}
// Klon dijeli sliku, ali ima svoj repeat
function withRepeat(tex, repeat) {
  const out = tex.clone();
  out.repeat.set(...repeat);
  out.needsUpdate = true;
  return out;
}

/** Mekani sivi šum opće namjene (oblaci, zrake svjetla, pijesak, pjena). */
export const noiseTexture = (size = 256) => once(`noise${size}`, () => fieldTexture(fbmField(size, 4, 6, 5, 0.55), size));

/** Normal mapa sitnih valova; uzorkuje se u više mjerila koja klize u različitim smjerovima. */
export const waterNormalTexture = (size = 512) => once(`water${size}`, () => normalFromField(fbmField(size, 6, 5, 11, 0.58), size, size / 24));

/** Vrlo fina zrnatost površine (lijevana plastika, mat staklo, papir). */
export function grainNormalTexture(repeat = [6, 4]) {
  return withRepeat(once("grain", () => normalFromField(fbmField(256, 24, 4, 31, 0.6), 256, 5)), repeat);
}

/** Okomita rebra (navojni čep, kotačić): visinska mapa za bumpMap. */
export function ribsTexture(count = 48) {
  const t = withRepeat(once("ribs", () => pixelTexture(32, (x) => {
    const v = (0.5 + 0.5 * Math.cos((x / 32) * Math.PI * 2)) ** 0.6 * 255;
    return [v, v, v];
  })), [count, 1]);
  return t;
}

/**
 * Siva tekstura hrapavosti: base ± spread. Krupne mekane mrlje (kao tragovi dodira i kalupa)
 * plus sitno zrno, da odsjaj nije jednolik.
 */
export function roughnessNoise(base = 0.5, spread = 0.1, repeat = [3, 2]) {
  const tex = once(`rough|${base}|${spread}`, () => {
    const size = 256;
    const soft = once("roughField", () => fbmField(size, 5, 5, 71, 0.6));
    let s = 1234567;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return pixelTexture(size, (x, y, i) => {
      const v = base + (soft[i] - 0.5) * spread * 1.5 + (rnd() - 0.5) * spread * 0.45;
      const g = Math.max(0, Math.min(255, Math.round(v * 255)));
      return [g, g, g];
    });
  });
  return withRepeat(tex, repeat);
}
