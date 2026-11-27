// Svi proizvodi na jednom mjestu. Iz ovoga se generiraju kartice, shop, stranica proizvoda i košarica.
// Nazivi i cijene prema rekonstrukciji ladria.hr; broj recenzija (osim Eye Patches),
// opisi i proizvodi označeni s "placeholder" su izmišljeni za prototip.
//
// pack: izgled ilustracije ambalaže (js/ui/packshot.js)
//   shape: jar | tube | dropper | mist | patches | sachet | box | duo
//   body / cap: boje ambalaže, tint: pozadina, short: kratki natpis na etiketi

export const SKIN = { normalna: "Normalna", masna: "Masna", mjesovita: "Mješovita", suha: "Suha" };
export const TYPES = { cleanser: "Cleanser", cream: "Cream", oil: "Oil", mist: "Mist", serum: "Serum", mask: "Maske", eye: "Eye care" };
export const SETS = { SEAcrets: "SEAcrets", KIT: "KIT", DUO: "DUO", "Travel Essentials": "Travel Essentials" };
export const CONCERNS = {
  hidratacija: "Hidratacija",
  "anti-age": "Anti-age",
  osjetljiva: "Osjetljiva koža",
  podbuhlost: "Podbuhlost i tamni krugovi",
  sjaj: "Blistavost",
};

const ALL_SKIN = ["normalna", "masna", "mjesovita", "suha"];

