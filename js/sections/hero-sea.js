// Hero naslovnice: Three.js more + scroll "zaron".
// Pin traje ~2,6 ekrana (mobitel 2): tekst nestaje, bočica uroni, kamera polako prolazi kroz
// površinu, bočica tone okrećući se, pojavljuje se podvodna poruka. Bez WebGL-a ostaje CSS pozadina mora.
//
// Raspored po scrollu (state.dive 0–1; iste granice koristi js/three/sea-scene.js):
//   0–0.20 prilaz, tekst nestaje · 0.22–0.36 uron · 0.34–0.50 prolaz kroz površinu
//   0.50–0.66 tonuće i okret · 0.66–0.86 poruka i oznake · 0.88–1 prijelaz u sljedeću sekciju

export async function init(el, { gsap, ScrollTrigger, env }) {
  const reduced = env.reducedMotion;
  const canvas = el.querySelector("[data-hero-canvas]");
  const copy = el.querySelector(".hero-copy");
  const deep = el.querySelector(".hero-deep");
  const hint = el.querySelector(".hero-hint");
  const state = { dive: 0, pointer: { x: 0, y: 0 }, pointerActive: false };

  /* ---------- Prijelaz u sljedeću sekciju ---------- */
  // Sekcija iza herouja počinje bojom dna herouja i gradijentom prelazi u krem (css: .ticker--seam).
  // Sa zaronom je to boja dubine; bez zarona (reduced motion) boja mora gledanog odozgo.
  const seam = el.querySelector(".hero-seam");
  const next = el.nextElementSibling;
  if (next) {
    next.classList.add("ticker--seam");
    if (reduced) next.style.setProperty("--seam", "#6A8081");
  }
  const cleanups = [];

  /* ---------- Rotator "NOVO" poruka ---------- */
  const items = [...el.querySelectorAll(".rotator-item")];
  if (items.length > 1 && !reduced) {
    let i = 0;
    gsap.set(items.slice(1), { yPercent: 100, autoAlpha: 0 });
    const id = setInterval(() => {
      const cur = items[i];
      i = (i + 1) % items.length;
      gsap.to(cur, { yPercent: -100, autoAlpha: 0, duration: 0.6, ease: "power3.in" });
      gsap.fromTo(items[i], { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: "power3.out", delay: 0.25 });
    }, 2800);
    cleanups.push(() => clearInterval(id));
  }

  /* ---------- Miš ---------- */
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    state.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    state.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    state.pointerActive = true;
  };
  const onLeave = () => (state.pointerActive = false);
  if (!reduced) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    });
  }

  /* ---------- Scroll zaron ---------- */
  if (!reduced) {
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: el,
        start: "top top",
        end: () => "+=" + window.innerHeight * (env.isMobile ? 2 : 2.6),
        pin: true,
        scrub: 0.7, // Lenis već ublažava scroll; uz 1 s je kraj zarona kasnio za izlaskom iz pina
        invalidateOnRefresh: true,
        onUpdate: () => {
          // Header postaje svijetao kad smo pod vodom
          el.dataset.headerTheme = state.dive > 0.43 ? "dark" : "light";
        },
      },
    });
    tl.to(state, { dive: 1, duration: 1 }, 0)
      .to(hint, { autoAlpha: 0, duration: 0.05 }, 0)
      // tekst nestane prije nego se bočica digne u njegov prostor (na mobitelu je išla u gumbe)
      .to(copy, { autoAlpha: 0, y: -80, duration: 0.13, ease: "power2.in" }, 0.03)
      .to(el.querySelector(".hero-fallback"), { "--under": 1, duration: 0.14 }, 0.36)
      // poruka dolazi kad je bočica završila okret i gleda natpisom prema kameri
      .fromTo(deep, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.16, ease: "power2.out" }, 0.66)
      .fromTo(deep.querySelectorAll(".deep-chip"), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, stagger: 0.025, duration: 0.1 }, 0.76)
      // dno kadra se pred sam kraj zarona stopi u boju dubine (nastavlja se u sljedeću sekciju)
      .fromTo(seam, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, 0.88);
    cleanups.push(() => tl.scrollTrigger?.kill());
  }

  /* ---------- 3D scena ---------- */
  // Scena se gradi i shaderi prevode u pozadini (glavna nit ostaje slobodna za animaciju naslova);
  // createSeaScene se vrati tek kad je prva sličica nacrtana, pa pretapanje kreće s gotovom slikom.
  try {
    const { createSeaScene } = await import("../three/sea-scene.js");
    const scene = await createSeaScene(canvas, { env, state });
    cleanups.push(() => scene.dispose());
    el.classList.add("is-3d");
    if (!reduced) gsap.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.4, ease: "power2.out" });
  } catch (err) {
    console.warn("[L'ADRIA] WebGL more nije dostupno, ostaje CSS pozadina.", err);
    el.classList.add("is-flat");
  }

  return () => cleanups.forEach((fn) => fn());
}
