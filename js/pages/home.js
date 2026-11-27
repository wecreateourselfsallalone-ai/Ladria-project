// Naslovnica: "zaron" boja pozadine, horizontalne prilike, paralaksa bestsellera,
// linija rutine, crtanje ikona vrijednosti i članci.

import { byId } from "../data/products.js";
import { ARTICLES, formatDate } from "../data/blog.js";
import { productCard } from "../ui/card.js";
import { packshot } from "../ui/packshot.js";
import { cover } from "../ui/cover.js";
import { icon } from "../ui/icons.js";
import { initTilt } from "../core/interactions.js";
import { initDepth } from "../core/depth.js";

export function init(ctx) {
  const { gsap, env } = ctx;
  const reduced = env.reducedMotion;
  const desktop = window.matchMedia("(min-width: 900px)").matches;

  renderContent();
  initTilt(ctx);

  /* ---------- 1. Dubina: pozadina tone od krem prema tamnoplavoj (core/depth.js) ---------- */
  initDepth(ctx);

  /* ---------- 2. Najbolje prilike: horizontalni scroll ---------- */
  const deals = document.querySelector(".deals");
  const track = deals.querySelector("[data-deals-track]");
  const viewport = deals.querySelector("[data-deals-viewport]");
  const bar = deals.querySelector("[data-deals-progress]");
  // Koliko traka mora putovati: širina trake minus vidljivi dio (bez lijevog odmaka viewporta)
  const distance = () => {
    const padLeft = parseFloat(getComputedStyle(viewport).paddingLeft) || 0;
    return Math.max(0, track.scrollWidth - (viewport.clientWidth - padLeft));
  };

  if (desktop && !reduced) {
    gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: deals,
        start: "top top",
        end: () => "+=" + distance(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
      },
    });
    gsap.from(track.children, {
      y: 80, autoAlpha: 0, duration: 1, ease: "power3.out", stagger: 0.07,
      scrollTrigger: { trigger: deals, start: "top 70%", once: true },
    });
  } else {
    deals.classList.add("deals--swipe");
    viewport.addEventListener("scroll", () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      bar.style.transform = `scaleX(${max ? viewport.scrollLeft / max : 0})`;
    }, { passive: true });
  }

  if (reduced) return;

  /* ---------- 3. Bestselleri: stupci se pomiču različitom brzinom ---------- */
  gsap.utils.toArray(".best-grid > .card").forEach((card, i) => {
    gsap.fromTo(card, { y: i % 2 ? 120 : 40 }, {
      y: i % 2 ? -40 : -10,
      ease: "none",
      scrollTrigger: { trigger: ".best-grid", start: "top bottom", end: "bottom top", scrub: true },
    });
  });

  /* ---------- 4. Daruje: paralaksa ambalaže u kadrovima ---------- */
  gsap.utils.toArray("[data-parallax]").forEach((el) => {
    const amt = Number(el.dataset.parallax) * 100;
    gsap.fromTo(el, { yPercent: -amt }, {
      yPercent: amt,
      ease: "none",
      scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true },
    });
  });

  /* ---------- 5. Rutina: valovita linija se crta, koraci izranjaju ---------- */
  const path = document.querySelector("[data-routine-path]");
  if (path) {
    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    gsap.to(path, {
      strokeDashoffset: 0,
      ease: "none",
      scrollTrigger: { trigger: ".routine-wrap", start: "top 80%", end: "bottom 60%", scrub: 1 },
    });
    gsap.from(".routine-step", {
      y: 70, autoAlpha: 0, duration: 1, stagger: 0.12, ease: "power3.out",
      scrollTrigger: { trigger: ".routine-wrap", start: "top 75%", once: true },
    });
  }

  /* ---------- 6. Vrijednosti: ikone se iscrtaju ---------- */
  const strokes = gsap.utils.toArray(".v-icon path");
  strokes.forEach((p) => {
    const l = p.getTotalLength();
    gsap.set(p, { strokeDasharray: l, strokeDashoffset: l });
  });
  gsap.to(strokes, {
    strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut", stagger: 0.08,
    scrollTrigger: { trigger: ".values-grid", start: "top 80%", once: true },
  });

  /* ---------- 7. Trake se razilaze dok prolaze ekranom ---------- */
  const st = { trigger: ".ticker", start: "top bottom", end: "bottom top", scrub: true };
  gsap.to(".ticker-band--sea", { xPercent: -4, ease: "none", scrollTrigger: st });
  gsap.to(".ticker-band--outline", { xPercent: 4, ease: "none", scrollTrigger: { ...st } });
}

/* ---------- Sadržaj iz podataka ---------- */
function renderContent() {
  const steps = document.querySelector("[data-routine]");
  if (steps) {
    const labels = ["Čišćenje", "Serum", "Maska za oči", "Njega oko očiju"];
    steps.innerHTML = steps.dataset.routine.split(",").map((id, i) => `
      <li class="routine-step">
        <span class="routine-num">0${i + 1}<small>${labels[i]}</small></span>
        ${productCard(byId(id))}
      </li>`).join("");
  }

  document.querySelectorAll("[data-pack]").forEach((el) => {
    const p = byId(el.dataset.pack);
    if (p) el.innerHTML = packshot(p, { background: false });
  });

  const journal = document.querySelector("[data-journal]");
  if (journal) {
    journal.innerHTML = ARTICLES.slice(0, 3).map((a, i) => `
      <a class="journal-card" href="blog.html#${a.id}">
        <div class="journal-media" data-reveal="clip" data-reveal-delay="${i * 0.12}">${cover(a)}</div>
        <div class="journal-meta"><span>${a.tag}</span><time datetime="${a.date}">${formatDate(a.date)}</time></div>
        <h3 class="journal-title">${a.title}</h3>
        <span class="journal-more">Pročitaj ${icon.arrow}</span>
      </a>`).join("");
  }
}