export const PRODUCTS = [
  // ---------- SEAcrets setovi ----------
  {
    id: "seacrets-masna", name: "L'ADRIA SEAcrets za masnu kožu", price: 102.9, rating: 4.9, reviews: 186,
    type: null, set: "SEAcrets", skin: ["masna"], concerns: ["hidratacija"],
    desc: "Kompletna rutina za masnu kožu: čišćenje, tonizacija i lagana hidratacija.",
    pack: { shape: "box", body: "#2F6F7E", cap: "#E9F0F1", tint: "#DCEBEC", short: "SEAcrets · Masna" },
  },
  {
    id: "seacrets-mjesovita-masna", name: "L'ADRIA SEAcrets za mješovitu do masnu kožu", price: 129.9, rating: 4.8, reviews: 142,
    type: null, set: "SEAcrets", skin: ["mjesovita", "masna"], concerns: ["hidratacija"],
    desc: "Rutina koja balansira T-zonu i njeguje suhlja područja lica.",
    pack: { shape: "box", body: "#3F7F8C", cap: "#F7F3EC", tint: "#E3EEEF", short: "SEAcrets · Mješovita" },
  },
  {
    id: "seacrets-mjesovita-suha", name: "L'ADRIA SEAcrets za mješovitu do suhu kožu", price: 129.9, rating: 4.9, reviews: 121,
    type: null, set: "SEAcrets", skin: ["mjesovita", "suha"], concerns: ["hidratacija"],
    desc: "Bogatija hidratacija za kožu koja zateže, uz lagane teksture za T-zonu.",
    pack: { shape: "box", body: "#6A8FA0", cap: "#F7F3EC", tint: "#E6EDF0", short: "SEAcrets · Mješ./suha" },
  },
  {
    id: "seacrets-normalna", name: "L'ADRIA SEAcrets za normalnu kožu", price: 102.9, rating: 4.9, reviews: 167,
    type: null, set: "SEAcrets", skin: ["normalna"], concerns: ["hidratacija", "sjaj"],
    desc: "Svakodnevna rutina koja održava ravnotežu i prirodni sjaj kože.",
    pack: { shape: "box", body: "#8FB2B8", cap: "#0E1E2B", tint: "#EAF1F1", short: "SEAcrets · Normalna" },
  },
  {
    id: "seacrets-suha", name: "L'ADRIA SEAcrets za suhu kožu", price: 104.9, rating: 4.8, reviews: 98,
    type: null, set: "SEAcrets", skin: ["suha"], concerns: ["hidratacija", "anti-age"], tag: "Lifting efekt",
    desc: "Hranjiva rutina s lifting efektom za suhu i zategnutu kožu.",
    pack: { shape: "box", body: "#C9B79F", cap: "#2F6F7E", tint: "#F1EADF", short: "SEAcrets · Suha" },
  },

  // ---------- KIT ----------
  {
    id: "stress-less-kit", name: "Stress Less KIT", price: 108.7, rating: 5.0, reviews: 64, badge: "Novo",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["osjetljiva", "hidratacija"],
    desc: "Umirujući ritual za kožu pod stresom, umor i crvenilo.",
    pack: { shape: "box", body: "#D9CBB8", cap: "#2F6F7E", tint: "#F3EDE4", short: "Stress Less KIT" },
  },
  {
    id: "hydra-boost-kit", name: "Hydra Boost KIT", price: 98.7, rating: 5.0, reviews: 41, badge: "Novo",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Slojevita hidratacija morskim algama za dehidriranu kožu.",
    pack: { shape: "box", body: "#5E9AA6", cap: "#F7F3EC", tint: "#DFEDEF", short: "Hydra Boost KIT" },
  },
  {
    id: "ultimate-glow-kit", name: "Ultimate Glow KIT", price: 128.7, rating: 5.0, reviews: 37, badge: "Novo",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["sjaj"],
    desc: "Za ujednačen ten i blistavost koja traje cijeli dan.",
    pack: { shape: "box", body: "#D8B78A", cap: "#0E1E2B", tint: "#F5ECDD", short: "Ultimate Glow KIT" },
  },
  {
    id: "anti-age-kit", name: "Anti-Age KIT", price: 100.7, rating: 5.0, reviews: 52, badge: "Novo",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["anti-age"],
    desc: "Regeneracija i elastičnost uz morski kolagen.",
    pack: { shape: "box", body: "#0E1E2B", cap: "#D8B78A", tint: "#E4E8EB", short: "Anti-Age KIT" },
  },
  {
    id: "summer-care-kit", name: "Summer Care KIT", price: 81.7, rating: 4.9, reviews: 58,
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Mali proizvodi, velika zaštita: sve za kožu na suncu.",
    pack: { shape: "box", body: "#E7C89A", cap: "#2F6F7E", tint: "#F7EEDD", short: "Summer Care KIT" },
  },
  {
    id: "after-sun-kit", name: "After Sun KIT", price: 101.7, rating: 4.9, reviews: 44,
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["osjetljiva", "hidratacija"],
    desc: "Rutina koja hladi, umiruje i vraća vlagu nakon dana na suncu.",
    pack: { shape: "box", body: "#7FB0B5", cap: "#F7F3EC", tint: "#E2EFF0", short: "After Sun KIT" },
  },

  // ---------- DUO i Travel ----------
  {
    id: "skin-revival-duo", name: "Skin Revival DUO", price: 76.8, rating: 4.9, reviews: 73,
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["anti-age", "sjaj"],
    desc: "Serum i krema koji zajedno obnavljaju umornu kožu.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#F4F1EA", cap: "#2F6F7E", tint: "#E3EEEF", short: "Skin Revival" },
  },
  {
    id: "body-duo", name: "Body DUO", price: 54.9, rating: 4.8, reviews: 88, line: "body",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Gel za tuširanje i losion za tijelo s mediteranskim biljem. (placeholder)",
    pack: { shape: "duo", items: ["mist", "tube"], body: "#E9F0F1", cap: "#0E1E2B", tint: "#F1ECE3", short: "Body line" },
  },
  {
    id: "lip-care-duo", name: "Lip Care DUO", price: 27.9, rating: 4.9, reviews: 66,
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Mekše, glađe i sjajnije usne uz masku i balzam.",
    pack: { shape: "duo", items: ["jar", "tube"], body: "#EBC3BC", cap: "#F7F3EC", tint: "#F6E7E3", short: "Lip Care", small: true },
  },
  {
    id: "travel-essentials", name: "Travel Essentials", price: 39.9, rating: 4.8, reviews: 53,
    type: null, set: "Travel Essentials", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Najdraži proizvodi u putnim veličinama. (placeholder)",
    pack: { shape: "box", body: "#F7F3EC", cap: "#2F6F7E", tint: "#E9F0F1", short: "Travel Essentials" },
  },

  // ---------- Pojedinačni proizvodi ----------
  {
    id: "eye-patches", name: "Eye Patches", price: 29.9, loyaltyPrice: 17.94, rating: 4.8, reviews: 1115, badge: "Bestseller",
    type: "eye", set: null, skin: ALL_SKIN, concerns: ["podbuhlost", "hidratacija", "anti-age"],
    desc: "Gelasti jastučići natopljeni revitalizirajućim serumom.",
    benefits: ["Smanjuje podbuhlost", "Lifting efekt", "Dubinska hidratacija", "Umiruje", "Ugodno hladi"],
    pack: { shape: "patches", body: "#F7F3EC", cap: "#0E1E2B", tint: "#E9F0F1", short: "Eye Patches" },
  },
  {
    id: "regenerative-sheet-masks", name: "Regenerative Sheet Masks", price: 49.9, rating: 4.8, reviews: 402,
    type: "mask", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "anti-age"],
    desc: "Sheet maske natopljene morskim esencijama za brzu regeneraciju.",
    pack: { shape: "sachet", body: "#2F6F7E", cap: "#F7F3EC", tint: "#DCEBEC", short: "Sheet Mask" },
  },
  {
    id: "regenerative-cream", name: "Regenerative Cream", price: 23.9, rating: 4.8, reviews: 536,
    type: "cream", set: null, skin: ALL_SKIN, concerns: ["anti-age", "hidratacija"],
    desc: "Bogata regenerirajuća krema s morskim algama i kolagenom.",
    pack: { shape: "jar", body: "#F7F3EC", cap: "#2F6F7E", tint: "#E3EEEF", short: "Regenerative Cream" },
  },
  {
    id: "eye-cream", name: "Eye Cream", price: 28.9, rating: 4.8, reviews: 389,
    type: "eye", set: null, skin: ALL_SKIN, concerns: ["podbuhlost", "anti-age"],
    desc: "Dubinski njegujuća morska okoloočna krema.",
    pack: { shape: "tube", body: "#F4F1EA", cap: "#2F6F7E", tint: "#ECE6DA", short: "Eye Cream", small: true },
  },
  {
    id: "hydrating-cleanser", name: "Hydrating Cleanser", price: 19.9, rating: 4.8, reviews: 274,
    type: "cleanser", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "osjetljiva"],
    desc: "Nježan gel za čišćenje koji ne isušuje kožu.",
    pack: { shape: "tube", body: "#E9F0F1", cap: "#0E1E2B", tint: "#DCEBEC", short: "Hydrating Cleanser" },
  },
  {
    id: "instant-revitalizing-serum", name: "Instant Revitalizing Serum", price: 24.9, rating: 4.9, reviews: 213,
    type: "serum", set: null, skin: ALL_SKIN, concerns: ["sjaj", "hidratacija"],
    desc: "Lagani serum za trenutnu svježinu i blistavost.",
    pack: { shape: "dropper", body: "#8FB2B8", cap: "#0E1E2B", tint: "#E6EFF0", short: "Revitalizing Serum" },
  },
  {
    id: "restorative-mist", name: "Restorative Mist", price: 21.9, rating: 4.8, reviews: 156,
    type: "mist", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "osjetljiva"],
    desc: "Osvježavajuća maglica s morskom vodom za hidrataciju tijekom dana.",
    pack: { shape: "mist", body: "#DCEBEC", cap: "#2F6F7E", tint: "#EEF4F4", short: "Restorative Mist" },
  },
  {
    id: "nourishing-face-oil", name: "Nourishing Face Oil", price: 32.9, rating: 4.9, reviews: 118,
    type: "oil", set: null, skin: ["suha", "normalna"], concerns: ["anti-age", "sjaj"],
    desc: "Hranjivo ulje s mediteranskim biljem. (placeholder)",
    pack: { shape: "dropper", body: "#C99E5F", cap: "#F7F3EC", tint: "#F3EADB", short: "Face Oil" },
  },
  {
    id: "lip-mask", name: "Lip Mask", price: 16.9, rating: 5.0, reviews: 91, badge: "Limited edition",
    type: "mask", set: null, skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Noćna maska za usne s ograničenom serijom okusa. (placeholder)",
    pack: { shape: "jar", body: "#EBC3BC", cap: "#F7F3EC", tint: "#F6E7E3", short: "Lip Mask", small: true },
  },
];

const map = new Map(PRODUCTS.map((p) => [p.id, p]));
export const byId = (id) => map.get(id);

export function formatPrice(n) {
  return "€" + n.toFixed(2).replace(".", ",");
}

/** Filtrira proizvode prema izrazu iz data-product-grid: "all", "ids:a,b", "set:KIT", "type:cream", "best". */
export function query(expr = "all") {
  const [kind, value = ""] = expr.split(":");
  switch (kind) {
    case "ids": return value.split(",").map((s) => byId(s.trim())).filter(Boolean);
    case "set": return PRODUCTS.filter((p) => p.set === value);
    case "type": return PRODUCTS.filter((p) => p.type === value);
    case "best": return [...PRODUCTS].sort((a, b) => b.reviews - a.reviews).slice(0, Number(value) || 4);
    default: return PRODUCTS;
  }
}
