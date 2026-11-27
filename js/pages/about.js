// O nama: brand film koji raste do punog ekrana, citat riječ po riječ, natpis koji se puni
// vodom, rutine po tipu kože i kontakt. Sastojci u 3D-u su lazy sekcija (sections/about-ingredients.js).

import { PRODUCTS, byId } from "../data/products.js";
import { FOOTER } from "../data/site.js";
import { packshot } from "../ui/packshot.js";
import { icon } from "../ui/icons.js";
import { initTilt } from "../core/interactions.js";
import { initDepth } from "../core/depth.js";
import { toast } from "../core/toast.js";
import { watchVisibility } from "../lib/lazy.js";

const SKINS = [
  { key: "normalna", name: "Normalna koža", text: "Ravnoteža i svakodnevna hidratacija.", pack: "seacrets-normalna" },
  { key: "masna", name: "Masna koža", text: "Lagane teksture koje ne opterećuju kožu.", pack: "seacrets-masna" },
  { key: "suha", name: "Suha koža", text: "Bogatija njega za kožu koja zateže.", pack: "seacrets-suha" },
  { key: "mjesovita", name: "Mješovita koža", text: "Balans T-zone i suhljih područja lica.", pack: "seacrets-mjesovita-masna" },
];

export function init(ctx) {
  const { gsap, env } = ctx;
  const reduced = env.reducedMotion;

  renderContent();
  initDepth(ctx);
  initTilt(ctx);
  initFilm(ctx);
  initQuote(ctx);
  document.fonts.ready.then(() => initDiveWord(ctx));
  initCopy();

  if (reduced) return;

  // Kartice rutina: ambalaža se lagano pomiče različitom brzinom
  gsap.utils.toArray(".skin-card").forEach((card, i) => {
    gsap.fromTo(card, { y: i % 2 ? 90 : 30 }, {
      y: i % 2 ? -30 : -10,
      ease: "none",
      scrollTrigger: { trigger: ".skins-grid", start: "top bottom", end: "bottom top", scrub: true },
    });
  });
}

/* ---------- Sadržaj iz podataka ---------- */
function renderContent() {
  document.querySelectorAll("[data-pack]").forEach((el) => {
    const p = byId(el.dataset.pack);
    if (p) el.innerHTML = packshot(p, { background: false });
  });

  const skins = document.querySelector("[data-skins]");
  if (skins) {
    skins.innerHTML = SKINS.map((s, i) => {
      const p = byId(s.pack);
      const n = PRODUCTS.filter((x) => (x.skin || []).includes(s.key)).length;
      return `
      <a class="skin-card" href="shop.html?koza=${s.key}" style="--tint:${p.pack.tint}" data-tilt>
        <span class="skin-num">0${i + 1}</span>
        <div class="skin-water" aria-hidden="true"><svg viewBox="0 0 2880 80" preserveAspectRatio="none"><path d="M0 40 C 240 0 480 80 720 40 S 1200 0 1440 40 S 1920 80 2160 40 S 2640 0 2880 40 V80 H0 Z"/></svg></div>
        <div class="skin-pack" aria-hidden="true">${packshot(p, { background: false })}</div>
        <div class="skin-body">
          <h3>${s.name}</h3>
          <p>${s.text}</p>
          <span class="skin-more">${n} proizvoda ${icon.arrow}</span>
        </div>
      </a>`;
    }).join("");
  }

  const social = document.querySelector("[data-contact-social]");
  if (social) {
    social.innerHTML = FOOTER.social.map(([name, href, key]) => `
      <li><a href="${href}" target="_blank" rel="noopener">${icon[key]}<span>${name}</span></a></li>`).join("");
  }
}

/* ---------- Brand film: kartica raste do punog ekrana ---------- */
function initFilm({ gsap, env }) {
  const film = document.querySelector("[data-film]");
  if (!film) return;
  const frame = film.querySelector("[data-film-frame]");
  const water = film.querySelector("[data-film-water]");
  const title = film.querySelector("[data-film-title]");

  // Mjehurići (CSS animacija), manje na mobitelu
  const bubbles = film.querySelector("[data-film-bubbles]");
  if (!env.reducedMotion) {
    const n = Math.round(22 * env.detail);
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    bubbles.innerHTML = Array.from({ length: n }, () => {
      const size = 4 + rnd() * 14;
      return `<i style="left:${(rnd() * 100).toFixed(1)}%;width:${size.toFixed(0)}px;height:${size.toFixed(0)}px;animation-duration:${(6 + rnd() * 9).toFixed(1)}s;animation-delay:-${(rnd() * 12).toFixed(1)}s"></i>`;
    }).join("");
  }

  if (env.reducedMotion) {
    film.classList.add("film--static");
    return;
  }

  film.classList.add("film--grow");
  const small = env.isMobile ? "inset(14% 5% 14% 5% round 22px)" : "inset(13% 21% 13% 21% round 28px)";
  gsap.set(frame, { clipPath: small });
  gsap.set(title, { autoAlpha: 0, y: 40 });

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: film,
      start: "top top",
      end: () => "+=" + window.innerHeight * (env.isMobile ? 0.9 : 1.3),
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => (film.dataset.headerTheme = self.progress > 0.45 ? "dark" : "light"),
    },
  });
  // fromTo s oba niza: Chrome skraćuje izračunati clip-path ("inset(13% 21% round …)"),
  // pa bi GSAP inače spario krive brojeve
  tl.fromTo(frame, { clipPath: small }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 0)
    .fromTo(water, { scale: 1.25 }, { scale: 1, duration: 1 }, 0)
    .to(title, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" }, 0.5);
}

