// Shop: filtri (tip kože, problematika, vrsta, setovi, linija), sortiranje,
// animirano preslagivanje mreže (GSAP Flip), filtri u URL-u (?koza=suha&set=KIT…),
// ladica s filtrima na mobitelu, odbrojavanje do kraja ponude, darivanje, nedavno pogledani.

import { Flip } from "gsap/Flip.js";
import { PRODUCTS, SKIN, TYPES, SETS, CONCERNS, byId, query, popularity } from "../data/products.js";
import { productCard } from "../ui/card.js";
import { packshot } from "../ui/packshot.js";
import { getRecent } from "../core/recent.js";
import { initTilt } from "../core/interactions.js";
import { lockScroll } from "../core/smooth.js";
import { trapFocus } from "../lib/focus.js";

const GROUPS = [
  { key: "koza", label: "Tip kože", options: SKIN, has: (p, v) => p.skin.includes(v) },
  { key: "problem", label: "Problematika", options: CONCERNS, has: (p, v) => p.concerns.includes(v) },
  { key: "vrsta", label: "Tip proizvoda", options: TYPES, has: (p, v) => p.type === v },
  { key: "set", label: "Setovi", options: SETS, has: (p, v) => p.set === v },
  { key: "linija", label: "Linija", options: { body: "Body line" }, has: (p, v) => p.line === v },
];

const SORTS = {
  featured: null,
  best: (a, b) => popularity(b) - popularity(a),
  new: (a, b) => (b.badge === "Novo") - (a.badge === "Novo"),
  az: (a, b) => a.name.localeCompare(b.name, "hr"),
  za: (a, b) => b.name.localeCompare(a.name, "hr"),
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
};

