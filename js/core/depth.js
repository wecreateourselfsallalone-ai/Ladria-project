// "Dubina": pozadina stranice tone od krem prema tamnoplavoj dok skrolaš.
// Svaka sekcija s data-depth="#boja" postavlja boju stranice kad dođe na ekran.
// Tamne sekcije (data-header-theme="dark") dobivaju svoju pozadinu i val na gornjem rubu
// ("dublja voda"), da tekst iznad njih nikad ne ostane taman na tamnom.

export function initDepth({ gsap }, root = document) {
  let prev = getComputedStyle(document.body).backgroundColor;
  root.querySelectorAll("[data-depth]").forEach((sec) => {
    const color = sec.dataset.depth;
    const dark = sec.dataset.headerTheme === "dark";
    if (dark) {
      sec.style.backgroundColor = color;
      sec.classList.add("is-deep");
      sec.insertAdjacentHTML("afterbegin", `
        <div class="depth-wave" aria-hidden="true" style="--c:${color}">
          <svg viewBox="0 0 2880 80" preserveAspectRatio="none"><path d="M0 50 C 240 10 480 90 720 50 S 1200 10 1440 50 S 1920 90 2160 50 S 2640 10 2880 50 V80 H0 Z"/></svg>
        </div>`);
    }
    gsap.fromTo(document.body, { backgroundColor: prev }, {
      backgroundColor: color,
      ease: "none",
      immediateRender: false,
      scrollTrigger: dark
        ? { trigger: sec, start: "top 5%", end: "top top", scrub: true }
        : { trigger: sec, start: "top 75%", end: "top 25%", scrub: true },
    });
    prev = color;
  });
}
