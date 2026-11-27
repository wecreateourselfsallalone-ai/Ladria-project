import { gsap } from "gsap";

// Kratke poruke u kutu ekrana (npr. "ovo je prototip")
export function toast(message, { duration = 3200 } = {}) {
  const root = document.querySelector("[data-toasts]");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  root.append(el);
  gsap.fromTo(el, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: "power3.out" });
  gsap.to(el, { y: -10, autoAlpha: 0, duration: 0.4, delay: duration / 1000, ease: "power2.in", onComplete: () => el.remove() });
}

export function announce(message) {
  const el = document.querySelector("[data-announcer]");
  if (el) el.textContent = message;
}

// Svaki element s data-prototype prikazuje poruku umjesto nepostojeće funkcije
export function initPrototypeLinks() {
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-prototype]");
    if (!el) return;
    e.preventDefault();
    toast(`${el.dataset.prototype}: u prototipu nije povezano.`);
  });
}