/* ---------- Citat: riječi se pale dok skrolaš ---------- */
function initQuote({ gsap, SplitText, env }) {
  const q = document.querySelector("[data-quote]");
  if (!q || env.reducedMotion) return;
  document.fonts.ready.then(() => {
    const split = SplitText.create(q, { type: "words" });
    gsap.fromTo(split.words, { opacity: 0.14 }, {
      opacity: 1,
      ease: "none",
      stagger: 0.1,
      scrollTrigger: { trigger: q, start: "top 80%", end: "bottom 45%", scrub: true },
    });
  });
}

/* ---------- "Zaroni u svoje L'ADRIA iskustvo!": natpis se puni vodom ----------
   SVG s dva sloja istog teksta: obris i ispuna. Ispuna je izrezana valom (clipPath)
   koji se diže dok skrolaš i stalno teče vodoravno. */
function initDiveWord({ gsap, ScrollTrigger, env }) {
  const host = document.querySelector("[data-dive-word]");
  if (!host) return;
  const lines = env.isMobile ? ["ZARONI U", "SVOJE L’ADRIA", "ISKUSTVO!"] : ["ZARONI U SVOJE", "L’ADRIA ISKUSTVO!"];
  const fs = 120;
  const lh = 118;
  const texts = (cls) => lines.map((l, i) => `<text class="${cls}" x="0" y="${fs * 0.9 + i * lh}" text-anchor="middle">${l}</text>`).join("");

  host.innerHTML = `
    <svg class="dive-svg" viewBox="-700 0 1400 ${lines.length * lh + 20}" role="presentation">
      <defs>
        <linearGradient id="dive-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#4F8F9C"/><stop offset=".55" stop-color="#2F6F7E"/><stop offset="1" stop-color="#1C4D59"/>
        </linearGradient>
        <clipPath id="dive-clip" clipPathUnits="userSpaceOnUse"><path data-water/></clipPath>
      </defs>
      <g class="dive-outline">${texts("")}</g>
      <g class="dive-fill" clip-path="url(#dive-clip)">${texts("")}</g>
    </svg>`;

  const svg = host.querySelector("svg");
  const water = host.querySelector("[data-water]");
  const bb = svg.querySelector(".dive-outline").getBBox();
  const pad = 8;
  const box = { x: bb.x - pad, y: bb.y - pad, w: bb.width + pad * 2, h: bb.height + pad * 2 };
  svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);

  // Val: vrh na y=0, valna duljina L, ponavlja se pa se može beskonačno pomicati
  const L = box.w / 3;
  const amp = box.h * 0.05;
  let d = `M ${box.x - L} 0`;
  for (let x = box.x - L; x < box.x + box.w + L; x += L) {
    d += ` C ${x + L * 0.25} ${-amp}, ${x + L * 0.25} ${-amp}, ${x + L * 0.5} 0 S ${x + L * 0.75} ${amp}, ${x + L} 0`;
  }
  d += ` V ${box.h * 3} H ${box.x - L} Z`;
  water.setAttribute("d", d);

  const state = { level: 0, x: 0 };
  const place = () => {
    const y = box.y + box.h + amp - state.level * (box.h + amp * 2);
    water.setAttribute("transform", `translate(${state.x.toFixed(2)} ${y.toFixed(2)})`);
  };

  if (env.reducedMotion) {
    state.level = 1;
    place();
    return;
  }
  place();

  gsap.to(state, {
    level: 1,
    ease: "none",
    onUpdate: place,
    scrollTrigger: { trigger: host, start: "top 85%", end: "bottom 40%", scrub: 1 },
  });

  // Val stalno teče, ali samo dok je natpis na ekranu
  const tick = (t, dt) => {
    state.x = (state.x - dt * 0.06) % L;
    place();
  };
  watchVisibility(host, (on) => (on ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)));
  ScrollTrigger.refresh();
}

/* ---------- Kopiranje e-maila i telefona ---------- */
function initCopy() {
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        toast(`Kopirano: ${btn.dataset.copy}`);
        btn.textContent = "Kopirano";
        setTimeout(() => (btn.textContent = "Kopiraj"), 2000);
      } catch {
        toast("Kopiranje nije uspjelo. Označi tekst i kopiraj ručno.");
      }
    });
  });
}
