import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger.js";
import { SplitText } from "gsap/SplitText.js";
import { env } from "./lib/env.js";
import { whenNear } from "./lib/lazy.js";
import { initSmooth } from "./core/smooth.js";
import { renderShell } from "./core/shell.js";
import { initHeader } from "./core/header.js";
import { initCart } from "./core/cart.js";
import { initSearch } from "./core/search.js";
import { initTransitions } from "./core/transitions.js";
import { initReveals } from "./core/reveal.js";
import { initMagnetic, initMarquees, initTilt } from "./core/interactions.js";
import { initFooter } from "./core/footer.js";
import { renderGrids } from "./core/grids.js";
import { initPrototypeLinks } from "./core/toast.js";

gsap.registerPlugin(ScrollTrigger, SplitText);

const page = document.body.dataset.page || "home";

// 1) Zajednički HTML i sadržaj iz podataka
renderShell(page);
renderGrids();

// 2) Scroll i zajedničke komponente
const lenis = initSmooth({ gsap, ScrollTrigger, env });
const ctx = { gsap, ScrollTrigger, SplitText, env, lenis, page };
const { entered } = initTransitions(ctx);
initHeader(ctx);
initCart(ctx);
initSearch(ctx);
initMarquees(ctx);
initMagnetic(ctx);
initPrototypeLinks();
initTilt(ctx);

// Sidra na istoj stranici: glatko preko Lenisa
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute("href").length < 2) return;
  const target = document.querySelector(a.getAttribute("href"));
  if (!target) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(target, { offset: -90, duration: 1.3 }) : target.scrollIntoView();
});

// 3) Modul stranice (js/pages/<page>.js) i lazy sekcije (js/sections/<ime>.js)
try {
  const mod = await import(`./pages/${page}.js`);
  await mod.init?.(ctx);
} catch (err) {
  console.error(`[L'ADRIA] Stranica "${page}":`, err);
}

document.querySelectorAll("[data-section]").forEach((el) => {
  whenNear(el, async () => {
    try {
      const mod = await import(`./sections/${el.dataset.section}.js`);
      await mod.init?.(el, ctx);
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    } catch (err) {
      console.error(`[L'ADRIA] Sekcija "${el.dataset.section}":`, err);
    }
  });
});

// 4) Animacije teksta tek kad su fontovi spremni (SplitText mjeri redove)
//    i kad je val prijelaza izašao s ekrana
await Promise.all([document.fonts.ready, entered]);
initReveals(ctx);
initFooter(ctx);
ScrollTrigger.refresh();

// Sidro u adresi (npr. about.html#kontakt): preglednik skoči prije nego pinovi dodaju
// visinu stranici, pa nakon refresha ponovo skrolamo do cilja. Blog to radi sam.
if (location.hash.length > 1 && page !== "blog") {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const go = () => {
    // Položaj računamo sami: Lenis nakon skoka preglednika ima zastarjeli scroll
    const y = target.getBoundingClientRect().top + window.scrollY - 90;
    lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y);
    ScrollTrigger.update();
  };
  if (target) {
    go();
    // Lazy sekcije uz put mogu još promijeniti visinu: drugi prolaz kad se sve smiri
    setTimeout(() => {
      ScrollTrigger.refresh();
      go();
    }, 700);
  }
}

env.onChange(() => {
  if (env.reducedMotion !== document.documentElement.classList.contains("reduced")) location.reload();
});
document.documentElement.classList.toggle("reduced", env.reducedMotion);
