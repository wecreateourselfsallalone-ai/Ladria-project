// O nama: jutarnja obala u 3D-u (lazy). Bez WebGL-a ostaje gradijent iz CSS-a.
// Scroll kroz sekciju lagano pomiče kameru oko bočice (state.scroll 0–1), pa se vidi da je scena
// prostor, a ne fotografija.

export async function init(el, { ScrollTrigger, env }) {
  const canvas = el.querySelector("[data-shore-canvas]");
  const state = { scroll: 0.5 };
  let shore = null, trigger = null;
  try {
    const { createShoreScene } = await import("../three/shore-scene.js");
    shore = await createShoreScene(canvas, { env, state });
    el.classList.add("is-3d");
    if (!env.reducedMotion) {
      trigger = ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => (state.scroll = self.progress),
      });
    }
  } catch (err) {
    console.warn("[L'ADRIA] 3D obala nije dostupna, ostaje slika u boji.", err);
  }
  return () => {
    trigger?.kill();
    shore?.dispose();
  };
}
