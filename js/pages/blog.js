// Blog (Edukativni kutak): izdvojeni članak, filtar po temama s animiranim preslagivanjem
// (GSAP Flip, kao u Shopu), tema u URL-u (?tema=rutine), otkrivanje naslovnica pri scrollu,
// zum na hover i traka napretka čitanja. Linkovi s naslovnice (blog.html#id) skrolaju do članka.

import { Flip } from "gsap/Flip.js";
import { ARTICLES, formatDate } from "../data/blog.js";
import { cover } from "../ui/cover.js";
import { icon } from "../ui/icons.js";

const TOPICS = ["Body", "Proizvodi", "Rutine", "Sastojci", "Savjeti", "Mitovi"];
const slug = (t) => t.toLowerCase();

export function init(ctx) {
  const { gsap, ScrollTrigger, env, lenis } = ctx;
  gsap.registerPlugin(Flip);
  const reduced = env.reducedMotion;
  const featured = ARTICLES[0];

  const featEl = document.querySelector("[data-blog-featured]");
  const grid = document.querySelector("[data-blog-grid]");
  const topicsEl = document.querySelector("[data-topics]");
  const ind = document.querySelector("[data-topics-ind]");
  const heading = document.querySelector("[data-blog-heading]");
  const emptyEl = document.querySelector("[data-blog-empty]");

  /* ---------- Izdvojeni članak ---------- */
  featEl.innerHTML = `
    <article class="feat" id="${featured.id}">
      <a class="feat-link" href="#" data-prototype="Stranica članka">
        <div class="feat-media" data-reveal="clip">
          <div class="feat-cover" data-feat-cover>${cover(featured)}</div>
          <span class="post-tag post-tag--light">Izdvojeno</span>
        </div>
        <div class="feat-body">
          <div class="post-meta"><span>${featured.tag}</span><time datetime="${featured.date}">${formatDate(featured.date)}</time></div>
          <h2 class="feat-title" data-reveal="split">${featured.title}</h2>
          <p class="feat-excerpt" data-reveal>${featured.excerpt}</p>
          <span class="link-arrow" data-reveal>Pročitaj članak ${icon.arrow}</span>
        </div>
      </a>
    </article>`;

  /* ---------- Kartice članaka ---------- */
  grid.innerHTML = ARTICLES.map((a) => `
    <article class="post" data-post="${a.id}" data-tag="${slug(a.tag)}"${a === featured ? "" : ` id="${a.id}"`}>
      <a class="post-link" href="#" data-prototype="Stranica članka">
        <div class="post-media">
          <div class="post-cover">${cover(a)}</div>
          <span class="post-tag">${a.tag}</span>
        </div>
        <div class="post-meta"><time datetime="${a.date}">${formatDate(a.date)}</time></div>
        <h3 class="post-title">${a.title}</h3>
        <p class="post-excerpt">${a.excerpt}</p>
        <span class="post-more">Pročitaj ${icon.arrow}</span>
      </a>
    </article>`).join("");
  const cards = [...grid.querySelectorAll(".post")];

  /* ---------- Teme ---------- */
  const counts = Object.fromEntries(TOPICS.map((t) => [slug(t), ARTICLES.filter((a) => a.tag === t).length]));
  topicsEl.insertAdjacentHTML("beforeend", [["sve", "Sve", ARTICLES.length], ...TOPICS.map((t) => [slug(t), t, counts[slug(t)]])]
    .map(([key, label, n]) => `<button class="topic" type="button" data-topic="${key}" aria-pressed="false">${label}<sup>${n}</sup></button>`)
    .join(""));
  const buttons = [...topicsEl.querySelectorAll("[data-topic]")];

  const fromUrl = new URLSearchParams(location.search).get("tema");
  let topic = buttons.some((b) => b.dataset.topic === fromUrl) ? fromUrl : "sve";

  function moveIndicator(animate) {
    const btn = buttons.find((b) => b.dataset.topic === topic);
    const props = { x: btn.offsetLeft, width: btn.offsetWidth };
    animate && !reduced ? gsap.to(ind, { ...props, duration: 0.55, ease: "power3.inOut" }) : gsap.set(ind, props);
    // Na mobitelu je traka s temama vodoravno pomična: odabrana tema ide u sredinu
    const left = btn.offsetLeft - (topicsEl.clientWidth - btn.offsetWidth) / 2;
    topicsEl.scrollTo({ left, behavior: animate && !reduced ? "smooth" : "auto" });
  }

  function apply(animate) {
    // "Sve" prikazuje ostale članke (izdvojeni je gore); tema prikazuje sve članke te teme
    const show = (el) => (topic === "sve" ? el.dataset.post !== featured.id : el.dataset.tag === topic);
    const state = animate && !reduced ? Flip.getState(cards) : null;
    let n = 0;
    cards.forEach((el) => {
      const on = show(el);
      el.style.display = on ? "" : "none";
      if (on) n++;
    });
    buttons.forEach((b) => {
      const on = b.dataset.topic === topic;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("is-active", on);
    });
    const label = buttons.find((b) => b.dataset.topic === topic).firstChild.textContent;
    heading.textContent = topic === "sve" ? "Svi članci" : label;
    emptyEl.hidden = n > 0;
    moveIndicator(animate);

    if (state) {
      Flip.from(state, {
        duration: 0.75,
        ease: "power3.inOut",
        stagger: 0.02,
        absolute: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.88 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "power3.out" }),
        onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.88, duration: 0.35, ease: "power2.in" }),
        onComplete: () => ScrollTrigger.refresh(),
      });
    } else if (animate) {
      ScrollTrigger.refresh();
    }

    const q = new URLSearchParams(location.search);
    topic === "sve" ? q.delete("tema") : q.set("tema", topic);
    history.replaceState(null, "", (q.toString() ? `?${q}` : location.pathname) + location.hash);
  }

  topicsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-topic]");
    if (!btn || btn.dataset.topic === topic) return;
    topic = btn.dataset.topic;
    finishReveals();
    apply(true);
  });
  apply(false);
  window.addEventListener("resize", () => moveIndicator(false));
  document.fonts.ready.then(() => moveIndicator(false));

  /* ---------- Otkrivanje naslovnica pri scrollu ---------- */
  let batch = [];
  function finishReveals() {
    batch.forEach((t) => t.kill());
    batch = [];
    gsap.set(cards.map((c) => c.querySelector(".post-media")), { clearProps: "clipPath" });
    gsap.set(cards.map((c) => c.querySelector(".post-cover")), { clearProps: "scale" });
  }

  if (!reduced) {
    const visible = cards.filter((c) => c.style.display !== "none");
    gsap.set(visible.map((c) => c.querySelector(".post-media")), { clipPath: "inset(100% 0% 0% 0%)" });
    gsap.set(visible.map((c) => c.querySelector(".post-cover")), { scale: 1.3 });
    batch = ScrollTrigger.batch(visible, {
      start: "top 92%",
      once: true,
      onEnter: (els) => {
        const q = (sel) => els.map((el) => el.querySelector(sel));
        gsap.to(q(".post-media"), { clipPath: "inset(0% 0% 0% 0%)", duration: 1.25, ease: "power4.inOut", stagger: 0.12 });
        gsap.to(q(".post-cover"), { scale: 1, duration: 1.8, ease: "power3.out", stagger: 0.12 });
        gsap.from(els.flatMap((el) => [...el.querySelectorAll(".post-meta, .post-title, .post-excerpt, .post-more")]), {
          y: 24, autoAlpha: 0, duration: 0.9, ease: "power3.out", stagger: 0.035, delay: 0.25,
        });
      },
    });

    // Izdvojeni članak: naslovnica se lagano pomiče unutar okvira
    gsap.fromTo("[data-feat-cover]", { yPercent: -7 }, {
      yPercent: 7,
      ease: "none",
      scrollTrigger: { trigger: featEl, start: "top bottom", end: "bottom top", scrub: true },
    });
  }

  /* ---------- Traka napretka čitanja ---------- */
  const bar = document.querySelector("[data-read-progress]");
  if (bar) {
    gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: reduced ? true : 0.3 } });
  }

  /* ---------- Link s naslovnice: blog.html#id ---------- */
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target) {
    if (target.style.display === "none") {
      topic = "sve";
      apply(false);
    }
    document.fonts.ready.then(() => setTimeout(() => {
      ScrollTrigger.refresh();
      const done = () => target.classList.add("is-target");
      lenis ? lenis.scrollTo(target, { offset: -120, duration: 1.4, onComplete: done }) : (target.scrollIntoView({ block: "center" }), done());
    }, reduced ? 0 : 700));
  }
}
