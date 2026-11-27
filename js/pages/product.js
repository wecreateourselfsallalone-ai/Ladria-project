// Stranica proizvoda (product.html?id=…): galerija s prijelazima i zumom, 3D prikaz (lazy),
// kupnja s količinom, harmonika s detaljima, recenzije s prebrojavanjem,
// idealna kombinacija, preporuke i ljepljiva traka za kupnju na dnu.

import { PRODUCTS, SKIN, TYPES, CONCERNS, byId, formatPrice, photos, popularity } from "../data/products.js";
import { productCard, productUrl } from "../ui/card.js";
import { packshot, photoView } from "../ui/packshot.js";
import { icon } from "../ui/icons.js";
import { pushRecent } from "../core/recent.js";
import { initTilt } from "../core/interactions.js";
import { VALUES } from "../data/site.js";

// Isti SVG se prikazuje dvaput (kadar i sličica): sličica dobiva id-jeve s nastavkom,
// da gradijenti ne pokazuju na skriveni kadar
const suffixIds = (svg, s) =>
  svg.replace(/id="([^"]+)"/g, `id="$1${s}"`).replace(/url\(#([^)]+)\)/g, `url(#$1${s})`);

/* ---------- Podaci koji ovise o vrsti proizvoda ---------- */
const SIZES = { patches: "70 kom", mask: "5 kom", cream: "50 ml", eye: "15 ml", serum: "30 ml", oil: "30 ml", mist: "100 ml", cleanser: "150 ml", spf: "50 ml" };
const USAGE = {
  patches: "Jastučiće nanesite ispod očiju i ostavite djelovati 20 minuta. Izbjegavajte kontakt s očima.",
  mask: "Masku nanesite na očišćeno lice, ostavite 15–20 minuta, a ostatak seruma umasirajte.",
  cream: "Ujutro i navečer nanesite na očišćeno lice i vrat laganim kružnim pokretima.",
  eye: "Malu količinu nježno utapkajte prstenjakom oko očiju, ujutro i navečer.",
  serum: "Nekoliko kapi nanesite na očišćeno lice prije kreme.",
  oil: "2–3 kapi zagrijte među dlanovima i utisnite u kožu, navečer ili kao zadnji korak rutine.",
  mist: "Raspršite s udaljenosti 20 cm na lice, tijekom dana ili prije kreme.",
  cleanser: "Umasirajte na vlažno lice i isperite mlakom vodom, ujutro i navečer.",
  balm: "Umasirajte na lice kružnim pokretima, dodajte malo vode i temeljito isperite mlakom vodom.",
  spf: "Nanesite kao zadnji korak jutarnje rutine, 15 minuta prije izlaganja suncu, i obnavljajte tijekom dana.",
  lip: "Nanesite na usne po potrebi, tijekom dana ili navečer prije spavanja.",
  body: "Nanesite na vlažnu kožu tijela pod tušem, umasirajte i isperite.",
  accessory: "Upute za uporabu nalaze se u pakiranju.",
  set:"Proizvode koristite redom kako su složeni u setu: čišćenje, njega, zaštita.",
};
const PAIRS = {
  "eye-patches": "eye-cream", "eye-cream": "eye-patches",
  "regenerative-cream": "instant-revitalizing-serum", "instant-revitalizing-serum": "regenerative-cream",
  "hydrating-cleanser": "restorative-mist", "restorative-mist": "hydrating-cleanser",
  "regenerative-sheet-masks": "regenerative-cream", "lip-mask": "lip-oil", "lip-oil": "lip-mask", "lip-care-duo": "lip-mask",
  "rejuvenating-oil": "regenerative-cream", "clarifying-serum": "harmonizing-cream", "harmonizing-cream": "clarifying-serum",
  "purifying-cleanser": "clarifying-serum", "nourishing-cleanser": "regenerative-cream", "cleansing-balm": "hydrating-cleanser",
  "face-polish": "cleansing-balm", "sun-fluid-spf-50": "restorative-mist", "vitamin-c-ritual": "sun-fluid-spf-50",
  "brightening-perfecting-serum": "regenerative-cream", "kozmeticka-torbica": "restorative-mist",
};
const kindOf = (p) => (p.pack.shape === "patches" ? "patches" : p.type ?? "set");

