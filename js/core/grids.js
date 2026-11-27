import { query } from "../data/products.js";
import { productCard } from "../ui/card.js";

// Puni svaki [data-product-grid="izraz"] karticama (izraz: all | best:4 | set:KIT | ids:a,b …)
export function renderGrids(root = document) {
  root.querySelectorAll("[data-product-grid]").forEach((el) => {
    el.innerHTML = query(el.dataset.productGrid).map((p) => productCard(p)).join("");
  });
}