export function init(ctx) {
  const { gsap, ScrollTrigger, env, lenis } = ctx;
  gsap.registerPlugin(Flip);
  const reduced = env.reducedMotion;

  const root = document.querySelector("[data-shop]");
  const grid = root.querySelector("[data-shop-grid]");
  const groupsEl = root.querySelector("[data-filter-groups]");
  const chipsEl = root.querySelector("[data-active-filters]");
  const countEl = root.querySelector("[data-count]");
  const emptyEl = root.querySelector("[data-shop-empty]");
  const sortEl = root.querySelector("[data-sort]");
  const badge = root.querySelector("[data-filters-badge]");
  const panel = root.querySelector("[data-filters]");
  const backdrop = root.querySelector(".filters-backdrop");
  const applyBtn = root.querySelector("[data-filters-apply]");

  /* ---------- Stanje iz URL-a ---------- */
  const state = { sort: "featured", f: Object.fromEntries(GROUPS.map((g) => [g.key, new Set()])) };
  const params = new URLSearchParams(location.search);
  GROUPS.forEach((g) => {
    params.getAll(g.key).flatMap((v) => v.split(",")).forEach((v) => {
      if (g.options[v]) state.f[g.key].add(v);
    });
  });
  if (SORTS[params.get("sort")] !== undefined) state.sort = params.get("sort");
  sortEl.value = state.sort;

  const matches = (p, except) =>
    GROUPS.every((g) => g.key === except || state.f[g.key].size === 0 || [...state.f[g.key]].some((v) => g.has(p, v)));

  /* ---------- Kartice (renderiraju se jednom, poslije se samo preslažu) ---------- */
  grid.innerHTML = PRODUCTS.map((p) => productCard(p)).join("");
  const cards = new Map([...grid.children].map((el) => [el.dataset.product, el]));
  initTilt(ctx, grid);

  /* ---------- Filtri ---------- */
  groupsEl.innerHTML = GROUPS.map((g) => `
    <fieldset class="f-group" data-group="${g.key}">
      <legend>${g.label}</legend>
      ${Object.entries(g.options).map(([v, label]) => `
        <label class="f-opt">
          <input type="checkbox" value="${v}" ${state.f[g.key].has(v) ? "checked" : ""}>
          <span class="f-check" aria-hidden="true"></span>
          <span class="f-label">${label}</span>
          <span class="f-count" data-count-for="${g.key}:${v}"></span>
        </label>`).join("")}
    </fieldset>`).join("");

  const clearAll = () => {
    GROUPS.forEach((g) => state.f[g.key].clear());
    groupsEl.querySelectorAll("input").forEach((i) => (i.checked = false));
    apply(true);
  };

  groupsEl.addEventListener("change", (e) => {
    const input = e.target.closest("input[type=checkbox]");
    if (!input) return;
    const key = input.closest("[data-group]").dataset.group;
    input.checked ? state.f[key].add(input.value) : state.f[key].delete(input.value);
    apply(true);
  });
  sortEl.addEventListener("change", () => {
    state.sort = sortEl.value;
    apply(true);
  });
  chipsEl.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear-inline]")) return clearAll();
    const chip = e.target.closest("[data-remove]");
    if (!chip) return;
    const [key, v] = chip.dataset.remove.split(":");
    state.f[key].delete(v);
    groupsEl.querySelector(`[data-group="${key}"] input[value="${v}"]`).checked = false;
    apply(true);
  });
  root.querySelectorAll("[data-filters-clear]").forEach((b) => b.addEventListener("click", clearAll));

  /* ---------- Primjena: filtriraj, sortiraj, animiraj ---------- */
  let first = true;
  function apply(animate) {
    let list = PRODUCTS.filter((p) => matches(p));
    if (SORTS[state.sort]) list = [...list].sort(SORTS[state.sort]);
    const visible = new Set(list.map((p) => p.id));

    const flipState = animate && !reduced ? Flip.getState([...cards.values()]) : null;
    list.forEach((p) => grid.append(cards.get(p.id)));
    cards.forEach((el, id) => {
      el.style.display = visible.has(id) ? "" : "none";
      if (!visible.has(id)) grid.append(el);
    });

    if (flipState) {
      Flip.from(flipState, {
        duration: 0.75,
        ease: "power3.inOut",
        stagger: 0.012,
        absolute: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.85 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "power3.out" }),
        onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.85, duration: 0.35, ease: "power2.in" }),
        onComplete: () => ScrollTrigger.refresh(),
      });
    } else if (!first) {
      ScrollTrigger.refresh();
    }

    // Broj rezultata (kratko prebrojavanje)
    if (reduced || first) countEl.textContent = list.length;
    else {
      const o = { v: Number(countEl.textContent) || 0 };
      gsap.to(o, { v: list.length, duration: 0.6, ease: "power2.out", onUpdate: () => (countEl.textContent = Math.round(o.v)) });
    }
    applyBtn.textContent = `Prikaži ${list.length}`;
    emptyEl.hidden = list.length > 0;

    // Brojači uz opcije: koliko proizvoda daje ta opcija uz ostale odabrane filtre
    GROUPS.forEach((g) => {
      const base = PRODUCTS.filter((p) => matches(p, g.key));
      Object.keys(g.options).forEach((v) => {
        const n = base.filter((p) => g.has(p, v)).length;
        const el = groupsEl.querySelector(`[data-count-for="${g.key}:${v}"]`);
        el.textContent = n;
        el.closest(".f-opt").classList.toggle("is-empty", n === 0 && !state.f[g.key].has(v));
      });
    });

    // Aktivni filtri kao čipovi
    const active = GROUPS.flatMap((g) => [...state.f[g.key]].map((v) => ({ key: g.key, v, label: g.options[v] })));
    chipsEl.innerHTML = active.map((a) => `<button type="button" class="chip" data-remove="${a.key}:${a.v}">${a.label}<span aria-hidden="true">×</span><span class="visually-hidden">Ukloni filtar</span></button>`).join("")
      + (active.length > 1 ? `<button type="button" class="chip chip--clear" data-clear-inline>Očisti sve</button>` : "");
    if (animate && !reduced) gsap.from(chipsEl.children, { y: 10, autoAlpha: 0, duration: 0.35, stagger: 0.04 });
    badge.hidden = active.length === 0;
    badge.textContent = active.length;

    // URL pamti filtre (link se može podijeliti)
    const q = new URLSearchParams();
    GROUPS.forEach((g) => state.f[g.key].size && q.set(g.key, [...state.f[g.key]].join(",")));
    if (state.sort !== "featured") q.set("sort", state.sort);
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
    first = false;
  }
  apply(false);

  /* ---------- Ladica s filtrima (mobitel) ---------- */
  const mq = window.matchMedia("(max-width: 960px)");
  let open = false;
  let releaseFocus = null;
  let lastFocus = null;
  function setOpen(v) {
    if (v === open || (v && !mq.matches)) return;
    open = v;
    lockScroll(lenis, v);
    backdrop.hidden = !v;
    panel.classList.toggle("is-open", v);
    releaseFocus?.();
    releaseFocus = v ? trapFocus(panel) : null;
    if (v) {
      lastFocus = document.activeElement;
      panel.querySelector(".filters-close")?.focus();
    } else {
      lastFocus?.focus?.();
    }
    if (reduced) return;
    if (v) {
      gsap.fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: "expo.out" });
      gsap.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 });
    } else {
      gsap.set(panel, { clearProps: "transform" });
    }
  }
  root.querySelector("[data-filters-open]").addEventListener("click", () => setOpen(true));
  root.querySelectorAll("[data-filters-close]").forEach((b) => b.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (e) => e.key === "Escape" && setOpen(false));
  mq.addEventListener("change", () => !mq.matches && setOpen(false));

  /* ---------- Odbrojavanje do kraja Black Fridaya ---------- */
  const cd = document.querySelector("[data-countdown]");
  if (cd) {
    const end = new Date(cd.dataset.countdown).getTime();
    const slots = Object.fromEntries([...cd.querySelectorAll("[data-cd]")].map((el) => [el.dataset.cd, el]));
    const tick = () => {
      const diff = Math.max(0, end - Date.now());
      const vals = { d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60, s: Math.floor(diff / 1e3) % 60 };
      Object.entries(vals).forEach(([k, v]) => {
        const txt = String(v).padStart(2, "0");
        if (slots[k].textContent === txt) return;
        slots[k].textContent = txt;
        if (!reduced) gsap.fromTo(slots[k], { yPercent: -40, autoAlpha: 0.2 }, { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: "power3.out" });
      });
      if (diff === 0) cd.setAttribute("aria-label", "Ponuda je završila");
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Darivanje: ambalaža lebdi ---------- */
  document.querySelectorAll("[data-gift]").forEach((el) => {
    const p = byId(el.dataset.gift);
    if (p) el.innerHTML = packshot(p, { background: false });
    if (reduced) return;
    const amt = Number(el.dataset.float) * 100;
    gsap.fromTo(el, { yPercent: -amt }, {
      yPercent: amt,
      ease: "none",
      scrollTrigger: { trigger: ".gift", start: "top bottom", end: "bottom top", scrub: true },
    });
  });

  /* ---------- Nedavno pogledani ---------- */
  const recent = getRecent();
  const recentEl = document.querySelector("[data-recent]");
  if (!recent.length) document.querySelector("[data-recent-title]").textContent = "Možda će vam se svidjeti";
  recentEl.innerHTML = (recent.length ? recent.slice(0, 4) : query("best:4")).map((p) => productCard(p)).join("");
  initTilt(ctx, recentEl);
}
