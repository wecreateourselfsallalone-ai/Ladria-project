// Pretraga preko cijelog zaslona: filtrira proizvode dok se tipka.

import { PRODUCTS, SKIN, TYPES, CONCERNS, formatPrice, query } from "../data/products.js";
import { packshot } from "../ui/packshot.js";
import { productUrl } from "../ui/card.js";
import { lockScroll } from "./smooth.js";
import { trapFocus } from "../lib/focus.js";

const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

// Tekst po kojem se pretražuje (naziv, vrsta, tip kože, problematika, set)
const index = PRODUCTS.map((p) => ({
  p,
  text: norm([p.name, p.set, TYPES[p.type], ...p.skin.map((s) => SKIN[s] + " koza"), ...p.concerns.map((c) => CONCERNS[c]), p.desc].join(" ")),
}));

export function initSearch({ gsap, env, lenis }) {
  const root = document.querySelector("[data-search]");
  const panel = root.querySelector(".search-panel");
  const input = root.querySelector("[data-search-input]");
  const results = root.querySelector("[data-search-results]");
  const label = root.querySelector("[data-search-label]");
  const reduced = env.reducedMotion;
  let open = false;
  let lastFocus;

  function render(q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    const list = terms.length ? index.filter(({ text }) => terms.every((t) => text.includes(t))).map((i) => i.p) : query("best:6");
    label.textContent = terms.length ? `${list.length} ${list.length === 1 ? "rezultat" : "rezultata"}` : "Popularno";
    results.innerHTML = list.length
      ? list.slice(0, 12).map((p) => `
        <a class="search-item" href="${productUrl(p)}">
          <span class="search-thumb">${packshot(p)}</span>
          <span class="search-name">${p.name}</span>
          <span class="search-price">${formatPrice(p.price)}</span>
        </a>`).join("")
      : `<p class="search-empty">Nema rezultata za „${q}”. Probaj „serum”, „suha koža” ili „KIT”.</p>`;
    if (!reduced) gsap.fromTo(results.children, { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, stagger: 0.03, ease: "power2.out" });
  }

  let t;
  input.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => render(input.value), 90);
  });

  let releaseFocus = null;
  function setOpen(v) {
    if (v === open) return;
    open = v;
    lockScroll(lenis, v);
    releaseFocus?.();
    releaseFocus = v ? trapFocus(panel) : null;
    if (v) {
      lastFocus = document.activeElement;
      root.hidden = false;
      render(input.value);
      input.focus();
      if (reduced) return;
      gsap.fromTo(root.querySelector(".search-backdrop"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
      gsap.fromTo(panel, { yPercent: -100 }, { yPercent: 0, duration: 0.7, ease: "expo.out" });
    } else {
      const done = () => {
        root.hidden = true;
        lastFocus?.focus?.();
      };
      if (reduced) return done();
      gsap.to(root.querySelector(".search-backdrop"), { autoAlpha: 0, duration: 0.3 });
      gsap.to(panel, { yPercent: -100, duration: 0.45, ease: "power3.in", onComplete: done });
    }
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-search-open]")) setOpen(true);
    else if (e.target.closest("[data-search-close]")) setOpen(false);
    else if (open && e.target.closest(".search-item")) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) setOpen(false);
    // "/" otvara pretragu kad se ne tipka u polje
    if (e.key === "/" && !open && !e.target.closest("input, textarea")) {
      e.preventDefault();
      setOpen(true);
    }
  });
}
