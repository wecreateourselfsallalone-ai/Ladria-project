// Jutarnja obala: bočica L'ADRIA Rejuvenating Oil na mokrom kamenu uz mirno more (O nama + scena.html).
// Kamen je klesan vapnenac (ravne plohe, stepenica, pukotine), uz more taman i mokar; voda ga
// zapljuskuje (rub pjene koji se primiče i odmiče, blagi krugovi, svjetliji plićak uz kamen).
// Izgled: HDR nebo kao okruženje + jedno nisko sunce iza bočice (protusvjetlo: staklo svijetli, trag
// sunca na moru vodi pogled do nje), mat materijali, meke sjene, GTAO, SMAA i blago zrno.
// Kretanje: more se giba (dva sloja valova), kamera pri ulasku lagano priđe, njiše se oko bočice
// i pomiče se sa scrollom (state.scroll 0–1). Reduced motion: jedan mirni kadar.
// Učitavanje: shaderi se prevode u pozadini, prvi render tek kad su gotovi.
// Slabiji uređaji (env.quality = "low"): manje teksture i sjene, bez ambient occlusiona.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { watchVisibility } from '../lib/lazy.js';
import { compileScene, compilePasses, breathe } from './look.js';

export async function createShoreScene(canvas, { env, state = { scroll: 0.5 } } = {}) {
  const low = env?.quality === 'low';
  const reduceMotion = env ? env.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEX = low ? 256 : 512;
  try {
    await Promise.race([
      Promise.all([document.fonts.load('600 176px "Cormorant"'), document.fonts.load('600 46px "Inter"')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {}

  /* ---------- Paleta ---------- */
  const NAVY = '#0E1E2B', SAND = '#F7F3EC', TEAL = '#2F6F7E';

  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.5); // postprocessing je skup; 1.5 je dovoljno oštro
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // kao ostale scene: čuva tirkiz i krem brenda (AgX ih je sivio)
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCF poštuje shadow.radius → mekši rub
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 1200);
  scene.add(camera); // da je devtools/inspektori pronađu kao aktivnu kameru

  /* ---------- Proceduralni šum (tileable value noise) ---------- */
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
  function fbmField(size, basePeriod, octaves, seed, gain = 0.5) {
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let amp = 1, sum = 0, norm = 0, p = basePeriod;
      for (let o = 0; o < octaves; o++) {
        sum += amp * tileNoise((x / size) * p, (y / size) * p, p, seed + o * 17);
        norm += amp; amp *= gain; p *= 2;
      }
      out[y * size + x] = sum / norm;
    }
    return out;
  }
  function canvasTex(size, fill, srgb, repeat = 1) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const [r, g, b] = fill(i % size, (i / size) | 0, i);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }
  function normalFromHeight(h, size, strength, repeat) {
    return canvasTex(size, (x, y) => {
      const s = (xx, yy) => h[((yy + size) % size) * size + ((xx + size) % size)];
      const dx = (s(x + 1, y) - s(x - 1, y)) * strength;
      const dy = (s(x, y + 1) - s(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
    }, false, repeat);
  }
  // 3D value noise za oblik kamena
  function noise3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const f = (t) => t * t * (3 - 2 * t);
    const u = f(x - xi), v = f(y - yi), w = f(z - zi);
    const h = (a, b, c) => hash(a + c * 7919, b - c * 104729, seed);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
             l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
  }
  const fbm3 = (x, y, z, seed) => (noise3(x, y, z, seed) + 0.5 * noise3(x * 2, y * 2, z * 2, seed + 1) + 0.25 * noise3(x * 4, y * 4, z * 4, seed + 2)) / 1.75;

  /* ---------- Nebo / HDR okruženje ---------- */
  const sunDir = new THREE.Vector3(-0.17, 0.2, -0.965).normalize(); // nisko jutarnje sunce gotovo ravno iza bočice
  const haze = new THREE.Color('#d9cdbb'); // topla jutarnja izmaglica (prije siva)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      sunDir: { value: sunDir },
      zenith: { value: new THREE.Color('#5f8ea3') },
      horizon: { value: haze },
      seaDeep: { value: new THREE.Color(NAVY) },
      seaMid: { value: new THREE.Color(TEAL) },
      sunColor: { value: new THREE.Color('#ffd9b0') },
      sunDisk: { value: 2.5 }, // jače → pregorio trag na moru
      gain: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
        gl_Position.z = gl_Position.w; // uvijek na dalekoj ravnini
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sunDir, zenith, horizon, seaDeep, seaMid, sunColor;
      uniform float sunDisk, gain;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, zenith, pow(smoothstep(0.0, 0.7, h), 0.55));
        float s = max(dot(d, sunDir), 0.0);
        col += sunColor * (pow(s, 6.0) * 0.4 + pow(s, 48.0) * 0.5);
        col += sunColor * smoothstep(0.9990, 0.9996, s) * sunDisk;
        // donja hemisfera: more (za refleksije i ambijent odozdo)
        vec3 sea = mix(mix(seaMid, seaDeep, 0.55), seaDeep, smoothstep(0.0, -0.35, h));
        col = mix(col, mix(horizon * 0.75, sea, smoothstep(0.0, -0.3, h)), smoothstep(0.02, -0.04, h)); // mek prijelaz, inače se oštar horizont odražava na mokrom kamenu
        gl_FragColor = vec4(col * gain, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), skyMat));
  scene.environmentIntensity = 1.0; // tekstura okoline se radi na kraju (vidi "Priprema")

  scene.fog = new THREE.FogExp2(haze, 0.022); // izmaglica u daljini

  /* ---------- Sunce (jedino izravno svjetlo) ---------- */
  const sun = new THREE.DirectionalLight('#ffe3c4', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.015;
  sun.shadow.radius = 5;
  sun.position.copy(sunDir).multiplyScalar(9);
  scene.add(sun, sun.target);
  // Sunce je iza bočice, pa joj je prednja strana u sjeni: slab odsjaj neba i mora (bez sjene)
  // podigne je taman toliko da se natpis čita. Nije dodatni "reflektor".
  scene.add(new THREE.HemisphereLight('#f6e9d6', '#5f8087', 0.55));

  /* ---------- More ---------- */
  const seaH = fbmField(TEX, 8, 5, 11, 0.55);
  const seaNormal = normalFromHeight(seaH, TEX, 3.0, 36);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(TEAL).lerp(new THREE.Color(NAVY), 0.22),
      roughness: 0.42, metalness: 0, // niže → uzak, pregorio trag sunca
      normalMap: seaNormal, normalScale: new THREE.Vector2(0.26, 0.26),
      envMapIntensity: 0.5, // manje odraza izmaglice → more ostaje tirkizno, a ne sivo
    })
  );
  // More se giba: dva sloja iste normal mape klize u različitim smjerovima i mjerilima.
  // (Prije je jedna tekstura klizila 3 cm u sekundi: more je izgledalo kao fotografija.)
  // Uz kamenje (polje udaljenosti, vidi "Obris kamenja"): svjetliji plićak, isprekidan rub pjene koji
  // se s vodom primiče i odmiče, tanak trag pjene koji otplovi i blagi krugovi od kamena.
  const seaTime = { value: 0 }; // dijele ga more i kamen: voda zapljuskuje kamen u istom ritmu
  const seaShore = { value: null };
  const SHORE_EXT = 3.4; // polje udaljenosti pokriva x, z od -3,4 do 3,4
  sea.material.customProgramCacheKey = () => 'ladria-shore-sea';
  sea.material.onBeforeCompile = (s) => {
    s.uniforms.uSeaTime = seaTime;
    s.uniforms.uShoreSdf = seaShore;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSeaXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeaXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        uniform float uSeaTime;
        uniform sampler2D uShoreSdf;
        varying vec2 vSeaXZ;
        float seaSd, seaFoam;
        float shoreDist(vec2 p) { return texture2D(uShoreSdf, p / ${(SHORE_EXT * 2).toFixed(1)} + 0.5).r; }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        seaSd = shoreDist(vSeaXZ);
        float seaNoise = texture2D(normalMap, vSeaXZ * 0.83 + uSeaTime * vec2(0.021, -0.014)).r
                       + texture2D(normalMap, vSeaXZ * 2.9 - uSeaTime * vec2(0.03, 0.017)).g - 0.5;
        float seaLap = 0.5 + 0.5 * sin(uSeaTime * 0.9 + vSeaXZ.x * 1.7 + vSeaXZ.y * 1.3);
        // plićak: uz kamen se kroz vodu nazire svijetlo dno
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.47, 0.5), exp(-max(seaSd, 0.0) * 2.6) * 0.5);
        // rub pjene uz kamen
        float seaReach = 0.025 + 0.07 * seaLap;
        seaFoam = (1.0 - smoothstep(seaReach * 0.35, seaReach, seaSd)) * smoothstep(0.42, 0.56, seaNoise + 0.1 * seaLap);
        // trag pjene koji polako otplovi od kamena i nestane
        float seaDrift = fract(uSeaTime * 0.07 + seaNoise * 0.8);
        float seaAway = (seaSd - 0.07 - seaDrift * 0.4) / 0.022;
        seaFoam += exp(-seaAway * seaAway) * (1.0 - seaDrift) * smoothstep(0.5, 0.6, seaNoise) * 0.55;
        seaFoam = clamp(seaFoam, 0.0, 1.0) * step(-0.02, seaSd);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.88), seaFoam * 0.9);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, seaFoam);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 seaN1 = texture2D(normalMap, vNormalMapUv + uSeaTime * vec2(0.052, 0.031)).xyz * 2.0 - 1.0;
        vec3 seaN2 = texture2D(normalMap, vNormalMapUv * 0.37 + uSeaTime * vec2(-0.019, 0.027)).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3(seaN1.xy + seaN2.xy * 1.3, seaN1.z * seaN2.z));
        mapN.xy *= normalScale;
        // krugovi koji se šire od kamena (smjer = gradijent udaljenosti)
        vec2 seaG = vec2(shoreDist(vSeaXZ + vec2(0.07, 0.0)), shoreDist(vSeaXZ + vec2(0.0, 0.07))) - seaSd;
        float seaRing = sin(seaSd * 30.0 - uSeaTime * 2.0) * exp(-max(seaSd, 0.0) * 3.4);
        mapN.xy += vec2(seaG.x, -seaG.y) / 0.07 * seaRing * 0.1 * (1.0 - seaFoam);
        normal = normalize(tbn * mapN);`);
  };
  sea.rotation.x = -Math.PI / 2;
  sea.receiveShadow = true;
  scene.add(sea);

  /* ---------- Kamen ---------- */
  const stoneSize = TEX;
  const stoneHeight = fbmField(stoneSize, 6, 6, 3, 0.55);
  const stoneTone = fbmField(stoneSize, 3, 4, 7);
  const stoneColor = canvasTex(stoneSize, (x, y, i) => {
    const t = stoneTone[i], n = stoneHeight[i];
    const speck = hash(x, y, 99) > 0.988 ? 0.9 : 1;
    const k = (0.78 + 0.22 * t) * (0.9 + 0.2 * n) * speck;
    return [196 * k, 190 * k, 178 * k]; // svijetli jadranski vapnenac
  }, true);
  const stoneRough = canvasTex(stoneSize, (x, y, i) => {
    const r = 0.62 + 0.25 * stoneHeight[i] - 0.1 * stoneTone[i];
    return [0, r * 255, 0]; // roughness je u G kanalu
  }, false);
  const stoneNormal = normalFromHeight(stoneHeight, stoneSize, 6.0, 1);

  await breathe();

  function makeStoneMaterial() {
    const m = new THREE.MeshStandardMaterial({
      map: stoneColor, roughnessMap: stoneRough, normalMap: stoneNormal,
      normalScale: new THREE.Vector2(0.7, 0.7), roughness: 1, metalness: 0,
    });
    // Uz more: tamni pojas na samoj crti vode (alge), iznad njega mokar, taman i gladak kamen čiji se
    // rub diže i spušta kako ga voda zapljuskuje. Na strmim plohama tanke vodoravne crte slojeva.
    m.customProgramCacheKey = () => 'ladria-shore-stone';
    m.onBeforeCompile = (s) => {
      s.uniforms.uSeaTime = seaTime;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStoneW;\nvarying vec3 vStoneN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStoneW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvStoneN = normalize(mat3(modelMatrix) * objectNormal);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSeaTime;\nvarying vec3 vStoneW;\nvarying vec3 vStoneN;\nfloat stoneWet;')
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
          float sN = texture2D(roughnessMap, vRoughnessMapUv * 2.3).g; // šum: rub mokrog dijela nije ravna crta
          float sLap = 0.5 + 0.5 * sin(uSeaTime * 0.9 + vStoneW.x * 1.7 + vStoneW.z * 1.3);
          float wetTop = 0.03 + 0.07 * sN + 0.035 * sLap;
          stoneWet = 1.0 - smoothstep(wetTop, wetTop + 0.03, vStoneW.y);
          float steep = 1.0 - smoothstep(0.3, 0.8, abs(normalize(vStoneN).y));
          float strata = smoothstep(0.8, 1.0, sin(vStoneW.y * 58.0 + sN * 5.0 + vStoneW.x * 0.9 + vStoneW.z * 0.6)) * steep;
          diffuseColor.rgb *= 1.0 - 0.2 * strata;
          // tanke vijugave pukotine (izolinije krupnog šuma)
          float crack = 1.0 - smoothstep(0.0, 0.0045, abs(texture2D(roughnessMap, vRoughnessMapUv * 0.37 + 0.17).g - 0.7));
          diffuseColor.rgb *= 1.0 - 0.26 * crack;
          float tide = 1.0 - smoothstep(0.0, 0.035 + 0.04 * sN, vStoneW.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.58, 0.5), tide * 0.75);
          diffuseColor.rgb *= mix(1.0, 0.6, stoneWet);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(1.0, 0.32, stoneWet);');
    };
    return m;
  }
  const stoneMat = makeStoneMaterial();

  // Klesan vapnenac: jedan ili više blokova omeđenih ravnim plohama (ravan vrh, kosi bokovi, zakošeni
  // bridovi), spojenih u jedno tijelo: niži, širi blok daje stepenicu kao kod slojevitog kamena.
  // Bridovi su tek malo zaobljeni; na to dolaze krupne i sitne neravnine. (Prije: napuhani
  // superelipsoid, "jastuk".)
  // blocks: [{ rx, rz (polumjeri na crti mora), top (visina vrha iznad mora), sides, tilt (nagib vrha),
  //   lean: [kut, koliko] (blok je izdužen u tom smjeru) }] · sink: koliko je središte tijela pod morem
  // · seat: polumjer ravnog mjesta na vrhu prvog bloka (ispod bočice)
  function makeStone({ blocks, sink, seed, seat = 0, segs = [220, 132] }) {
    let rs = seed * 7919 + 13;
    const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
    const sets = blocks.map(({ rx, rz, top, sides = 6, tilt = 0, lean = [0, 0] }) => {
      const planes = []; // [nx, ny, nz, h]: ploha n·p = h, u prostoru kamena (središte je pod morem)
      const H = top + sink;
      planes.push([Math.sin(tilt), Math.cos(tilt), 0, H * Math.cos(tilt)]); // vrh
      planes.push([0, -1, 0, 0.45]); // dno (pod morem, ne vidi se)
      const ell = (a) => (1 + lean[1] * Math.cos(a - lean[0])) / Math.hypot(Math.cos(a) / rx, Math.sin(a) / rz);
      for (let i = 0; i < sides; i++) {
        const a = ((i + (rnd() - 0.5) * 0.85) / sides) * Math.PI * 2;
        const ny = -0.04 + rnd() * 0.5; // nagib boka: većinom uži pri vrhu, poneki okomit
        const l = Math.hypot(1, ny);
        planes.push([Math.cos(a) / l, ny / l, Math.sin(a) / l, (ell(a) * (0.74 + rnd() * 0.3) + ny * sink) / l]);
      }
      for (let i = 0; i < 4; i++) { // zakošeni bridovi između vrha i bokova, svaki drukčije dubine
        const a = rnd() * Math.PI * 2, e = ell(a) * 0.76, ny = 0.9 + rnd() * 0.8;
        const l = Math.hypot(1, ny);
        planes.push([Math.cos(a) / l, ny / l, Math.sin(a) / l, (e + ny * H) / l - (0.02 + rnd() * 0.09)]);
      }
      return planes;
    });
    const K = 44; // oštrina bridova (veće = oštrije)
    const [W, Hs] = low ? [Math.round(segs[0] * 0.6), Math.round(segs[1] * 0.6)] : segs;
    const g = new THREE.SphereGeometry(1, W, Hs);
    const p = g.attributes.position, uv = g.attributes.uv;
    const ss = THREE.MathUtils.smoothstep;
    const Htop = blocks[0].top + sink;
    const ratio = new Float64Array(16);
    for (let i = 0; i < p.count; i++) {
      const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i);
      // polumjer u ovom smjeru: najdalji od blokova (unija), svaki blok = najbliža od svojih ploha
      let r = 0, topW = 0, seatW = 0;
      for (let b = 0; b < sets.length; b++) {
        const planes = sets[b];
        // meki minimum udaljenosti do ploha; potenciraju se samo plohe blizu najbliže (ostale su < 1e-4)
        let m = 0;
        for (let j = 0; j < planes.length; j++) {
          const pl = planes[j], q = (ratio[j] = (dx * pl[0] + dy * pl[1] + dz * pl[2]) / pl[3]);
          if (q > m) m = q;
        }
        let s = 0, sTop = 0;
        for (let j = 0; j < planes.length; j++) {
          if (ratio[j] < m * 0.8) continue;
          const v = Math.pow(ratio[j] / m, K);
          s += v;
          if (j === 0) sTop = v;
        }
        const rb = Math.pow(s, -1 / K) / m;
        if (rb > r) { r = rb; topW = sTop / s; seatW = b === 0 ? topW : 0; }
      }
      const side = 1 - topW;
      let x = dx * r, y = dy * r, z = dz * r;
      // krupne neravnine na bokovima; vrhovi ostaju ravni
      const n1 = fbm3(x * 1.9 + seed, y * 1.9, z * 1.9, seed) - 0.5;
      x *= 1 + n1 * 0.2 * side; z *= 1 + n1 * 0.2 * side; y *= 1 + n1 * 0.08 * side;
      // sitne škrape i rupice; pod bočicom je kamen ravan
      const flat = seat ? seatW * (1 - ss(Math.hypot(x, z), seat, seat * 1.8)) : 0;
      const n2 = fbm3(x * 5.5, y * 5.5, z * 5.5, seed + 9) - 0.5, n3 = noise3(x * 15, y * 15, z * 15, seed + 5) - 0.5;
      y += (n2 * 0.06 + n3 * 0.014) * (1 - flat) * (0.45 + 0.55 * side);
      p.setXYZ(i, x, y, z);
      // UV: projekcija odozgo, a bokovi se "razmotaju" prema van (planarna projekcija bi rastegnula
      // teksturu na strmim bokovima)
      const len = Math.hypot(x, z) || 1, down = Htop - y;
      uv.setXY(i, (x + (x / len) * down) * 0.42 + seed * 0.13, (z + (z / len) * down) * 0.42);
    }
    g.computeVertexNormals();
    // Kugla ima šav (prvi i zadnji stupac vrhova su na istom mjestu) i polove: izjednači im normale
    const nrm = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let iy = 0; iy <= Hs; iy++) {
      const i0 = iy * (W + 1), i1 = i0 + W;
      a.fromBufferAttribute(nrm, i0).add(b.fromBufferAttribute(nrm, i1)).normalize();
      nrm.setXYZ(i0, a.x, a.y, a.z); nrm.setXYZ(i1, a.x, a.y, a.z);
    }
    for (const iy of [0, Hs]) {
      a.set(0, 0, 0);
      for (let ix = 0; ix <= W; ix++) a.add(b.fromBufferAttribute(nrm, iy * (W + 1) + ix));
      a.normalize();
      for (let ix = 0; ix <= W; ix++) nrm.setXYZ(iy * (W + 1) + ix, a.x, a.y, a.z);
    }
    const m = new THREE.Mesh(g, stoneMat);
    m.position.y = -sink;
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  const stone = makeStone({
    seed: 3, sink: 0.3, seat: 0.3,
    blocks: [
      { rx: 0.98, rz: 0.78, top: 0.26, sides: 6 },
      { rx: 1.2, rz: 0.9, top: 0.1, sides: 7, lean: [2.6, 0.26], tilt: 0.05 }, // niža stepenica, izdužena ulijevo
    ],
  });
  scene.add(stone);
  await breathe();
  const pebbleA = makeStone({ seed: 21, sink: 0.16, segs: [120, 72], blocks: [{ rx: 0.56, rz: 0.4, top: 0.14, sides: 5, tilt: 0.14 }] });
  pebbleA.position.set(1.5, -0.16, -0.6); pebbleA.rotation.y = 0.8;
  const pebbleB = makeStone({ seed: 42, sink: 0.14, segs: [100, 60], blocks: [{ rx: 0.4, rz: 0.3, top: 0.09, sides: 5, tilt: -0.1 }] });
  pebbleB.position.set(-1.75, -0.14, -0.75); pebbleB.rotation.y = -0.4; // straga lijevo, da ne leži ispod potpisa slike
  scene.add(pebbleA, pebbleB);
  await breathe();

  /* ---------- Obris kamenja na crti mora → polje udaljenosti (za pjenu i plićak) ---------- */
  // Presjek svakog kamena s ravninom mora (y = 0), pa udaljenost svake točke mora od najbližeg ruba
  // (negativna unutar kamena). More po tome crta pjenu uz kamen, krugove i svjetliji plićak.
  function waterline(mesh, n = 56) {
    mesh.updateMatrixWorld();
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index, v = new THREE.Vector3();
    const w = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      w[i * 3] = v.x; w[i * 3 + 1] = v.y; w[i * 3 + 2] = v.z;
    }
    // točke presjeka skupljene po kutu oko središta kamena (obris je zvjezdast, pa je to i redoslijed)
    const sumX = new Float32Array(n), sumZ = new Float32Array(n), cnt = new Uint16Array(n);
    const cx = mesh.position.x, cz = mesh.position.z;
    const edge = (i, j) => {
      const ya = w[i * 3 + 1], yb = w[j * 3 + 1];
      if ((ya > 0) === (yb > 0)) return;
      const t = ya / (ya - yb);
      const x = w[i * 3] + (w[j * 3] - w[i * 3]) * t, z = w[i * 3 + 2] + (w[j * 3 + 2] - w[i * 3 + 2]) * t;
      const k = Math.min(n - 1, Math.floor(((Math.atan2(z - cz, x - cx) + Math.PI) / (Math.PI * 2)) * n));
      sumX[k] += x; sumZ[k] += z; cnt[k]++;
    };
    for (let i = 0; i < idx.count; i += 3) {
      const A = idx.getX(i), B = idx.getX(i + 1), C = idx.getX(i + 2);
      edge(A, B); edge(B, C); edge(C, A);
    }
    const out = [];
    for (let k = 0; k < n; k++) if (cnt[k]) out.push(sumX[k] / cnt[k], sumZ[k] / cnt[k]);
    return out; // [x0, z0, x1, z1, …]
  }
  function shoreField(meshes, N = 128) {
    const polys = meshes.map((m) => waterline(m));
    const data = new Uint16Array(N * N);
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const px = -SHORE_EXT + ((ix + 0.5) / N) * 2 * SHORE_EXT, pz = -SHORE_EXT + ((iz + 0.5) / N) * 2 * SHORE_EXT;
      let best = 9;
      for (const q of polys) {
        let d2 = Infinity, inside = false;
        for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
          const ax = q[j], az = q[j + 1], bx = q[i], bz = q[i + 1];
          const ex = bx - ax, ez = bz - az, wx = px - ax, wz = pz - az;
          const t = Math.min(1, Math.max(0, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1)));
          const qx = wx - ex * t, qz = wz - ez * t;
          d2 = Math.min(d2, qx * qx + qz * qz);
          if ((az > pz) !== (bz > pz) && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
        }
        best = Math.min(best, (inside ? -1 : 1) * Math.sqrt(d2));
      }
      data[iz * N + ix] = THREE.DataUtils.toHalfFloat(best);
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  seaShore.value = shoreField([stone, pebbleA, pebbleB]);
  await breathe();

  // visina vrha kamena ispod bočice
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
  stone.updateMatrixWorld();
  const baseY = ray.intersectObject(stone)[0]?.point.y ?? 0.28;

  /* ---------- Bočica ---------- */
  const bottle = new THREE.Group();
  bottle.position.set(0, baseY - 0.002, 0);
  bottle.rotation.y = 0.3;
  scene.add(bottle);

  const lathe = (path, seg = 128) => new THREE.LatheGeometry(path.getPoints(16), seg);

  // L'ADRIA Rejuvenating Oil, prema slikama u "Ladria pictures/Bocica O nama" (sprijeda, bok, odozgo).
  // Mjere u promjerima tijela d: tijelo visoko ≈ 2,95 d, zaobljeno rame; kromirani prsten 0,6 d širok
  // i 0,46 d visok, s tamnim procjepom na vrhu; bijela kapaljka 0,3 d široka i 0,56 d visoka, okruglog
  // vrha; donjih ≈ 12 % tijela je mutno prozirno staklo bez ulja. Ukupna visina ≈ 0,87.
  const R = 0.11, BODY = 0.65, D = 2 * R;
  const glassPath = new THREE.Path();
  glassPath.moveTo(0, 0); glassPath.lineTo(R - 0.02, 0);
  glassPath.quadraticCurveTo(R, 0, R, 0.02);
  glassPath.lineTo(R, BODY - 0.032);
  glassPath.quadraticCurveTo(R, BODY, R - 0.034, BODY);
  glassPath.lineTo(0.045, BODY); glassPath.lineTo(0.045, BODY + 0.02); glassPath.lineTo(0, BODY + 0.02);

  const fineH = fbmField(256, 16, 4, 5);
  const glassRough = canvasTex(256, (x, y, i) => [0, (0.3 + 0.1 * fineH[i]) * 255, 0], false, 2);
  const glass = new THREE.Mesh(lathe(glassPath), new THREE.MeshPhysicalMaterial({
    color: '#e8f0f1', metalness: 0, roughness: 1, roughnessMap: glassRough, // mutno, satinirano staklo
    transmission: 1, thickness: 0.2, ior: 1.5,
    attenuationColor: new THREE.Color('#9fc9d2'), attenuationDistance: 1.0,
    specularIntensity: 0.5, envMapIntensity: 0.8,
  }));
  glass.castShadow = true;
  bottle.add(glass);

  // ulje: tirkizno-plavo, od mutnog dna (≈ 12 % visine) do ramena, čiji oblik prati
  const OIL0 = BODY * 0.12;
  const oilPath = new THREE.Path();
  oilPath.moveTo(0, OIL0); oilPath.lineTo(R - 0.03, OIL0);
  oilPath.quadraticCurveTo(R - 0.01, OIL0, R - 0.01, OIL0 + 0.02);
  oilPath.lineTo(R - 0.01, BODY - 0.034);
  oilPath.quadraticCurveTo(R - 0.01, BODY - 0.01, R - 0.042, BODY - 0.01);
  oilPath.lineTo(0, BODY - 0.01);
  const oil = new THREE.Mesh(lathe(oilPath, 96), new THREE.MeshStandardMaterial({ color: '#1c7a8b', roughness: 0.5, metalness: 0 }));
  bottle.add(oil);

  // kromirani prsten: ravan valjak 0,6 d × 0,46 d s malo užim rubom na vrhu
  // nebo je svijetlo i jednolično, pa je svijetli krom izgledao kao bijela plastika: tamniji metal
  const chrome = new THREE.MeshStandardMaterial({ color: '#8f989e', metalness: 1, roughness: 0.14, envMapIntensity: 1.2 });
  const CR = 0.3 * D, CTOP = BODY + 0.46 * D;
  const ringPath = new THREE.Path();
  ringPath.moveTo(0, BODY - 0.004); ringPath.lineTo(CR - 0.004, BODY - 0.004);
  ringPath.quadraticCurveTo(CR, BODY - 0.004, CR, BODY + 0.002);
  ringPath.lineTo(CR, CTOP - 0.012); ringPath.lineTo(CR - 0.004, CTOP - 0.01);
  ringPath.lineTo(CR - 0.004, CTOP - 0.003);
  ringPath.quadraticCurveTo(CR - 0.004, CTOP, CR - 0.008, CTOP); ringPath.lineTo(0, CTOP);
  const ring = new THREE.Mesh(lathe(ringPath), chrome);
  ring.castShadow = true;
  bottle.add(ring);
  // tamni procjep na vrhu prstena, oko kapaljke (vidi se na slici odozgo)
  const gap = new THREE.Mesh(new THREE.RingGeometry(0.15 * D + 0.002, CR - 0.009, 64),
    new THREE.MeshStandardMaterial({ color: '#1b2126', roughness: 0.6, metalness: 0.2 }));
  gap.rotation.x = -Math.PI / 2;
  gap.position.y = CTOP + 0.0005;
  bottle.add(gap);

  // bijela mat gumena kapaljka: 0,3 d široka, 0,56 d visoka, okruglog vrha
  const BR = 0.15 * D, BTOP = CTOP + 0.56 * D;
  const bulbPath = new THREE.Path();
  bulbPath.moveTo(0, CTOP - 0.002); bulbPath.lineTo(BR, CTOP - 0.002);
  bulbPath.lineTo(BR, BTOP - BR);
  bulbPath.quadraticCurveTo(BR, BTOP, 0, BTOP);
  const capBump = canvasTex(256, (x, y, i) => { const v = fineH[i] * 255; return [v, v, v]; }, false, 3);
  const bulb = new THREE.Mesh(lathe(bulbPath), new THREE.MeshStandardMaterial({
    color: '#eef0ef', roughness: 0.85, metalness: 0, bumpMap: capBump, bumpScale: 0.4,
  }));
  bulb.castShadow = bulb.receiveShadow = true;
  bottle.add(bulb);

  // tisak na staklu: bijeli, okomit (čita se odozdo prema gore), mjere sa slike sprijeda:
  // "L’ADRIA" ≈ 68 % visine tijela, slova ≈ 0,39 d visoka, malo lijevo od osi; "REJUVENATING OIL"
  // ≈ 47 % visine, slova ≈ 0,1 d, desno uz njega
  const LABEL_ARC = 2.0, LABEL_H = 0.58;
  function labelTexture() {
    const W = 512, H = Math.round((W * LABEL_H) / (R * LABEL_ARC));
    const k = W / (R * LABEL_ARC); // piksela po jedinici svijeta
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = x.strokeStyle = '#f5f7f7';
    x.translate(W / 2, H / 2);
    x.rotate(-Math.PI / 2); // x os ide prema vrhu bočice, y prema desno
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const spaced = (px) => { if ('letterSpacing' in x) x.letterSpacing = `${Math.max(0, px)}px`; };
    // zadana visina slova, a dužina natpisa dobije se razmakom između slova (široki natpis kao na bočici)
    function line(text, font, capH, length, base, shift = 0) {
      const size = (capH * k) / 0.66;
      x.font = `${font.replace('{s}', size.toFixed(1))}`;
      spaced(0);
      const w0 = x.measureText(text).width;
      const s = (length * k - w0) / text.length;
      spaced(s);
      return [() => x.fillText(text, shift * k + Math.max(0, s) / 2, base * k), () => x.strokeText(text, shift * k + Math.max(0, s) / 2, base * k)];
    }
    // natpis je u kadru malen: deblji rez i tanak obrub, da tanki potezi Cormoranta ne nestanu
    const [fillBrand, strokeBrand] = line('L’ADRIA', '600 {s}px "Cormorant", "Cormorant Garamond", Georgia, serif', 0.39 * D, 0.68 * BODY, 0.14 * D);
    x.lineWidth = 3; x.lineJoin = 'round';
    fillBrand(); strokeBrand();
    const [fillSub] = line('REJUVENATING OIL', '600 {s}px Inter, "Helvetica Neue", Arial, sans-serif', 0.1 * D, 0.47 * BODY, 0.29 * D, 0.012);
    fillSub();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    return t;
  }
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.0015, R + 0.0015, LABEL_H, 96, 1, true, -LABEL_ARC / 2, LABEL_ARC),
    new THREE.MeshStandardMaterial({ map: labelTexture(), transparent: true, roughness: 0.6, metalness: 0, depthWrite: false })
  );
  label.position.y = BODY / 2 + 0.005;
  label.rotation.y = -0.3; // okrenut prema kameri
  bottle.add(label);

  /* ---------- Kamera ---------- */
  // Bliže nego prije (natpis je čitljiv), a pogled cilja malo lijevo od bočice: ona stoji desno od
  // sredine, a lijevo ostaje mirna voda za potpis slike.
  const target = new THREE.Vector3();
  const orbit = { radius: 2.95, height: baseY + 0.78, base: 0.1, side: 0.3, lookY: 0.24 };
  const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  function placeCamera(t) {
    // njihanje (period ≈ 24 s) + pomak sa scrollom (oko 17° kroz prolaz sekcije) + prilaz pri ulasku
    const sway = reduceMotion ? 0 : Math.sin(t * 0.26) * 0.1 + (state.scroll - 0.5) * 0.3;
    const a = orbit.base + sway;
    const bob = reduceMotion ? 0 : Math.sin(t * 0.17) * 0.025;
    const r = orbit.radius + (reduceMotion ? 0 : (1 - easeOut(t / 2.4)) * 0.55);
    camera.position.set(Math.sin(a) * r, orbit.height + bob, Math.cos(a) * r);
    target.set(-Math.cos(a) * orbit.side, baseY + orbit.lookY, Math.sin(a) * orbit.side);
    camera.lookAt(target);
  }

  /* ---------- Postprocessing ---------- */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 16, distanceFallOff: 1.0 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  gtao.enabled = !low; // ambient occlusion samo na jačim uređajima
  composer.addPass(gtao);

  composer.addPass(new OutputPass());
  const smaa = new SMAAPass(1, 1);
  composer.addPass(smaa);

  const grain = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 0.028 }, vignette: { value: 0.3 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float time, amount, vignette; varying vec2 vUv;
      float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec4 c = texture2D(tDiffuse, vUv);
        float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        float n = rand(gl_FragCoord.xy + fract(time) * 91.7) - 0.5;
        c.rgb += n * amount * (1.0 - lum * 0.6);
        vec2 q = vUv - 0.5;
        c.rgb *= 1.0 - vignette * smoothstep(0.35, 0.85, length(q * vec2(1.1, 1.0)));
        gl_FragColor = c;
      }`,
  });
  composer.addPass(grain);

  /* ---------- Petlja ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 46 : 32; // uski kadar: šire, da bočica i kamen stanu
    orbit.lookY = w / h < 1 ? 0.1 : 0.24; // uski kadar: pogled niže, pa kamen ne zalazi pod potpis slike
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    if (reduceMotion) frame();
  }
  const clock = new THREE.Clock();
  function frame() {
    if (!ready) return;
    const t = reduceMotion ? 0 : clock.getElapsedTime();
    placeCamera(t);
    seaTime.value = t;
    grain.uniforms.time.value = t;
    composer.render();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  let ready = false;
  resize();

  /* ---------- Priprema: shaderi se prevedu u pozadini, pa tek onda prvi render ---------- */
  await breathe();
  await compileScene(renderer, envScene, camera, composer.renderTarget1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.03).texture;
  pmrem.dispose();
  await breathe();
  await Promise.all([compileScene(renderer, scene, camera, composer.renderTarget1), compilePasses(renderer, composer)]);
  ready = true;
  clock.start(); // prilaz kamere kreće od prve prikazane sličice
  frame();
  const stop = reduceMotion ? () => {} : watchVisibility(canvas, (on) => renderer.setAnimationLoop(on ? frame : null), { rootMargin: '100px 0px' });

  // Za pregled u devtools-ima (threejs-devtools-mcp)
  window.__LADRIA_SHORE__ = { scene, camera, renderer, composer };

  return {
    scene, camera, renderer, composer,
    dispose() {
      stop();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          ['map', 'roughnessMap', 'normalMap', 'bumpMap'].forEach((k) => m[k]?.dispose());
          m.dispose();
        });
      });
      scene.environment?.dispose();
      seaShore.value?.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
