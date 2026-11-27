// Sitne interakcije: magnetni gumbi, beskonačne trake (marquee), 3D nagib kartica.

/* ---------- Magnetni gumbi: [data-magnetic] ---------- */
export function initMagnetic({ gsap, env }) {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine || env.reducedMotion) return;
  const bound = new WeakSet();

  document.addEventListener("pointerover", (e) => {
    const el = e.target.closest("[data-magnetic]");
    if (!el || bound.has(el)) return;
    bound.add(el);
    const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
    const strength = Number(el.dataset.magnetic) || 0.35;
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect();
      xTo((ev.clientX - (r.left + r.width / 2)) * strength);
      yTo((ev.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener("pointerleave", () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1, 0.4)" });
    });
  });
}

/* ---------- Marquee: [data-marquee] > .marquee-track ----------
   Brzina u px/s (data-speed), ubrzava se s brzinom scrolla, pauza na hover. */
export function initMarquees({ gsap, env, lenis }, root = document) {
  root.querySelectorAll("[data-marquee]").forEach((el) => {
    const track = el.querySelector(".marquee-track");
    if (!track || track.dataset.ready) return;
    track.dataset.ready = "1";
    const original = track.innerHTML;
    const speed = Number(el.dataset.speed) || 50;
    const dir = el.dataset.direction === "right" ? 1 : -1;

    // Dupliciraj sadržaj dok ne bude barem 2x širi od trake
    const fill = () => {
      track.innerHTML = original;
      const unit = track.scrollWidth;
      const copies = Math.max(2, Math.ceil((el.clientWidth * 2) / Math.max(unit, 1)) + 1);
      track.innerHTML = original.repeat(copies);
      return unit;
    };
    let unit = fill();
    if (env.reducedMotion) return;

    let x = 0;
    let hover = false;
    let boost = 0;
    el.addEventListener("pointerenter", () => (hover = true));
    el.addEventListener("pointerleave", () => (hover = false));
    window.addEventListener("resize", () => (unit = fill()));

    gsap.ticker.add((time, delta) => {
      const v = lenis ? Math.abs(lenis.velocity) : 0;
      boost += (Math.min(v, 60) * 0.12 - boost) * 0.1;
      const factor = hover ? 0.15 : 1 + boost;
      x += dir * speed * factor * (delta / 1000);
      if (x <= -unit) x += unit;
      if (x > 0) x -= unit;
      track.style.transform = `translate3d(${x}px,0,0)`;
    });
  });
}

/* ---------- 3D nagib: [data-tilt] (Vanilla-Tilt) ---------- */
let VanillaTilt = null;
export async function initTilt({ env }, root = document) {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine || env.reducedMotion || env.quality === "low") return;
  const els = [...root.querySelectorAll("[data-tilt]")].filter((el) => !el.vanillaTilt);
  if (!els.length) return;
  VanillaTilt ??= (await import("vanilla-tilt")).default;
  VanillaTilt.init(els, {
    max: 7,
    speed: 700,
    perspective: 900,
    scale: 1.02,
    glare: true,
    "max-glare": 0.22,
    gyroscope: false,
  });
}
