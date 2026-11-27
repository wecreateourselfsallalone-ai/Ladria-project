// Košarica: stanje u localStorage, ladica sa strane, animacija "leta" proizvoda u košaricu.
// Bilo koji gumb s data-add-to-cart="id" (ili "id1,id2") dodaje proizvode.

import { PRODUCTS, byId, formatPrice, query } from "../data/products.js";
import { packshot } from "../ui/packshot.js";
import { icon } from "../ui/icons.js";
import { productUrl } from "../ui/card.js";
import { lockScroll } from "./smooth.js";
import { trapFocus } from "../lib/focus.js";
import { announce } from "./toast.js";

const KEY = "ladria-cart";
export const TIERS = [
  { at: 40, label: "Dvostruki loyalty bodovi" },
  { at: 90, label: "Gratis Regenerative Cream" },
  { at: 150, label: "Gratis Eye Care DUO" },
];

const listeners = new Set();
let items = load();

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((i) => byId(i.id) && i.qty > 0) : [];
  } catch {
    return [];
  }
}
function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  listeners.forEach((fn) => fn(items));
}

export const cart = {
  get items() {
    return items;
  },
  count: () => items.reduce((n, i) => n + i.qty, 0),
  total: () => items.reduce((s, i) => s + byId(i.id).price * i.qty, 0),
  add(id, qty = 1) {
    const it = items.find((i) => i.id === id);
    if (it) it.qty += qty;
    else items.push({ id, qty });
    commit();
  },
  set(id, qty) {
    items = qty > 0 ? items.map((i) => (i.id === id ? { ...i, qty } : i)) : items.filter((i) => i.id !== id);
    commit();
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

// Sinkronizacija između tabova
window.addEventListener("storage", (e) => {
  if (e.key === KEY) {
    items = load();
    listeners.forEach((fn) => fn(items));
  }
});

export function initCart({ gsap, env, lenis }) {
  const reduced = env.reducedMotion;
  const root = document.querySelector("[data-cart]");
  const panel = root.querySelector(".cart-panel");
  const body = root.querySelector("[data-cart-body]");
  const foot = root.querySelector("[data-cart-foot]");
  const tiersEl = root.querySelector("[data-cart-tiers]");
  const totalEl = root.querySelector("[data-cart-total]");
  const counts = () => document.querySelectorAll("[data-cart-count]");
  const cartIcon = () => document.querySelector(".cart-btn .cart-icon");
  let open = false;
  let lastFocus = null;

  /* ---------- Render ---------- */
  function renderTiers(total) {
    const max = TIERS[TIERS.length - 1].at;
    const next = TIERS.find((t) => total < t.at);
    const msg = next
      ? `Još <strong>${formatPrice(next.at - total)}</strong> do: ${next.label}`
      : `Ostvarene su sve pogodnosti. Uživaj!`;
    tiersEl.innerHTML = `
      <p class="tiers-msg">${msg}</p>
      <div class="tiers-bar"><span class="tiers-fill" style="--p:${Math.min(1, total / max)}"></span>
        ${TIERS.map((t) => `<span class="tiers-mark${total >= t.at ? " is-done" : ""}" style="--at:${t.at / max}" title="${t.label}"></span>`).join("")}
      </div>`;
  }

  function renderEmpty() {
    const picks = query("best:2");
    body.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty-wave">${icon.wave}</div>
        <p class="cart-empty-title">Košarica je prazna</p>
        <p class="cart-empty-text">Zaroni u naše bestsellere:</p>
        <ul class="cart-list">${picks.map((p) => line(p, null)).join("")}</ul>
        <a class="link-arrow" href="shop.html">Istraži cijeli shop ${icon.arrow}</a>
      </div>`;
  }

  function line(p, qty) {
    const controls = qty == null
      ? `<button class="btn btn--small" type="button" data-add-to-cart="${p.id}">Dodaj</button>`
      : `<div class="qty" role="group" aria-label="Količina">
           <button type="button" data-qty="${p.id}" data-delta="-1" aria-label="Smanji količinu">${icon.minus}</button>
           <span>${qty}</span>
           <button type="button" data-qty="${p.id}" data-delta="1" aria-label="Povećaj količinu">${icon.plus}</button>
         </div>
         <button class="cart-remove" type="button" data-remove="${p.id}">Ukloni</button>`;
    return `
      <li class="cart-line" data-line="${p.id}">
        <a class="cart-thumb" href="${productUrl(p)}" tabindex="-1" aria-hidden="true">${packshot(p)}</a>
        <div class="cart-info">
          <a class="cart-name" href="${productUrl(p)}">${p.name}</a>
          <span class="cart-price">${formatPrice(qty ? p.price * qty : p.price)}</span>
          <div class="cart-controls">${controls}</div>
        </div>
      </li>`;
  }

  function render() {
    const total = cart.total();
    const count = cart.count();
    counts().forEach((el) => (el.textContent = count));
    document.querySelector(".cart-btn")?.classList.toggle("has-items", count > 0);
    renderTiers(total);
    totalEl.textContent = formatPrice(total);
    foot.hidden = count === 0;
    if (!count) return renderEmpty();
    body.innerHTML = `<ul class="cart-list">${items.map((i) => line(byId(i.id), i.qty)).join("")}</ul>`;
  }
  cart.subscribe(render);
  render();

  /* ---------- Otvaranje / zatvaranje ---------- */
  let releaseFocus = null;
  function setOpen(v) {
    if (v === open) return;
    open = v;
    lockScroll(lenis, v);
    releaseFocus?.();
    releaseFocus = v ? trapFocus(panel) : null;
    if (v) {
      lastFocus = document.activeElement;
      root.hidden = false;
      panel.querySelector("[data-cart-close]").focus();
      if (reduced) return;
      gsap.fromTo(root.querySelector(".cart-backdrop"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
      gsap.fromTo(panel, { xPercent: 100 }, { xPercent: 0, duration: 0.7, ease: "expo.out" });
      gsap.fromTo(panel.querySelectorAll(".cart-line, .cart-tiers, .cart-empty > *"), { x: 40, autoAlpha: 0 },
        { x: 0, autoAlpha: 1, duration: 0.6, stagger: 0.05, delay: 0.15, ease: "power3.out" });
    } else {
      const done = () => {
        root.hidden = true;
        lastFocus?.focus?.();
      };
      if (reduced) return done();
      gsap.to(root.querySelector(".cart-backdrop"), { autoAlpha: 0, duration: 0.35 });
      gsap.to(panel, { xPercent: 100, duration: 0.5, ease: "power3.in", onComplete: done });
    }
  }

  /* ---------- Let u košaricu ---------- */
  const easeX = gsap.parseEase("power1.inOut");
  const easeY = gsap.parseEase("back.in(1.4)");

  function fly(source, done) {
    const target = cartIcon();
    if (!source || !target || reduced) return done();
    document.dispatchEvent(new CustomEvent("header:show"));
    const a = source.getBoundingClientRect();
    const clone = document.createElement("div");
    clone.className = "fly";
    clone.innerHTML = source.innerHTML;
    Object.assign(clone.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.append(clone);

    const proxy = { t: 0 };
    gsap.to(proxy, {
      t: 1,
      duration: 0.95,
      ease: "none",
      onUpdate() {
        // Cilj se računa svaki frame jer se header možda još spušta
        const b = target.getBoundingClientRect();
        const dx = b.left + b.width / 2 - (a.left + a.width / 2);
        const dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const t = proxy.t;
        const s = 1 - 0.9 * t;
        clone.style.transform = `translate(${dx * easeX(t)}px, ${dy * easeY(t)}px) scale(${s}) rotate(${t * 14}deg)`;
        clone.style.opacity = t > 0.85 ? (1 - t) / 0.15 : 1;
      },
      onComplete() {
        clone.remove();
        gsap.fromTo(target, { scale: 1.35 }, { scale: 1, duration: 0.7, ease: "elastic.out(1, 0.4)" });
        done();
      },
    });
  }

  function addFrom(el) {
    const ids = el.dataset.addToCart.split(",").map((s) => s.trim()).filter((id) => byId(id));
    ids.forEach((id, i) => {
      const card = el.closest("[data-product]")?.dataset.product === id ? el.closest("[data-product]") : document.querySelector(`[data-product="${id}"]`);
      const source = card?.querySelector("[data-fly-source]") ?? el.closest(".cart-line")?.querySelector(".cart-thumb");
      setTimeout(() => {
        fly(source, () => {
          cart.add(id, Number(el.dataset.amount) || 1); // data-amount: količina (stranica proizvoda)
          announce(`${byId(id).name} dodan u košaricu`);
        });
      }, i * (reduced ? 0 : 160));
    });
    // Feedback na samom gumbu
    if (!reduced) gsap.fromTo(el, { scale: 0.9 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });
  }

  /* ---------- Događaji ---------- */
  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add-to-cart]");
    if (add) {
      e.preventDefault();
      return addFrom(add);
    }
    if (e.target.closest("[data-cart-open]")) return setOpen(true);
    if (e.target.closest("[data-cart-close]")) return setOpen(false);

    const q = e.target.closest("[data-qty]");
    if (q) {
      const it = items.find((i) => i.id === q.dataset.qty);
      if (it) cart.set(it.id, it.qty + Number(q.dataset.delta));
      return;
    }
    const rm = e.target.closest("[data-remove]");
    if (rm) {
      const li = rm.closest(".cart-line");
      const id = rm.dataset.remove;
      if (reduced) return cart.set(id, 0);
      gsap.to(li, { x: 60, autoAlpha: 0, height: 0, paddingBlock: 0, marginBlock: 0, duration: 0.45, ease: "power3.in", onComplete: () => cart.set(id, 0) });
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) setOpen(false);
  });

  return { open: () => setOpen(true), close: () => setOpen(false) };
}

export { PRODUCTS };
