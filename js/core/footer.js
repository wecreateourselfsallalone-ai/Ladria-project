import { toast } from "./toast.js";

// Footer: veliki natpis L'ADRIA izranja slovo po slovo dok se skrola do dna; newsletter (demo).
export function initFooter({ gsap, SplitText, env }) {
  const mark = document.querySelector("[data-wordmark]");
  if (mark && !env.reducedMotion) {
    const split = SplitText.create(mark, { type: "chars", mask: "chars" });
    gsap.from(split.chars, {
      yPercent: 100,
      ease: "none",
      stagger: 0.06,
      scrollTrigger: { trigger: mark, start: "top bottom", end: "bottom bottom", scrub: 1 },
    });
  }

  const form = document.querySelector("[data-newsletter]");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = form.querySelector("input");
    if (!input.value || !input.checkValidity()) {
      toast("Upiši ispravnu e-mail adresu.");
      input.focus();
      return;
    }
    input.value = "";
    toast("Hvala! Prijava je zabilježena (prototip).");
  });
}
