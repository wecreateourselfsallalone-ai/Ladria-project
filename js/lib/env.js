// Podaci o uređaju koje koriste sve sekcije, posebno 3D scene.
// Pravilo: svaka 3D scena čita env.quality i env.reducedMotion
// umjesto da sama provjerava širinu ekrana.

const mqMobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

// Slabiji uređaji (malo RAM-a ili jezgri) dobivaju mobilne postavke i na desktopu.
const lowPower =
  (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
  (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

export const env = {
  get isMobile() {
    return mqMobile.matches;
  },

  get reducedMotion() {
    return mqReduced.matches;
  },

  /** "low" za mobitele i slabije uređaje, inače "high". */
  get quality() {
    return mqMobile.matches || lowPower ? "low" : "high";
  },

  /** Gornja granica pixel ratija za WebGL renderer. */
  get pixelRatio() {
    const cap = this.quality === "low" ? 1.25 : 2;
    return Math.min(window.devicePixelRatio || 1, cap);
  },

  /** Množitelj broja objekata u sceni (npr. Math.round(16 * env.detail)). */
  get detail() {
    return this.quality === "low" ? 0.45 : 1;
  },

  /** Poziva cb kad se promijeni mobilni prikaz ili postavka reduced motion. */
  onChange(cb) {
    mqMobile.addEventListener("change", cb);
    mqReduced.addEventListener("change", cb);
    return () => {
      mqMobile.removeEventListener("change", cb);
      mqReduced.removeEventListener("change", cb);
    };
  },
};