// Raspodjela ocjena prema prosjeku (primjer za prototip)
function distribution(r) {
  if (r >= 5) return [96, 4, 0, 0, 0];
  if (r >= 4.9) return [90, 8, 2, 0, 0];
  return [84, 12, 3, 1, 0];
}

export function init(ctx) {
  const { gsap, ScrollTrigger, env } = ctx;
  const reduced = env.reducedMotion;
  const id = new URLSearchParams(location.search).get("id");
  const p = byId(id) ?? byId("eye-patches");
  const kind = kindOf(p);
  pushRecent(p.id);
  document.title = `${p.name} — L’ADRIA`;

  /* ---------- Putanja ---------- */
  const section = p.set ? [p.set, `shop.html?set=${encodeURIComponent(p.set)}`] : [TYPES[p.type], `shop.html?vrsta=${p.type}`];
  document.querySelector("[data-crumbs]").innerHTML =
    `<a href="index.html">Početna</a><span>/</span><a href="shop.html">Shop</a><span>/</span><a href="${section[1]}">${section[0]}</a><span>/</span><span>${p.name}</span>`;

  /* ---------- Galerija ---------- */
  const pdp = document.querySelector("[data-pdp]");
  pdp.dataset.product = p.id; // izvor za animaciju leta u košaricu
  // Prvi kadar je glavna fotografija (kao na kartici), zatim ostale prave fotografije proizvoda
  const views = [
    { label: "Proizvod", html: packshot(p) },
    ...photos(p).slice(1).map((f, i) => ({ label: `Fotografija ${i + 2}`, html: photoView(p, f, `${p.name}, fotografija ${i + 2}`) })),
  ];
  const viewsEl = document.querySelector("[data-views]");
  viewsEl.innerHTML = views.map((v, i) => `<div class="pdp-view${i === 0 ? " is-active" : ""}" role="tabpanel" aria-label="${v.label}">${v.html}</div>`).join("");
  const thumbsEl = document.querySelector("[data-thumbs]");
  thumbsEl.innerHTML = views.map((v, i) => `
      <button class="pdp-thumb${i === 0 ? " is-active" : ""}" type="button" role="tab" aria-selected="${i === 0}" aria-label="${v.label}" data-view="${i}">${suffixIds(v.html, "t")}</button>`).join("")
    + `<button class="pdp-thumb pdp-thumb--3d" type="button" role="tab" aria-selected="false" aria-label="3D prikaz" data-view="3d">
        <span class="thumb-3d"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 40 15v18L24 42 8 33V15z"/><path d="M8 15l16 9 16-9M24 24v18"/></svg>3D</span>
      </button>`;

  const stage = document.querySelector("[data-stage]");
  const viewEls = [...viewsEl.children];
  const canvas = document.querySelector("[data-viewer]");
  const hint = document.querySelector("[data-viewer-hint]");
  let hintDone = false; // korisnik je već povukao model: natpis se više ne prikazuje
  let current = 0;
  let viewer = null;

  async function show(index, origin) {
    if (index === current) return;
    thumbsEl.querySelectorAll(".pdp-thumb").forEach((t) => {
      const on = t.dataset.view === String(index);
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    const is3d = index === "3d";
    stage.classList.toggle("is-3d", is3d);
    canvas.hidden = !is3d;
    viewsEl.hidden = is3d;
    if (is3d) {
      current = index;
      hint.hidden = hintDone;
      if (!reduced && !hintDone) gsap.fromTo(hint, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: 0.4 });
      if (!viewer) {
        stage.classList.add("is-loading");
        try {
          const { createProductViewer } = await import("../three/product-viewer.js");
          viewer = await createProductViewer(canvas, p, {
            env,
            // natpis "Povuci za okretanje" je obavio posao čim korisnik povuče
            onFirstDrag: () => {
              hintDone = true;
              gsap.to(hint, { autoAlpha: 0, y: 6, duration: 0.4, overwrite: true });
            },
          });
        } catch (err) {
          console.warn("[L'ADRIA] 3D prikaz nije dostupan", err);
          hint.textContent = "3D prikaz nije dostupan na ovom uređaju.";
        }
        stage.classList.remove("is-loading");
      }
      if (!reduced) gsap.fromTo(canvas, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: "power3.out" });
      return;
    }
    hint.hidden = true;
    const prev = viewEls[current] ?? null;
    const next = viewEls[index];
    viewEls.forEach((v) => v.classList.remove("is-active"));
    next.classList.add("is-active");
    current = index;
    if (reduced || !prev) return;
    // Novi kadar se otvara krugom iz mjesta klika
    const at = origin ?? "50% 50%";
    gsap.fromTo(next, { clipPath: `circle(0% at ${at})` }, { clipPath: `circle(150% at ${at})`, duration: 0.9, ease: "power3.inOut", clearProps: "clipPath" });
    gsap.fromTo(next.firstElementChild, { scale: 1.12 }, { scale: 1, duration: 1.1, ease: "power3.out" });
  }

  thumbsEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-view]");
    if (!t) return;
    show(t.dataset.view === "3d" ? "3d" : Number(t.dataset.view), "50% 50%");
  });
  thumbsEl.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const tabs = [...thumbsEl.children];
    const i = tabs.indexOf(document.activeElement);
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    next.click();
  });

  // Zum na hover (miš) i listanje povlačenjem (dodir)
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine && !reduced) {
    stage.addEventListener("pointermove", (e) => {
      if (current === "3d") return;
      const r = stage.getBoundingClientRect();
      const svg = viewEls[current].firstElementChild;
      svg.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      stage.classList.add("is-zoom");
    });
    stage.addEventListener("pointerleave", () => stage.classList.remove("is-zoom"));
  }
  let downX = null;
  stage.addEventListener("pointerdown", (e) => (downX = current === "3d" ? null : e.clientX));
  stage.addEventListener("pointerup", (e) => {
    if (downX == null || e.pointerType === "mouse") return;
    const dx = e.clientX - downX;
    if (Math.abs(dx) > 40) show((current + (dx < 0 ? 1 : views.length - 1)) % views.length);
    downX = null;
  });

  /* ---------- Info i kupnja ---------- */
  const benefits = p.benefits ?? p.concerns.map((c) => CONCERNS[c]);
  const skinLabel = p.skin.length === 4 ? "Svi tipovi kože" : p.skin.map((s) => `${SKIN[s]} koža`).join(", ");
  const size = SIZES[kind] ?? (p.set ? "Set" : "Jedna veličina");
  const rated = typeof p.rating === "number"; // novi proizvodi još nemaju ocjenu ni recenzije
  const badges = [p.badge, p.tag].filter(Boolean);
  document.querySelector("[data-info]").innerHTML = `
    ${badges.length ? `<div class="pdp-badges">${badges.map((b) => `<span class="badge${b === "Novo" ? " badge--new" : ""}">${b}</span>`).join("")}</div>` : ""}
    <h1 class="pdp-title" data-reveal="split">${p.name}</h1>
    ${rated ? `<a class="pdp-rating" href="#recenzije">
      <span class="stars" aria-hidden="true">${icon.star.repeat(5)}</span>
      <span>${p.rating.toFixed(1)} · ${p.reviews} recenzija</span>
    </a>` : ""}
    <p class="pdp-price" data-reveal>
      <strong>${formatPrice(p.price)}</strong>
      ${p.loyaltyPrice ? `<span class="pdp-loyalty">Loyalty cijena ${formatPrice(p.loyaltyPrice)}</span>` : ""}
    </p>
    <p class="pdp-desc" data-reveal>${p.desc}</p>
    <ul class="pdp-benefits" data-reveal="stagger">${benefits.map((b) => `<li>${icon.wave}<span>${b}</span></li>`).join("")}</ul>
    <div class="pdp-size" data-reveal>
      <span class="pdp-label">Veličina</span>
      <div class="size-options"><button class="size is-active" type="button" aria-pressed="true">${size}</button></div>
    </div>
    <div class="pdp-buy" data-reveal>
      <div class="qty qty--lg" role="group" aria-label="Količina">
        <button type="button" data-step="-1" aria-label="Smanji količinu">${icon.minus}</button>
        <span data-qty-value>1</span>
        <button type="button" data-step="1" aria-label="Povećaj količinu">${icon.plus}</button>
      </div>
      <button class="btn btn--primary pdp-add" type="button" data-add-to-cart="${p.id}" data-amount="1" data-magnetic="0.2">
        Dodaj u košaricu · <span data-line-price>${formatPrice(p.price)}</span>
      </button>
    </div>
    <ul class="pdp-tags" data-reveal>
      <li>${skinLabel}</li>${p.concerns.map((c) => `<li>${CONCERNS[c]}</li>`).join("")}<li>Ujutro</li><li>Navečer</li>
    </ul>
    <ul class="pdp-values" data-reveal="stagger">
      ${[VALUES[0], VALUES[5], VALUES[3], VALUES[4]].map((v) => `<li>${icon.wave}<span>${v}</span></li>`).join("")}
    </ul>`;

  // Količina mijenja i cijenu na gumbu i u traci na dnu
  let qty = 1;
  const setQty = (n) => {
    qty = Math.max(1, Math.min(9, n));
    document.querySelectorAll("[data-qty-value]").forEach((el) => (el.textContent = qty));
    document.querySelectorAll("[data-line-price]").forEach((el) => (el.textContent = formatPrice(p.price * qty)));
    document.querySelectorAll(`[data-add-to-cart="${p.id}"][data-amount]`).forEach((b) => (b.dataset.amount = qty));
  };
  document.addEventListener("click", (e) => {
    const step = e.target.closest("[data-step]");
    if (step) setQty(qty + Number(step.dataset.step));
  });

  /* ---------- Detalji (harmonika) ---------- */
  const details = [
    ["Detaljan opis", `<p>${p.desc} Formula spaja morske sastojke iz Jadrana i mediteransko bilje, s teksturom ugodnom i za osjetljivu kožu.</p>`],
    ["Ključni sastojci", `<p>Grupirano po djelovanju: ${(p.benefits ?? p.concerns.map((c) => CONCERNS[c])).join(" · ")}.</p><p>Brend koristi morske alge i kolagen iz Jadrana te mediteranske biljne aktivne tvari.</p>`],
    ["Uputa za uporabu", `<p>${USAGE[kind] ?? USAGE.set}</p>`],
    ["Ne sadrži", `<p>Parafin, parabene, sulfate, etilni alkohol i isušujuće sastojke.</p>`],
    ["Sastojci (INCI)", `<p>Puni popis sastojaka nalazi se na ambalaži proizvoda.</p>`],
    ["Ambalaža", `<p>Opis ambalaže bit će dodan.</p>`],
  ];
  document.querySelector("[data-details]").innerHTML = `
    <div class="details-aside">
      <span class="eyebrow" data-reveal>Sve o proizvodu</span>
      <h2 data-reveal="split">Što je u ${p.set ? "setu" : { jar: "teglici", patches: "teglici", tube: "tubi", sachet: "vrećici" }[p.pack.shape] ?? "bočici"}?</h2>
      <div class="details-pack" aria-hidden="true">${packshot(p, { background: false })}</div>
    </div>
    <div class="accordion">
      ${details.map(([title, body], i) => `
        <div class="acc-item">
          <h3><button class="acc-btn" type="button" aria-expanded="${i === 0}" aria-controls="acc-${i}" id="acc-b-${i}">
            <span>${title}</span><span class="acc-icon" aria-hidden="true"></span>
          </button></h3>
          <div class="acc-panel" id="acc-${i}" role="region" aria-labelledby="acc-b-${i}" ${i === 0 ? "" : "hidden"}><div class="acc-inner">${body}</div></div>
        </div>`).join("")}
    </div>`;
  document.querySelector(".accordion").addEventListener("click", (e) => {
    const btn = e.target.closest(".acc-btn");
    if (!btn) return;
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    if (reduced) {
      panel.hidden = !open;
      return ScrollTrigger.refresh();
    }
    if (open) {
      panel.hidden = false;
      gsap.fromTo(panel, { height: 0 }, { height: "auto", duration: 0.55, ease: "power3.out", onComplete: () => ScrollTrigger.refresh() });
      gsap.fromTo(panel.firstElementChild, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, delay: 0.1 });
    } else {
      gsap.to(panel, { height: 0, duration: 0.4, ease: "power3.in", onComplete: () => { panel.hidden = true; gsap.set(panel, { clearProps: "height" }); ScrollTrigger.refresh(); } });
    }
  });

  /* ---------- Recenzije (samo za proizvode koji imaju ocjenu) ---------- */
  const reviewsEl = document.querySelector("[data-reviews]");
  if (!rated) reviewsEl.remove();
  else renderReviews();
  function renderReviews() {
  const dist = distribution(p.rating);
  const sample = [
    ["Ana K.", 5, "Odlični! :)", "Koristim ih ujutro prije posla i razlika se odmah vidi."],
    ["Marija P.", 5, "Top proizvod", "Ugodno hlade, koža je mekša i svježija."],
    ["Ivana M.", 5, "Kupujem ponovo", "Lagana tekstura i diskretan miris. Preporuka!"],
    ["Petra L.", 4, "Vrlo zadovoljna", "Odlično za umornu kožu, samo bih voljela veće pakiranje."],
  ];
  reviewsEl.innerHTML = `
    <div class="container reviews-inner">
      <div class="reviews-score">
        <span class="eyebrow">Recenzije</span>
        <p class="score"><span data-score>${reduced ? p.rating.toFixed(1) : "0.0"}</span><small>/5</small></p>
        <p class="score-meta"><span class="stars" aria-hidden="true">${icon.star.repeat(5)}</span> prosječna ocjena iz <strong>${p.reviews}</strong> recenzija</p>
        <ul class="bars">
          ${dist.map((v, i) => `<li><span>${5 - i}★</span><span class="bar"><i style="--w:${v / 100}"></i></span><span>${v}%</span></li>`).join("")}
        </ul>
      </div>
      <div class="reviews-list" data-reveal="stagger">
        ${sample.map(([name, stars, title, text]) => `
          <article class="review">
            <div class="review-stars" aria-label="${stars} od 5">${icon.star.repeat(stars)}</div>
            <h3>${title}</h3>
            <p>${text}</p>
            <p class="review-by">${name} · Verificirana kupnja</p>
          </article>`).join("")}
        <p class="reviews-note">Primjeri recenzija u prototipu.</p>
      </div>
    </div>`;
  if (!reduced) {
    const scoreEl = document.querySelector("[data-score]");
    const o = { v: 0 };
    gsap.to(o, {
      v: p.rating, duration: 1.6, ease: "power2.out",
      onUpdate: () => (scoreEl.textContent = o.v.toFixed(1)),
      scrollTrigger: { trigger: ".reviews", start: "top 70%", once: true },
    });
    gsap.from(".bars i", {
      scaleX: 0, duration: 1.2, ease: "power3.out", stagger: 0.08,
      scrollTrigger: { trigger: ".bars", start: "top 85%", once: true },
    });
  }
  }

  /* ---------- Idealna kombinacija ---------- */
  const pair = byId(PAIRS[p.id]) ?? PRODUCTS.find((x) => x.id !== p.id && x.concerns.some((c) => p.concerns.includes(c)) && x.set !== p.set);
  if (pair) {
    const both = p.price + pair.price;
    document.querySelector("[data-pair]").innerHTML = `
      <div class="pair-card" data-reveal="clip">
        <div class="pair-visual">
          <div class="pair-pack" data-product="${p.id}"><div data-fly-source>${packshot(p, { background: false })}</div></div>
          <span class="pair-plus" aria-hidden="true">${icon.plus}</span>
          <div class="pair-pack" data-product="${pair.id}"><div data-fly-source>${packshot(pair, { background: false })}</div></div>
        </div>
        <div class="pair-copy">
          <span class="eyebrow">Idealna kombinacija</span>
          <h2>${p.name} <em>+</em> ${pair.name}</h2>
          <p>${pair.desc}</p>
          <p class="pair-price"><strong>${formatPrice(both)}</strong> za oba proizvoda</p>
          <div class="pair-actions">
            <button class="btn btn--primary" type="button" data-add-to-cart="${p.id},${pair.id}" data-magnetic>Dodaj oba u košaricu</button>
            <a class="link-arrow" href="${productUrl(pair)}">Pogledaj ${pair.name} ${icon.arrow}</a>
          </div>
        </div>
      </div>`;
    if (!reduced) {
      gsap.fromTo(".pair-pack:first-child", { x: -40, rotate: -6 }, { x: 0, rotate: -3, ease: "none", scrollTrigger: { trigger: ".pair", start: "top bottom", end: "center center", scrub: true } });
      gsap.fromTo(".pair-pack:last-child", { x: 40, rotate: 6 }, { x: 0, rotate: 3, ease: "none", scrollTrigger: { trigger: ".pair", start: "top bottom", end: "center center", scrub: true } });
    }
  }

  /* ---------- Preporuke ---------- */
  const more = [...PRODUCTS].filter((x) => x.id !== p.id && x.id !== pair?.id).sort((a, b) => popularity(b) - popularity(a)).slice(0, 4);
  const moreEl = document.querySelector("[data-more]");
  moreEl.innerHTML = more.map((x) => productCard(x)).join("");
  initTilt(ctx, moreEl);

  /* ---------- Traka za kupnju na dnu (kad glavni gumb nestane s ekrana) ---------- */
  const bar = document.querySelector("[data-buybar]");
  bar.innerHTML = `
    <div class="container buybar-inner">
      <div class="buybar-thumb">${packshot(p)}</div>
      <div class="buybar-name"><strong>${p.name}</strong><span>${size}</span></div>
      <div class="qty" role="group" aria-label="Količina">
        <button type="button" data-step="-1" aria-label="Smanji količinu">${icon.minus}</button>
        <span data-qty-value>1</span>
        <button type="button" data-step="1" aria-label="Povećaj količinu">${icon.plus}</button>
      </div>
      <button class="btn btn--primary" type="button" data-add-to-cart="${p.id}" data-amount="1">Dodaj · <span data-line-price>${formatPrice(p.price)}</span></button>
    </div>`;
  ScrollTrigger.create({
    trigger: ".pdp-add",
    start: "bottom top+=80",
    endTrigger: ".more",
    end: "bottom bottom",
    onToggle: ({ isActive }) => {
      bar.classList.toggle("is-visible", isActive);
      bar.setAttribute("aria-hidden", String(!isActive));
      bar.inert = !isActive; // skrivena traka ne prima fokus tipkovnice
    },
  });
}
