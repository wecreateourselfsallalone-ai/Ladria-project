import { lockScroll } from "./smooth.js";
import { trapFocus } from "../lib/focus.js";

// Header: skrivanje pri scrollu dolje, svijetla tema iznad tamnih sekcija,
// mega izbornik (hover + klik + tipkovnica) i mobilni izbornik.
export function initHeader({ gsap, env, lenis }) {
  const header = document.querySelector("[data-header]");
  const mega = header.querySelector("[data-mega]");
  const megaTrigger = header.querySelector("[data-mega-trigger]");
  const menu = document.querySelector("[data-menu]");
  const menuOpen = document.querySelector("[data-menu-open]");
  const reduced = env.reducedMotion;

  /* ---------- Scroll stanje ---------- */
  const darkSections = () => [...document.querySelectorAll('[data-header-theme="dark"]')];
  let lastY = window.scrollY;
  let ticking = false;
  let forceShowUntil = 0;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 10);
    const down = y > lastY && y > 240;
    const pinned = performance.now() < forceShowUntil || megaOpen;
    if (Math.abs(y - lastY) > 4) header.classList.toggle("is-hidden", down && !pinned);
    lastY = y;

    // Tema: što je ispod sredine headera?
    const probe = header.querySelector(".header-bar").getBoundingClientRect();
    const mid = probe.top + probe.height / 2;
    const dark = darkSections().some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= mid && r.bottom > mid;
    });
    header.classList.toggle("is-dark", dark && !megaOpen);
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // Drugi moduli (npr. košarica) mogu tražiti da se header pokaže
  document.addEventListener("header:show", () => {
    forceShowUntil = performance.now() + 1500;
    header.classList.remove("is-hidden");
  });

  /* ---------- Mega izbornik ---------- */
  let megaOpen = false;
  let closeTimer;
  const cols = mega.querySelectorAll(".mega-col, .mega-feature");

  function setMega(open) {
    clearTimeout(closeTimer);
    if (open === megaOpen) return;
    megaOpen = open;
    megaTrigger.setAttribute("aria-expanded", String(open));
    header.classList.toggle("mega-open", open);
    update();
    gsap.killTweensOf([mega, cols]);
    if (open) {
      mega.hidden = false;
      if (reduced) return;
      gsap.fromTo(mega, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.55, ease: "power3.out" });
      gsap.fromTo(cols, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.05, delay: 0.1, ease: "power3.out" });
    } else if (reduced) {
      mega.hidden = true;
    } else {
      gsap.to(mega, { clipPath: "inset(0 0 100% 0)", duration: 0.35, ease: "power2.in", onComplete: () => (mega.hidden = true) });
    }
  }

  const hoverable = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (hoverable) {
    megaTrigger.parentElement.addEventListener("pointerenter", () => setMega(true));
    megaTrigger.parentElement.addEventListener("pointerleave", () => (closeTimer = setTimeout(() => setMega(false), 180)));
    mega.addEventListener("pointerenter", () => clearTimeout(closeTimer));
    mega.addEventListener("pointerleave", () => (closeTimer = setTimeout(() => setMega(false), 180)));
  }
  // Klik: prvi otvara izbornik, drugi vodi na Shop
  megaTrigger.addEventListener("click", (e) => {
    if (!megaOpen) {
      e.preventDefault();
      setMega(true);
    }
  });
  megaTrigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setMega(true);
      mega.querySelector("a")?.focus();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && megaOpen) {
      setMega(false);
      megaTrigger.focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (megaOpen && !header.contains(e.target)) setMega(false);
  });
  mega.addEventListener("focusout", (e) => {
    if (!header.contains(e.relatedTarget)) setMega(false);
  });

  /* ---------- Mobilni izbornik ---------- */
  const menuLinks = menu.querySelectorAll(".m-links li, .m-groups, .m-foot");
  let menuIsOpen = false;

  let releaseFocus = null;
  function setMenu(open) {
    if (open === menuIsOpen) return;
    menuIsOpen = open;
    menuOpen.setAttribute("aria-expanded", String(open));
    lockScroll(lenis, open);
    releaseFocus?.();
    releaseFocus = open ? trapFocus(menu) : null;
    if (open) {
      menu.hidden = false;
      menu.querySelector("[data-menu-close]").focus();
      if (reduced) return;
      gsap.fromTo(menu, { clipPath: "circle(0% at 32px 32px)" }, { clipPath: "circle(150% at 32px 32px)", duration: 0.8, ease: "power3.inOut" });
      gsap.fromTo(menuLinks, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, delay: 0.25, ease: "power3.out" });
    } else {
      const done = () => {
        menu.hidden = true;
        menuOpen.focus();
      };
      if (reduced) return done();
      gsap.to(menu, { clipPath: "circle(0% at 32px 32px)", duration: 0.55, ease: "power3.in", onComplete: done });
    }
  }
  menuOpen.addEventListener("click", () => setMenu(true));
  menu.querySelector("[data-menu-close]").addEventListener("click", () => setMenu(false));
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuIsOpen) setMenu(false);
  });

  update();
  return { update };
}
