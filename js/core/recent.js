// Nedavno pogledani proizvodi (localStorage, najviše 8)
import { byId } from "../data/products.js";

const KEY = "ladria-recent";

export function getRecent() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY)) || [];
    return ids.map(byId).filter(Boolean);
  } catch {
    return [];
  }
}

export function pushRecent(id) {
  try {
    const ids = (JSON.parse(localStorage.getItem(KEY)) || []).filter((x) => x !== id);
    ids.unshift(id);
    localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 8)));
  } catch {}
}
