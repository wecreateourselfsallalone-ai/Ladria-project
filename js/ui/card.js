import { formatPrice } from "../data/products.js";
import { packshot } from "./packshot.js";
import { icon } from "./icons.js";

export const productUrl = (p) => `product.html?id=${encodeURIComponent(p.id)}`;

export function stars(rating) {
  return `<span class="rating" aria-label="Ocjena ${rating.toFixed(1)} od 5">${icon.star}<span>${rating.toFixed(1)}</span></span>`;
}

/** Kartica proizvoda. Dodavanje u košaricu ide preko data-add-to-cart (core/cart.js). */
export function productCard(p, { tilt = true } = {}) {
  const badges = [p.badge, p.tag].filter(Boolean)
    .map((b) => `<span class="badge${b === "Novo" ? " badge--new" : ""}">${b}</span>`).join("");
  return `
  <article class="card" data-product="${p.id}">
    <a class="card-media" href="${productUrl(p)}" ${tilt ? "data-tilt" : ""} aria-label="${p.name}">
      <div class="card-pack" data-fly-source>${packshot(p)}</div>
      ${badges ? `<div class="card-badges">${badges}</div>` : ""}
    </a>
    <div class="card-body">
      ${typeof p.rating === "number" ? `<div class="card-meta">${stars(p.rating)}<span class="card-reviews">${p.reviews} recenzija</span></div>` : ""}
      <h3 class="card-title"><a href="${productUrl(p)}">${p.name}</a></h3>
      <div class="card-foot">
        <span class="card-price">${formatPrice(p.price)}</span>
        <button class="card-add" type="button" data-add-to-cart="${p.id}" data-magnetic aria-label="Dodaj ${p.name} u košaricu">
          <span class="card-add-label">Dodaj</span>${icon.plus}
        </button>
      </div>
    </div>
  </article>`;
}
