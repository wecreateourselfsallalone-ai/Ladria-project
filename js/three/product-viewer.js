// 3D prikaz proizvoda na stranici proizvoda.
// Povlačenje (mišem ili prstom) okreće model s inercijom; kad miruje, sam se polako vrti.
// Povlačenje gore-dolje mijenja visinu kamere (model ostaje na podu, ne naginje se).
// Uz reduced motion nema automatske vrtnje, ali povlačenje radi.
// Izgled: studijsko okruženje + jedno meko svjetlo + kontaktna sjena (js/three/look.js).

import * as THREE from "three";
import { createModel } from "./products3d.js";
import { setupRenderer, studioEnvironmentAsync, keyLight, contactShadow, compileScene, breathe } from "./look.js";
import { watchVisibility } from "../lib/lazy.js";

// onFirstDrag: poziva se kad korisnik prvi put povuče model (stranica tada sakrije natpis "Povuci za okretanje")
export async function createProductViewer(canvas, product, { env, onFirstDrag = () => {} }) {
  const low = env.quality === "low";
  const reduced = env.reducedMotion;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(env.pixelRatio);
  setupRenderer(renderer, { shadows: !low });

  const scene = new THREE.Scene();
  scene.environment = await studioEnvironmentAsync(renderer);
  scene.environmentIntensity = 0.95;
  await breathe();

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  scene.add(camera);

  const key = keyLight({ intensity: 1.5, dir: [-0.5, 0.9, 0.55], extent: 2.2, shadows: !low, mapSize: 2048 });
  scene.add(key, key.target);

  // Model, skaliran da stane u kadar
  const model = await createModel(product, { low });
  const pivot = new THREE.Group();
  pivot.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  // Stane po visini i po širini dok se okreće. Širina pri okretanju je promjer oko okomite osi kroz
  // središte: najdalji vrh mreže od te osi. (Prije: dijagonala tlocrta, što je za okrugle predmete
  // 41 % previše, pa je teglica zauzimala tek 44 % visine pozornice.)
  model.updateMatrixWorld(true);
  const mid = box.getCenter(new THREE.Vector3());
  const vert = new THREE.Vector3();
  let radius = 0;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      vert.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      radius = Math.max(radius, Math.hypot(vert.x - mid.x, vert.z - mid.z));
    }
  });
  const k = Math.min(2.85 / size.y, 2.65 / (2 * radius || Math.hypot(size.x, size.z)));
  model.scale.multiplyScalar(k);
  const c = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
  model.position.sub(c);
  scene.add(pivot);

  // Predmet stoji na podu: kontaktna sjena točno ispod dna
  const floorY = new THREE.Box3().setFromObject(model).min.y;
  const foot = Math.max(size.x, size.z) * k;
  const shadow = contactShadow({ width: foot, depth: foot * 0.9, opacity: 0.2, catcher: !low });
  shadow.position.y = floorY;
  scene.add(shadow);
  // Pogled cilja malo ispod sredine predmeta: predmet stoji mrvicu više u kadru, pa natpis "Povuci za
  // okretanje" ne dodiruje dno visokih ambalaža (izmjereno: 7–15 px razmaka, vrećica 12 px ispod natpisa).
  const target = new THREE.Vector3(0, -0.16, 0);

  /* ---------- Povlačenje s inercijom ---------- */
  // Ulazak: model se zavrti i inercijom stane na -0.5 rad (natpis prema kupcu); ukupni put = v · 0.94 / (1 - 0.94).
  // Okret krene tek kad je platno već gotovo neprozirno (hold) i model zatim miruje prema kupcu prije
  // samostalne vrtnje. (Izmjereno: prije se 55 % okreta odigralo dok je platno bilo ispod 90 % vidljivosti,
  // a samostalna vrtnja se nadovezala na okret bez stanke.)
  let rotY = reduced ? -0.5 : -0.5 - 0.6, elev = 0.14, velY = reduced ? 0 : (0.6 * (1 - 0.94)) / 0.94, dragging = false, lastX = 0, lastY = 0;
  let hold = reduced ? 0 : 0.3; // s mirovanja prije ulaznog okreta
  let idle = reduced ? 0 : -(hold + 0.9); // samostalna vrtnja: 1,2 s nakon što se ulazni okret smiri
  let camElev = elev, dist = 7.4;
  const onDown = (e) => {
    dragging = true;
    hold = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("is-grabbing");
  };
  let dragged = false;
  const onMove = (e) => {
    if (!dragging) return;
    if (!dragged) {
      dragged = true;
      onFirstDrag();
    }
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.008;
    rotY += velY;
    elev = Math.max(0.02, Math.min(0.6, elev + dy * 0.004));
    idle = 0;
  };
  const onUp = () => {
    dragging = false;
    canvas.classList.remove("is-grabbing");
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  /* ---------- Veličina ---------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    dist = w / h < 0.85 ? 8.8 : 7.4;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  /* ---------- Petlja ---------- */
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!dragging) {
      idle += dt;
      if (hold > 0) hold -= dt;
      else {
        // inercija po vremenu, točan zbroj i kad je sličica duga (prije: brzina × trajanje sličice, pa je
        // ulazni okret uz dugu prvu sličicu stao 2–3° prije cilja)
        const f = Math.pow(0.94, dt * 60);
        rotY += (velY * 0.94 * (1 - f)) / (1 - 0.94);
        velY *= f;
      }
      if (!reduced && idle > 1.2) rotY += dt * 0.35 * Math.min(1, (idle - 1.2) / 1.5);
    }
    pivot.rotation.y = rotY;
    camElev += (elev - camElev) * (1 - Math.exp(-dt * 9));
    camera.position.set(0, target.y + Math.sin(camElev) * dist, Math.cos(camElev) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }
  // Shaderi se prevedu u pozadini, pa prva sličica; sat kreće tek tada (ulazni okret se vidi cijeli)
  await breathe();
  await compileScene(renderer, scene, camera, null);
  camera.position.set(0, target.y + Math.sin(camElev) * dist, Math.cos(camElev) * dist);
  camera.lookAt(target);
  pivot.rotation.y = rotY;
  renderer.render(scene, camera);
  clock.start();
  const stop = watchVisibility(canvas, (on) => renderer.setAnimationLoop(on ? frame : null));

  // Za pregled i mjerenje (threejs-devtools-mcp, _alati/snimanje/preglednik.mjs)
  window.__LADRIA_VIEWER__ = { scene, camera, renderer, pivot };

  return {
    dispose() {
      stop();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          m.map?.dispose();
          m.roughnessMap?.dispose();
          m.dispose();
        });
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
