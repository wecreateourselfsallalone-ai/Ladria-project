// Animacije pojavljivanja pri scrollu, preko data-reveal atributa:
//   data-reveal            → podizanje i fade
//   data-reveal="split"    → riječi izranjaju iz maske po redovima (SplitText)
//   data-reveal="chars"    → slova izranjaju jedno po jedno
//   data-reveal="stagger"  → djeca elementa jedno za drugim
//   data-reveal="clip"     → otkrivanje odozdo (slike, kartice)
//   data-reveal="draw"     → linije SVG ikone se iscrtaju
// Opcionalno: data-reveal-delay="0.2"

export function initReveals({ gsap, SplitText, env }, root = document) {
  const els = root.querySelectorAll("[data-reveal]:not([data-reveal-done])");
  if (env.reducedMotion) {
    els.forEach((el) => {
      el.dataset.revealDone = "";
      el.style.visibility = "visible";
    });
    return;
  }

  els.forEach((el) => {
    el.dataset.revealDone = "";
    const type = el.dataset.reveal || "up";
    const delay = Number(el.dataset.revealDelay) || 0;
    const scrollTrigger = { trigger: el, start: "top 90%", once: true };
    gsap.set(el, { autoAlpha: 1 });

    switch (type) {
      case "split": {
        const split = SplitText.create(el, { type: "lines,words", mask: "lines", linesClass: "split-line" });
        gsap.from(split.words, { yPercent: 115, duration: 1.15, ease: "power4.out", stagger: 0.03, delay, scrollTrigger });
        break;
      }
      case "chars": {
        const split = SplitText.create(el, { type: "chars", mask: "chars" });
        gsap.from(split.chars, { yPercent: 110, duration: 1, ease: "power4.out", stagger: 0.025, delay, scrollTrigger });
        break;
      }
      case "stagger":
        gsap.from(el.children, { y: 40, autoAlpha: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, delay, scrollTrigger });
        break;
      case "draw": {
        // Linije SVG-a (ikone) se iscrtaju
        const paths = el.querySelectorAll("path, circle, line, polyline, rect");
        paths.forEach((p) => {
          const l = p.getTotalLength();
          gsap.set(p, { strokeDasharray: l, strokeDashoffset: l });
        });
        gsap.to(paths, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut", stagger: 0.12, delay, scrollTrigger });
        break;
      }
      case "clip":
        gsap.fromTo(el, { clipPath: "inset(100% 0% 0% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power4.inOut", delay, scrollTrigger, clearProps: "clipPath" });
        break;
      default:
        gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, ease: "power3.out", delay, scrollTrigger });
    }
  });
}
