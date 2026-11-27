// Prijelaz između stranica: val tamnoplave vode prekrije ekran, nova stranica izroni ispod njega.
// Skripta u <head> svake stranice odmah dodaje klasu pt-in ako dolazimo s prijelazom (nema bljeska).

const FLAG = "ladria-pt";

export function initTransitions({ gsap, env }) {
  const overlay = document.querySelector("[data-pt]");
  const html = document.documentElement;
  let resolveEntered;
  const entered = new Promise((r) => (resolveEntered = r));

  const reset = () => {
    html.classList.remove("pt-in");
    gsap.set(overlay, { yPercent: 100 });
  };

  // Ulaz
  try {
    sessionStorage.removeItem(FLAG);
  } catch {}
  if (html.classList.contains("pt-in") && !env.reducedMotion) {
    gsap.set(overlay, { yPercent: 0 });
    html.classList.remove("pt-in");
    gsap.to(overlay, {
      yPercent: -100,
      duration: 1,
      delay: 0.05,
      ease: "power3.inOut",
      onComplete: () => {
        gsap.set(overlay, { yPercent: 100 });
        resolveEntered();
      },
    });
    gsap.fromTo(overlay.querySelector(".pt-logo"), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4 });
    setTimeout(resolveEntered, 600); // animacije sadržaja kreću dok val još izlazi
  } else {
    reset();
    resolveEntered();
  }

  // Povratak tipkom "natrag" (bfcache): makni prekrivač
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) reset();
  });

  if (env.reducedMotion) return { entered };

  // Izlaz: presretni klik na interni link
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === "_blank" || a.hasAttribute("download") || a.dataset.noTransition != null) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
    // Samo sidro na istoj stranici: bez prijelaza
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    e.preventDefault();
    try {
      sessionStorage.setItem(FLAG, "1");
    } catch {}
    gsap.timeline({ onComplete: () => (location.href = url.href) })
      .fromTo(overlay, { yPercent: 100 }, { yPercent: 0, duration: 0.75, ease: "power3.inOut" })
      .fromTo(overlay.querySelector(".pt-logo"), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.35);
  });

  return { entered };
}
