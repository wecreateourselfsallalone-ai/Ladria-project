// 3D sastojci na stranici O nama: morske alge, kapljica kolagena, kristali soli i grančica
// mediteranskog bilja (s cvijetom primorskog žilja) lebde u vodi među mjehurićima.
// Odabrani sastojak (popis ili prelazak mišem) dođe naprijed; scroll lagano okreće scenu.
// Svaki sastojak lebdi u svom ritmu. Ulaz: svaki naraste kad sam dođe u kadar, jedan po jedan
// (najmanje 0,27 s razmaka), a njegova oznaka se pojavi kad je gotov.
// Klik ili dodir na sastojak u sceni javlja se preko onPick (stranica ga zadrži odabranim).
// Osjećaj vode: kaustike na svim sastojcima, dubinska magla (neodabrani se odmaknu i izblijede),
// snopovi svjetla u pozadini. Svi osim kapljice imaju isti mat-satenski završni sloj (satin()).
// Mobitel: manje objekata i mjehurića, niži pixel ratio. Reduced motion: bez lebdenja i vrtnje.
// Učitavanje: shaderi se prevode u pozadini (scroll ne zapne dok se sekcija priprema).

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { setupRenderer, studioEnvironmentAsync, roughnessNoise, grainNormalTexture, noiseTexture, underwater, compileScene, breathe } from "./look.js";
import { watchVisibility } from "../lib/lazy.js";

// Isti završni sloj za alge, bilje, sol i oblutak: mat-satenska površina s neujednačenom hrapavošću,
// finim zrnom i mekim odsjajem po rubu (sheen). Razlikuju se bojom i oblikom, ne "vrstom plastike".
// (Prije: četiri sastojka, četiri stila materijala.) Kapljica kolagena jedina je sedefasta.
// rough: samo 0.8 (mat) ili 0.5 (glađe): svaka nova vrijednost znači novu teksturu koja se računa na glavnoj niti
function satin(color, { rough = 0.8, sheen = "#DDEFEA", side = THREE.FrontSide, repeat = [2, 2] } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: 0, roughness: 1, roughnessMap: roughnessNoise(rough, 0.14, repeat),
    normalMap: grainNormalTexture(repeat.map((r) => r * 6)), normalScale: new THREE.Vector2(0.1, 0.1),
    sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(sheen), side,
  });
}

