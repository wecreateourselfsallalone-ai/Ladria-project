import Lenis from "lenis";

// Glatki scroll (Lenis) povezan s GSAP tickerom i ScrollTriggerom.
// Uz prefers-reduced-motion vraća null i ostaje nativni scroll.
export function initSmooth({ gsap, ScrollTrigger, env }) {
  if (env.reducedMotion) return null;
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  // Nakon zastoja dužeg od 0,5 s animacije nastavljaju gdje su stale, umjesto da preskoče na kraj
  // (prije je bilo lagSmoothing(0): ulazne animacije su nakon gradnje 3D scene samo "iskočile").
  gsap.ticker.lagSmoothing(500, 33);
  return lenis;
}

/** Zaključava scroll dok je otvorena ladica ili izbornik. Brojač dopušta više slojeva. */
let locks = 0;
export function lockScroll(lenis, on) {
  locks = Math.max(0, locks + (on ? 1 : -1));
  const locked = locks > 0;
  document.documentElement.classList.toggle("is-locked", locked);
  locked ? lenis?.stop() : lenis?.start();
}