/* ---------- Pomoćne teksture ---------- */
function bubbleTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 10, 32, 32, 31);
  g.addColorStop(0, "rgba(233,240,241,0.05)");
  g.addColorStop(0.75, "rgba(233,240,241,0.35)");
  g.addColorStop(0.92, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(23, 22, 5, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Stabilni "slučajni" brojevi (isti raspored svaki put)
function rng(seed) {
  return () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
}

/* ---------- 1. Morske alge: trake koje se njišu (savijanje u vertex shaderu) ---------- */
function makeAlgae(low, time) {
  const g = new THREE.Group();
  const rnd = rng(7);
  const colors = ["#3E8C79", "#2F6F7E", "#5E9A6A", "#4F8F9C", "#6FA36A"];
  const count = low ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const h = 1.9 + rnd() * 0.9;
    const lean = (rnd() - 0.5) * 0.5;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const y = (k / 8) * h;
      pts.push(new THREE.Vector3(Math.sin(y * 2.4 + i) * 0.14 + lean * y * 0.4, y, Math.cos(y * 1.8 + i) * 0.05));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 32 : 56, 0.07, 6);
    const phase = { value: rnd() * 6.28 };
    // mat kao mokar list, ne sjajna plastika
    const mat = satin(colors[i % colors.length], { rough: 0.8, side: THREE.DoubleSide, repeat: [1, 6] });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.uniforms.uPhase = phase;
      sh.vertexShader = "uniform float uTime;\nuniform float uPhase;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float k = max(position.y, 0.0);
        transformed.x += sin(uTime * 1.3 + position.y * 2.2 + uPhase) * 0.09 * k;
        transformed.z += cos(uTime * 1.1 + position.y * 1.7 + uPhase) * 0.05 * k;`
      );
    };
    mat.customProgramCacheKey = () => "ladria-algae";
    const strand = new THREE.Mesh(geo, mat);
    strand.scale.set(2.3, 1, 0.55); // spljoštena cijev = vrpca
    strand.rotation.y = (i / count) * Math.PI + rnd() * 0.4;
    strand.position.x = (rnd() - 0.5) * 0.35;
    g.add(strand);
  }
  const pebble = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, low ? 16 : 28, low ? 12 : 20),
    satin("#D8C7AE")
  );
  pebble.scale.set(1.25, 0.45, 1);
  g.add(pebble);
  g.position.y = -1.05;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

/* ---------- 2. Morski kolagen: sedefasta kapljica s malim kapljicama oko nje ---------- */
function makeCollagen(low) {
  const g = new THREE.Group();
  const pts = [];
  const n = low ? 28 : 48;
  for (let i = 0; i <= n; i++) {
    const t = Math.PI - (i / n) * Math.PI; // od dna prema vrhu
    const r = 0.72 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.3);
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), 1.05 * Math.cos(t)));
  }
  const mat = new THREE.MeshPhysicalMaterial({
    // Biserno-satenski, ne lakirano: blagi clearcoat; irizacija dovoljno jaka da se čita kao sedef
    // (uz slabu je kapljica izgledala kao bež jaje)
    color: "#F7E8E0", roughness: 0.3, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35,
    iridescence: 0.85, iridescenceIOR: 1.5, iridescenceThicknessRange: [220, 620], sheen: 0.55, sheenColor: new THREE.Color("#F0BFC2"),
  });
  const drop = new THREE.Mesh(new THREE.LatheGeometry(pts, low ? 32 : 64), mat);
  drop.rotation.z = 0.12;
  g.add(drop);
  const small = new THREE.SphereGeometry(1, low ? 14 : 24, low ? 10 : 18);
  const orbit = new THREE.Group();
  [[0.95, 0.5, 0.2, 0.13], [-0.85, -0.35, 0.3, 0.09], [0.55, -0.85, -0.3, 0.07]].forEach(([x, y, z, s]) => {
    const m = new THREE.Mesh(small, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    orbit.add(m);
  });
  g.add(orbit);
  g.userData.orbit = orbit;
  return g;
}

/* ---------- 3. Kristali soli: skupina mutnih kristala sa zaobljenim rubovima ---------- */
function makeSalt(low) {
  const g = new THREE.Group();
  const rnd = rng(19);
  // Morska sol je mutna i zrnata, ne staklena: isti satenski sloj kao ostali sastojci, samo malo glađi
  // (kristal). Neprozirna: uz prozirnost su se kocke crtale jedna kroz drugu.
  const mat = satin("#EDF2F0", { rough: 0.5, sheen: "#FFFFFF", repeat: [1, 1] });
  const box = new RoundedBoxGeometry(1, 1, 1, low ? 2 : 3, 0.07);
  const count = low ? 5 : 8;
  for (let i = 0; i < count; i++) {
    const s = i === 0 ? 0.75 : 0.28 + rnd() * 0.35;
    const cube = new THREE.Mesh(box, mat);
    cube.scale.setScalar(s);
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : 0.45 + rnd() * 0.35;
    cube.position.set(Math.cos(a) * d, (rnd() - 0.5) * 0.8, Math.sin(a) * d * 0.6);
    cube.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(cube);
  }
  return g;
}

/* ---------- 4. Mediteransko bilje: grančica s listovima i cvijetom primorskog žilja ---------- */
function makeHerb(low) {
  const g = new THREE.Group();
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0.08, -0.4, 0.02), new THREE.Vector3(-0.04, 0.4, 0), new THREE.Vector3(0.06, 1.05, 0),
  ]);
  const stemMat = satin("#6E7F4E", { repeat: [1, 4] });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, low ? 24 : 40, 0.028, 6), stemMat));

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.2, 0.32, 0, 0.78);
  leafShape.quadraticCurveTo(-0.2, 0.32, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: low ? 6 : 12 });
  // listovi: hladnija zelena, bliže algama (prije žućkasto-maslinasta, plosnata)
  const leafMats = [
    satin("#7D9860", { side: THREE.DoubleSide }),
    satin("#97AE7C", { side: THREE.DoubleSide }),
  ];
  const pairs = low ? 4 : 6;
  for (let i = 0; i < pairs; i++) {
    const t = 0.1 + (i / pairs) * 0.72;
    const p = stemCurve.getPoint(t);
    const s = 1 - t * 0.55;
    [-1, 1].forEach((side) => {
      const leaf = new THREE.Mesh(leafGeo, leafMats[(i + (side > 0 ? 1 : 0)) % 2]);
      leaf.position.copy(p);
      leaf.rotation.set(0.25 * side, i * 0.9, -side * 0.95);
      leaf.scale.setScalar(s);
      g.add(leaf);
    });
  }

  // Cvijet: šest bijelih latica i žuta kruna
  const flower = new THREE.Group();
  const petalMat = satin("#F7F3EC", { sheen: "#FFFFFF", side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const petal = new THREE.Mesh(leafGeo, petalMat);
    // Latica u ravnini cvijeta, lagano podignuta prema gledatelju
    petal.rotation.set(0, 0, (i / 6) * Math.PI * 2);
    petal.rotateX(0.35);
    petal.scale.set(0.7, 0.5, 0.7);
    flower.add(petal);
  }
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.12, 0.18, low ? 10 : 18, 1, true),
    satin("#E7C66A", { side: THREE.DoubleSide })
  );
  crown.rotation.x = Math.PI / 2;
  crown.position.z = 0.06;
  flower.add(crown);
  flower.position.copy(stemCurve.getPoint(1));
  flower.rotation.x = -0.25;
  g.add(flower);
  return g;
}

/* ---------- Scena ---------- */
export async function createIngredientsScene(canvas, { env, labels = [], onHover = () => {}, onPick = () => {} }) {
  const low = env.quality === "low";
  const reduced = env.reducedMotion;

  // zaglađivanje rubova i na mobitelu: platno je malo, a bez njega su sastojci nazubljeni
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(env.pixelRatio);
  setupRenderer(renderer, { shadows: false });

  // Podvodno "studijsko" okruženje: svijetla površina gore, tirkiz na horizontu, tamna dubina dolje
  const scene = new THREE.Scene();
  scene.environment = await studioEnvironmentAsync(renderer, { sky: "#E4F2F1", horizon: "#6FA5AD", floor: "#0E1E2B", softbox: 1.8 });
  scene.environmentIntensity = 0.9;
  await breathe();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, 9);

  // Svjetlo odozgo kao kroz površinu mora + slabiji hladni rub; okruženje radi ostalo
  scene.add(new THREE.HemisphereLight(0xdff3f5, 0x0e1e2b, 0.35));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.7);
  sun.position.set(1.5, 6, 4);
  const rim = new THREE.DirectionalLight(0x7fc3cc, 0.9);
  rim.position.set(-4, -2, -3);
  scene.add(sun, rim);

  const time = { value: 0 };
  const root = new THREE.Group();
  scene.add(root);

  // Raspored u dva stupca, desni malo razmaknutiji po visini: oznaka gornjeg sastojka (ispod njega)
  // nikad ne dodiruje donji, ni kad je jedan od njih povećan. Svaki je skaliran na sličnu visinu.
  const makers = [() => makeAlgae(low, time), () => makeCollagen(low), () => makeSalt(low), () => makeHerb(low)];
  const layout = [[-1.45, 1.0, 0], [1.5, 1.2, -0.3], [-1.3, -1.25, 0.2], [1.4, -1.3, 0]];
  // Svaki lebdi u svom ritmu: [brzina, visina] (prije svi 0.8 i 0.12: gibali su se kao jedan)
  const rhythm = [[0.8, 0.12], [0.61, 0.15], [0.93, 0.09], [0.71, 0.13]];
  const SIZE = 1.45;
  const items = [];
  for (let i = 0; i < makers.length; i++) {
    const inner = makers[i]();
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    inner.scale.multiplyScalar(SIZE / Math.max(size.x, size.y));
    const c = new THREE.Box3().setFromObject(inner).getCenter(new THREE.Vector3());
    inner.position.sub(c);
    const spin = new THREE.Group();
    spin.add(inner);
    const holder = new THREE.Group();
    holder.add(spin);
    holder.position.set(...layout[i]);
    holder.userData = { base: holder.position.clone(), phase: i * 1.7, scale: 1, z: 0, spin, inner };
    root.add(holder);
    items.push(holder);
    await breathe(); // gradnja sastojka po sastojka: scroll ne zapne dok se sekcija priprema
  }

  // Osjećaj vode: svi sastojci dobiju kaustike odozgo i dubinsku maglu u boji vode iza njih.
  // Magla počinje tik iza ravnine sastojaka (granice prate kameru, vidi resize): u mirovanju je jedva
  // ima, a kad je jedan sastojak odabran, ostali se odmaknu u dubinu i izblijede u vodu.
  const water = { uTime: time, uWaterFog: { value: new THREE.Color("#2B5E6B") }, uWaterNear: { value: 8.6 }, uWaterFar: { value: 13 } };
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh || seen.has(o.material)) return;
    seen.add(o.material);
    underwater(o.material, water, { caustics: 0.7, scale: 1.5 });
  });

  await breathe();
  // Snopovi svjetla s površine, daleko iza sastojaka: mekani, polako se prelijevaju, blijede prema
  // dnu i rubovima pozornice (nema vidljivog ruba plohe).
  const shafts = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 11),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: time, uNoise: { value: noiseTexture(256) }, uColor: { value: new THREE.Color("#CDEBE6") } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec2 vNdc;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vNdc = gl_Position.xy / gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        varying vec2 vNdc;
        void main() {
          float sx = vUv.x + (vUv.y - 0.5) * 0.28; // nagnuti, kao da sunce nije u zenitu
          float n = texture2D(uNoise, vec2(sx * 1.3, uTime * 0.011)).r * 0.65
                  + texture2D(uNoise, vec2(sx * 4.1 + 0.3, uTime * 0.019 + 0.5)).r * 0.35;
          float beam = smoothstep(0.46, 0.8, n);
          float fall = smoothstep(-0.9, 0.9, vNdc.y); // jače pri vrhu
          float edge = 1.0 - smoothstep(0.4, 0.97, length(vNdc)); // do ruba platna potpuno nestanu
          gl_FragColor = vec4(uColor, beam * fall * edge * 0.26);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  shafts.position.z = -4.5;
  shafts.renderOrder = -2;
  scene.add(shafts);

  // Mjehurići u dva sloja: sitni među sastojcima i nekoliko krupnih, blijedih, daleko iza njih.
  // Krupni daju dubinu (prije su svi bili iste veličine i čitali se kao točkice).
  const r = rng(3);
  const bubbleTex = bubbleTexture();
  function makeBubbles(count, size, opacity, zFrom, zTo, speedFrom, speedTo) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 8;
      pos[i * 3 + 1] = (r() - 0.5) * 6.4;
      pos[i * 3 + 2] = zFrom + r() * (zTo - zFrom);
      speed[i] = speedFrom + r() * (speedTo - speedFrom);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: bubbleTex, transparent: true, depthWrite: false, opacity, sizeAttenuation: true }));
    scene.add(points);
    return { geo, speed, count };
  }
  const bubbleLayers = [
    makeBubbles(Math.round(120 * env.detail), 0.09, 0.75, -2.5, 1, 0.15, 0.6),
    makeBubbles(Math.round(16 * env.detail), 0.34, 0.2, -6, -2.5, 0.08, 0.22),
  ];

  /* ---------- Odabir: izvana (popis) ili prelaskom mišem ---------- */
  let active = -1;
  let hovered = -1;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = { x: 0, y: 0 };
  // koji je sastojak pod pokazivačem (-1 = nijedan)
  const itemAt = (e) => {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(items, true)[0];
    if (!hit) return -1;
    let o = hit.object;
    while (o && !items.includes(o)) o = o.parent;
    return items.indexOf(o);
  };
  const onMove = (e) => {
    const idx = itemAt(e);
    pointer.x = ndc.x;
    pointer.y = ndc.y;
    if (idx !== hovered) {
      hovered = idx;
      canvas.style.cursor = idx >= 0 ? "pointer" : "";
      onHover(idx);
    }
  };
  const onLeave = () => {
    pointer.x = pointer.y = 0;
    if (hovered !== -1) {
      hovered = -1;
      canvas.style.cursor = "";
      onHover(-1);
    }
  };
  // Klik ili dodir: na dodirnom zaslonu nema prelaska pokazivačem, pa se sastojak u sceni inače
  // nije mogao odabrati (izmjereno na 390×844: dodir na kapljicu nije radio ništa).
  const onClick = (e) => onPick(itemAt(e), e.pointerType === "mouse");
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);

  /* ---------- Veličina ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Uski kadar: kamera se odmakne da sve stane po širini
    camera.position.z = camera.aspect < 1.05 ? 9 * (1.05 / camera.aspect) * 0.92 : 9;
    camera.updateProjectionMatrix();
    // dubinska magla počinje tik iza ravnine sastojaka, ma koliko kamera bila odmaknuta
    water.uWaterNear.value = camera.position.z - 0.4;
    water.uWaterFar.value = camera.position.z + 4;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  /* ---------- Petlja ---------- */
  // scroll: položaj sekcije u prozoru (0–1)
  const state = { scroll: 0.5 };
  const clock = new THREE.Clock();
  const v = new THREE.Vector3();
  // Ulaz: sastojak krene kad mu središte dođe u kadar (između 4 % i 82 % visine prozora), najranije
  // 0,27 s nakon prethodnog; traje 0,9 s. (Prije je svih četvero krenulo čim je vrh pozornice ušao u
  // kadar: pri sporom scrollu donji red je narastao dok je još bio ispod ruba ekrana.)
  const ENTER_GAP = 0.27, ENTER_TIME = 0.9;
  let lastEnter = -Infinity, entering = !reduced;
  if (reduced) labels.forEach((l) => l.classList.add("is-in"));
  const backOut = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2); // blago prebaci pa se smiri
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = reduced ? 0 : clock.elapsedTime;
    time.value = t;
    // ublažavanje po vremenu, ne po sličici: isto na 60 i 144 Hz
    const kSlow = 1 - Math.exp(-dt * 3.6), kFast = 1 - Math.exp(-dt * 6.5);

    // Cijela scena: lagano prati miš i scroll
    root.rotation.y += ((reduced ? 0 : (state.scroll - 0.5) * 0.7) + pointer.x * 0.18 - root.rotation.y) * kSlow;
    root.rotation.x += (-pointer.y * 0.1 - root.rotation.x) * kSlow;

    // Odabrani sastojak iz donjeg reda podigne se prema sredini, a gornji red mu se makne uvis.
    // (Izmjereno: povećano bilje izlazilo je 25–32 px preko donjeg ruba platna, a oznake soli i bilja
    // sjedale su na vlastiti sastojak jer ispod njega više nije bilo mjesta.)
    const lowActive = active >= 0 && items[active].userData.base.y < 0;
    const view = entering ? canvas.getBoundingClientRect() : null;
    entering = false;

    items.forEach((it, i) => {
      const u = it.userData;
      const on = active === i;
      u.lift = (u.lift ?? 0) + ((lowActive ? (on ? 0.55 : u.base.y > 0 ? 0.7 : 0) : 0) - (u.lift ?? 0)) * kFast;
      const target = active < 0 ? 1 : on ? 1.22 : 0.84;
      // opruga (blago prebaci pa se smiri) za veličinu, mekano približavanje za dubinu
      u.vs = (u.vs ?? 0) + ((target - u.scale) * 90 - (u.vs ?? 0) * 13) * dt;
      u.scale += reduced ? (target - u.scale) : u.vs * dt;
      // odabrani dođe naprijed, ostali se odmaknu u dubinu (magla ih ondje izblijedi)
      u.z += ((on ? 1.2 : active >= 0 ? -1.3 : 0) - u.z) * kFast;
      // ulazak: sastojak naraste i podigne se na svoje mjesto kad dođe u kadar
      if (view && u.enterAt == null) {
        entering = true;
        v.copy(u.base).applyMatrix4(root.matrixWorld).project(camera);
        const sy = view.top + (-v.y * 0.5 + 0.5) * view.height;
        if (sy > innerHeight * 0.04 && sy < innerHeight * 0.82 && t >= lastEnter + ENTER_GAP) u.enterAt = lastEnter = t;
      }
      const k = reduced ? 1 : u.enterAt == null ? 0 : Math.min(1, (t - u.enterAt) / ENTER_TIME);
      u.enter = k; // za mjerenje
      if (k >= 0.85 && !u.tagIn) {
        u.tagIn = true;
        labels[i]?.classList.add("is-in");
      }
      const grow = k >= 1 ? 1 : Math.max(0.0001, backOut(k));
      it.scale.setScalar(u.scale * grow);
      // blaga paralaksa pri scrollu (jača je pomicala stupce jedan u drugi)
      const par = reduced ? 0 : (state.scroll - 0.5) * (i % 2 ? 0.3 : -0.2);
      const [speed, height] = rhythm[i];
      // odabrani se uz to vodoravno primakne sredini: povećan je inače izlazio preko bočnog ruba platna
      const pull = 1 - 0.22 * Math.max(0, u.z) / 1.2;
      it.position.set(
        u.base.x * pull + Math.sin(t * speed * 0.55 + u.phase * 1.3) * 0.035,
        u.base.y + u.lift + Math.sin(t * speed + u.phase) * height + par - (1 - k) * (1 - k) * 0.7,
        u.base.z + u.z
      );
      if (!reduced) {
        if (i === 1) {
          u.spin.rotation.y += dt * 0.4;
          u.inner.userData.orbit && (u.inner.userData.orbit.rotation.y += dt * 0.6);
        }
        if (i === 2) u.spin.rotation.y += dt * 0.25;
        if (i === 3) u.spin.rotation.z = Math.sin(t * 0.9) * 0.08;
      }

      // Oznaka (HTML) prati sastojak
      const label = labels[i];
      if (label) {
        v.set(0, -0.9 * u.scale, 0).add(it.position).applyMatrix4(root.matrixWorld).project(camera);
        // Ograniči na kadar: oznaka nikad ne smije izaći iz scene (inače vodoravni scroll)
        const cw = canvas.clientWidth, ch = canvas.clientHeight;
        const x = Math.min(cw - 60, Math.max(60, (v.x * 0.5 + 0.5) * cw)) || 0;
        const y = Math.min(ch - 30, Math.max(0, (-v.y * 0.5 + 0.5) * ch)) || 0;
        label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, 0)`;
      }
    });

    if (!reduced) {
      for (const layer of bubbleLayers) {
        const p = layer.geo.attributes.position;
        for (let i = 0; i < layer.count; i++) {
          let y = p.getY(i) + layer.speed[i] * dt;
          if (y > 3.2) y = -3.2;
          p.setY(i, y);
          p.setX(i, p.getX(i) + Math.sin(t * 2 + i) * 0.0015);
        }
        p.needsUpdate = true;
      }
    }

    renderer.render(scene, camera);
  }
  // Shaderi se prevedu u pozadini; petlja kreće tek kad su gotovi
  await breathe();
  await compileScene(renderer, scene, camera, null);
  const stop = watchVisibility(canvas, (on) => renderer.setAnimationLoop(on ? frame : null), { rootMargin: "100px 0px" });

  // Za pregled i mjerenje (threejs-devtools-mcp, _alati/snimanje/sastojci.mjs)
  window.__LADRIA_INGR__ = { scene, camera, renderer, root, items, state };

  return {
    state,
    setActive(i) {
      active = i;
    },
    dispose() {
      stop();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
