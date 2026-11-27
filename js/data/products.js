// Svi proizvodi na jednom mjestu. Iz ovoga se generiraju kartice, shop, stranica proizvoda i košarica.
// Katalog prema ladria.hr (27. 11. 2026.): nazivi, cijene i opisi su pravi; izmišljeni proizvodi su uklonjeni.
// Ocjene i broj recenzija ima samo prvotni dio kataloga i izmišljeni su za prototip (osim Eye Patches);
// novi proizvodi ih nemaju, pa se kod njih ne prikazuju.
//
// img: fotografije proizvoda, jedno slovo po slici → img/proizvodi/<id>-<n>.webp
//   m = proizvod na prozirnoj pozadini (prva je glavna slika), f = fotografija preko cijelog kadra
//   (odakle je koja slika: _alati/slike-mapa.json)
// pack: oblik i boje za 3D prikaz (js/three/products3d.js) i rezervnu SVG ilustraciju (js/ui/packshot.js)
//   shape: jar | tube | dropper | mist | patches | sachet | box | duo
//   body / cap: boje ambalaže, tint: pozadina kartice, short: kratki natpis na etiketi

export const SKIN = { normalna: "Normalna", masna: "Masna", mjesovita: "Mješovita", suha: "Suha" };
export const TYPES = {
  cleanser: "Cleanser", balm: "Balzam i piling", cream: "Cream", serum: "Serum", oil: "Oil", mist: "Mist",
  mask: "Maske", eye: "Eye care", lip: "Usne", spf: "Zaštita od sunca", body: "Tijelo", accessory: "Dodaci",
};
export const SETS = { SEAcrets: "SEAcrets", KIT: "KIT", DUO: "DUO", "Travel Essentials": "Travel Essentials" };
export const CONCERNS = {
  hidratacija: "Hidratacija",
  "anti-age": "Anti-age",
  osjetljiva: "Osjetljiva koža",
  podbuhlost: "Podbuhlost i tamni krugovi",
  sjaj: "Blistavost",
  nepravilnosti: "Nepravilnosti i pore",
};

const ALL_SKIN = ["normalna", "masna", "mjesovita", "suha"];

// Body linija: četiri mirisa inspirirana vjetrovima i stanjima mora
const SCENTS = [
  { key: "bura-bluewave", name: "Bura Bluewave", body: "#8EC5D6", tint: "#E3F0F4" },
  { key: "jugo-seafoam", name: "Jugo Seafoam", body: "#7CC7AE", tint: "#E2F2EC" },
  { key: "bonaca-sandspell", name: "Bonaca Sandspell", body: "#E8B48C", tint: "#F7ECE2" },
  { key: "maestral-sunbloom", name: "Maestral Sunbloom", body: "#E7A9B4", tint: "#F8E9EC" },
];
const DUO_IMG = { "bura-bluewave": "mmf", "jugo-seafoam": "mm", "bonaca-sandspell": "mm", "maestral-sunbloom": "mmm" };

const TRAVEL = [
  { key: "masna", label: "masnu", skin: ["masna"], price: 99.9 },
  { key: "mjesovita-masna", label: "mješovitu do masnu", skin: ["mjesovita", "masna"], price: 109.9 },
  { key: "mjesovita-suha", label: "mješovitu do suhu", skin: ["mjesovita", "suha"], price: 109.9 },
  { key: "normalna", label: "normalnu", skin: ["normalna"], price: 99.9 },
  { key: "suha", label: "suhu", skin: ["suha"], price: 99.9 },
];

export const PRODUCTS = [
  // ---------- SEAcrets setovi ----------
  {
    id: "seacrets-masna", name: "L'ADRIA SEAcrets za masnu kožu", price: 102.9, rating: 4.9, reviews: 186, img: "mmm",
    type: null, set: "SEAcrets", skin: ["masna"], concerns: ["hidratacija", "nepravilnosti"],
    desc: "Kompletna rutina za masnu kožu: čišćenje, tonizacija i lagana hidratacija.",
    pack: { shape: "box", body: "#2F6F7E", cap: "#E9F0F1", tint: "#DCEBEC", short: "SEAcrets · Masna" },
  },
  {
    id: "seacrets-mjesovita-masna", name: "L'ADRIA SEAcrets za mješovitu do masnu kožu", price: 129.9, rating: 4.8, reviews: 142, img: "mmm",
    type: null, set: "SEAcrets", skin: ["mjesovita", "masna"], concerns: ["hidratacija"],
    desc: "Rutina koja balansira T-zonu i njeguje suhlja područja lica.",
    pack: { shape: "box", body: "#3F7F8C", cap: "#F7F3EC", tint: "#E3EEEF", short: "SEAcrets · Mješovita" },
  },
  {
    id: "seacrets-mjesovita-suha", name: "L'ADRIA SEAcrets za mješovitu do suhu kožu", price: 129.9, rating: 4.9, reviews: 121, img: "mm",
    type: null, set: "SEAcrets", skin: ["mjesovita", "suha"], concerns: ["hidratacija"],
    desc: "Bogatija hidratacija za kožu koja zateže, uz lagane teksture za T-zonu.",
    pack: { shape: "box", body: "#6A8FA0", cap: "#F7F3EC", tint: "#E6EDF0", short: "SEAcrets · Mješ./suha" },
  },
  {
    id: "seacrets-normalna", name: "L'ADRIA SEAcrets za normalnu kožu", price: 102.9, rating: 4.9, reviews: 167, img: "mmm",
    type: null, set: "SEAcrets", skin: ["normalna"], concerns: ["hidratacija", "sjaj"],
    desc: "Svakodnevna rutina koja održava ravnotežu i prirodni sjaj kože.",
    pack: { shape: "box", body: "#8FB2B8", cap: "#0E1E2B", tint: "#EAF1F1", short: "SEAcrets · Normalna" },
  },
  {
    id: "seacrets-suha", name: "L'ADRIA SEAcrets za suhu kožu", price: 104.9, rating: 4.8, reviews: 98, img: "mmm",
    type: null, set: "SEAcrets", skin: ["suha"], concerns: ["hidratacija", "anti-age"], tag: "Lifting efekt",
    desc: "Hranjiva rutina s lifting efektom za suhu i zategnutu kožu.",
    pack: { shape: "box", body: "#C9B79F", cap: "#2F6F7E", tint: "#F1EADF", short: "SEAcrets · Suha" },
  },

  // ---------- Travel Essentials: SEAcrets rutina u putnim veličinama, u L'ADRIA torbici ----------
  ...TRAVEL.map((t) => ({
    id: `travel-essentials-${t.key}`, name: `L'ADRIA Travel Essentials za ${t.label} kožu`, price: t.price, img: "mm",
    type: null, set: "Travel Essentials", skin: t.skin, concerns: ["hidratacija"],
    desc: `Cijela SEAcrets rutina za ${t.label} kožu u putnim veličinama, spremljena u L'ADRIA kozmetičku torbicu.`,
    pack: { shape: "box", body: "#BFE0E2", cap: "#2F6F7E", tint: "#E6F2F2", short: "Travel Essentials" },
  })),

  // ---------- KIT ----------
  {
    id: "stress-less-kit", name: "Stress Less KIT", price: 108.7, rating: 5.0, reviews: 64, badge: "Novo", img: "mmm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["osjetljiva", "hidratacija"],
    desc: "Njega kože pretvorena u opuštajući morski ritual za svježinu lica i odmorniji pogled.",
    pack: { shape: "box", body: "#D9CBB8", cap: "#2F6F7E", tint: "#F3EDE4", short: "Stress Less KIT" },
  },
  {
    id: "hydra-boost-kit", name: "Hydra Boost KIT", price: 98.7, rating: 5.0, reviews: 41, badge: "Novo", img: "mm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Ritual njege za dubinski hidratiziranu, nahranjenu i mladoliku kožu.",
    pack: { shape: "box", body: "#5E9AA6", cap: "#F7F3EC", tint: "#DFEDEF", short: "Hydra Boost KIT" },
  },
  {
    id: "ultimate-glow-kit", name: "Ultimate Glow KIT", price: 128.7, rating: 5.0, reviews: 37, badge: "Novo", img: "mm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["sjaj"],
    desc: "Potpuni glow ritual: intenzivna hidratacija, manje vidljive tamne mrlje i blistav ten.",
    pack: { shape: "box", body: "#D8B78A", cap: "#0E1E2B", tint: "#F5ECDD", short: "Ultimate Glow KIT" },
  },
  {
    id: "anti-age-kit", name: "Anti-Age KIT", price: 100.7, rating: 5.0, reviews: 52, badge: "Novo", img: "mm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["anti-age"],
    desc: "Cjelovit ritual za njegovanu, zaglađenu i mladoliku kožu, inspiriran blagodatima Jadrana.",
    pack: { shape: "box", body: "#0E1E2B", cap: "#D8B78A", tint: "#E4E8EB", short: "Anti-Age KIT" },
  },
  {
    id: "summer-care-kit", name: "Summer Care KIT", price: 81.7, rating: 4.9, reviews: 58, img: "mfm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Osvježavajući ljetni ritual: jutro uz Eye Patches, zaštita od sunca i maglica tijekom dana.",
    pack: { shape: "box", body: "#E7C89A", cap: "#2F6F7E", tint: "#F7EEDD", short: "Summer Care KIT" },
  },
  {
    id: "after-sun-kit", name: "After Sun KIT", price: 101.7, rating: 4.9, reviews: 44, img: "mm",
    type: null, set: "KIT", skin: ALL_SKIN, concerns: ["osjetljiva", "hidratacija"],
    desc: "Rutina koja hladi, umiruje i vraća vlagu nakon cijelog dana na plaži.",
    pack: { shape: "box", body: "#7FB0B5", cap: "#F7F3EC", tint: "#E2EFF0", short: "After Sun KIT" },
  },

  // ---------- DUO ----------
  {
    id: "skin-revival-duo", name: "Skin Revival DUO", price: 76.8, rating: 4.9, reviews: 73, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["anti-age", "sjaj"],
    desc: "Dva najpotentnija anti-age sastojka u jednom DUO-u za sjaj i elastičnost kože.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#F4F1EA", cap: "#2F6F7E", tint: "#E3EEEF", short: "Skin Revival" },
  },
  {
    id: "hydra-boost-duo", name: "Hydra Boost DUO", price: 48.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Regenerative Cream i Instant Revitalizing Serum za regeneraciju i ultra hidratiziranu kožu.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#F7F3EC", cap: "#2F6F7E", tint: "#E3EEEF", short: "Hydra Boost" },
  },
  {
    id: "cream-duo", name: "Cream DUO", price: 52.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["anti-age", "hidratacija"],
    desc: "Regenerative Cream i Eye Cream za dubinsku njegu i regeneraciju kože.",
    pack: { shape: "duo", items: ["jar", "jar"], body: "#F7F3EC", cap: "#2F6F7E", tint: "#ECE6DA", short: "Cream DUO" },
  },
  {
    id: "clear-skin-duo", name: "Clear Skin DUO", price: 48.8, img: "mm",
    type: null, set: "DUO", skin: ["mjesovita", "masna"], concerns: ["nepravilnosti", "sjaj"],
    desc: "Clarifying Serum i Harmonizing Cream za uravnoteženu kožu i ujednačen, blistav ten.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#FFFFFF", cap: "#2F8F96", tint: "#E2F0F0", short: "Clear Skin" },
  },
  {
    id: "anti-age-duo", name: "Anti-Age DUO", price: 50.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["anti-age"],
    desc: "Regenerative Cream i Rejuvenating Oil za regeneraciju, revitalizaciju i glatku kožu.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#F7F3EC", cap: "#1F5F78", tint: "#E1EAEE", short: "Anti-Age DUO" },
  },
  {
    id: "makeup-prep-duo", name: "MakeUp Prep DUO", price: 53.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija", "sjaj"],
    desc: "Eye Cream i Instant Revitalizing Serum: koža pripremljena za šminku baš kao kod vizažista.",
    pack: { shape: "duo", items: ["dropper", "jar"], body: "#F7F3EC", cap: "#2F6F7E", tint: "#EEE8EC", short: "MakeUp Prep" },
  },
  {
    id: "teen-skin-duo", name: "Teen Skin DUO", price: 41.8, img: "mm",
    type: null, set: "DUO", skin: ["mjesovita", "masna"], concerns: ["nepravilnosti"],
    desc: "Purifying Cleanser i Restorative Mist za mladenačku kožu sklonu nepravilnostima i masnoći.",
    pack: { shape: "duo", items: ["mist", "tube"], body: "#F4F6F6", cap: "#2F6F7E", tint: "#E5F0F0", short: "Teen Skin" },
  },
  {
    id: "eye-care-duo", name: "Eye Care DUO", price: 58.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["podbuhlost", "anti-age"],
    desc: "Eye Patches i Eye Cream za njegu i revitalizaciju okoloočnog područja.",
    pack: { shape: "duo", items: ["jar", "jar"], body: "#F7F3EC", cap: "#2F6F7E", tint: "#E9F0F1", short: "Eye Care" },
  },
  {
    id: "double-cleansing-duo", name: "Double Cleansing DUO", price: 42.8, img: "mmm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["nepravilnosti", "hidratacija"],
    desc: "Cleansing Balm i gel za čišćenje koji najbolje odgovara tvojoj koži: temeljito, a nježno čišćenje.",
    pack: { shape: "duo", items: ["jar", "tube"], body: "#2FB3B0", cap: "#F7F3EC", tint: "#DFF0EF", short: "Double Cleansing" },
  },
  {
    id: "sun-care-duo", name: "Sun Care DUO", price: 51.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija", "osjetljiva"],
    desc: "Sun Fluid SPF 50+ i Restorative Mist: prozračna zaštita i osvježavajuća hidratacija.",
    pack: { shape: "duo", items: ["mist", "tube"], body: "#F4F6F6", cap: "#1C3F8C", tint: "#E3EAF5", short: "Sun Care" },
  },
  {
    id: "sun-guard-glow-duo", name: "Sun Guard Glow DUO", price: 79.8, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["sjaj"],
    desc: "Sun Fluid SPF 50+ i Vitamin C Ritual: snažna UV zaštita i blistava njega kože.",
    pack: { shape: "duo", items: ["tube", "tube"], body: "#F4F6F6", cap: "#1C3F8C", tint: "#F3EEDC", short: "Sun Guard Glow" },
  },
  {
    id: "limited-edition-hydra-boost-duo", name: "Limited edition – Hydra Boost DUO", price: 59.9, badge: "Limited edition", img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Najprodavaniji L'ADRIA DUO u poklon kutiji s motivom morskih dubina.",
    pack: { shape: "box", body: "#1FA3AE", cap: "#F7F3EC", tint: "#DDEFF1", short: "Hydra Boost DUO" },
  },
  {
    id: "limited-edition-cream-duo", name: "Limited edition – Cream DUO", price: 59.9, badge: "Limited edition", img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["anti-age", "hidratacija"],
    desc: "Cream DUO za regeneraciju i dubinsku njegu kože u poklon kutiji.",
    pack: { shape: "box", body: "#1FA3AE", cap: "#F7F3EC", tint: "#DDEFF1", short: "Cream DUO" },
  },
  {
    id: "lip-care-duo", name: "Lip Care DUO", price: 39.8, rating: 4.9, reviews: 66, img: "mm",
    type: null, set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Lip Mask i Lip Oil: hidratacija, glatkoća i sjaj za mekše, punije usne.",
    pack: { shape: "duo", items: ["jar", "tube"], body: "#EBC3BC", cap: "#F7F3EC", tint: "#F6E7E3", short: "Lip Care", small: true },
  },

  // ---------- Body line ----------
  ...SCENTS.map((s) => ({
    id: `${s.key}-duo`, name: `${s.name} DUO`, price: 49.8, img: DUO_IMG[s.key], line: "body",
    type: "body", set: "DUO", skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: `Body Polish i Shower Gel mirisa ${s.name}: potpuni doživljaj mediteranskog luksuza za tijelo.`,
    pack: { shape: "duo", items: ["jar", "tube"], body: s.body, cap: "#FFFFFF", tint: s.tint, short: s.name },
  })),
  ...SCENTS.map((s) => ({
    id: `body-polish-${s.key}`, name: `Body Polish ${s.name}`, price: 29.9, img: "m", line: "body",
    type: "body", set: null, skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: `Piling za tijelo za iznimno glatku, nahranjenu i parfemiranu kožu, mirisa ${s.name}.`,
    pack: { shape: "jar", body: s.body, cap: "#FFFFFF", tint: s.tint, short: "Body Polish", wide: true },
  })),
  ...SCENTS.map((s) => ({
    id: `shower-gel-${s.key}`, name: `Shower Gel ${s.name}`, price: 19.9, img: "m", line: "body",
    type: "body", set: null, skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: `Gel za tuširanje s bogatom pjenom i parfemskim mirisom ${s.name}, inspiriranim morem i vjetrovima Jadrana.`,
    pack: { shape: "tube", body: s.body, cap: "#FFFFFF", tint: s.tint, short: "Shower Gel" },
  })),

  // ---------- Pojedinačni proizvodi ----------
  {
    id: "eye-patches", name: "Eye Patches", price: 29.9, loyaltyPrice: 17.94, rating: 4.8, reviews: 1115, badge: "Bestseller", img: "mmmf",
    type: "eye", set: null, skin: ALL_SKIN, concerns: ["podbuhlost", "hidratacija", "anti-age"],
    desc: "Biorazgradivi gel jastučići na bazi gela morskih algi za vitalnost kože oko očiju.",
    benefits: ["Smanjuje podbuhlost", "Lifting efekt", "Dubinska hidratacija", "Umiruje", "Ugodno hladi"],
    pack: { shape: "patches", body: "#F7F3EC", cap: "#0E1E2B", tint: "#E9F0F1", short: "Eye Patches" },
  },
  {
    id: "regenerative-sheet-masks", name: "Regenerative Sheet Masks", price: 49.9, rating: 4.8, reviews: 402, img: "mmf",
    type: "mask", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "anti-age"],
    desc: "Intenzivna njega u jednoj teglici: maske za nahranjenu i mladoliku kožu kroz opuštajući ritual.",
    pack: { shape: "sachet", body: "#2F6F7E", cap: "#F7F3EC", tint: "#DCEBEC", short: "Sheet Mask" },
  },
  {
    id: "regenerative-cream", name: "Regenerative Cream", price: 23.9, rating: 4.8, reviews: 536, img: "mmm",
    type: "cream", set: null, skin: ["suha", "mjesovita", "normalna"], concerns: ["anti-age", "hidratacija"],
    desc: "Krema za suhu do mješovitu kožu s regenerativnim morskim algama i morskim kolagenom.",
    pack: { shape: "jar", body: "#F7F3EC", cap: "#2F6F7E", tint: "#E3EEEF", short: "Regenerative Cream" },
  },
  {
    id: "harmonizing-cream", name: "Harmonizing Cream", price: 23.9, badge: "Novo", img: "mm",
    type: "cream", set: null, skin: ["mjesovita", "masna"], concerns: ["nepravilnosti", "sjaj"],
    desc: "Krema za mješovitu do masnu kožu koja ujednačava ten, matira i djeluje na uzroke komedona.",
    pack: { shape: "jar", body: "#F7F7F5", cap: "#2F8F96", tint: "#E2F0F0", short: "Harmonizing Cream" },
  },
  {
    id: "eye-cream", name: "Eye Cream", price: 28.9, rating: 4.8, reviews: 389, img: "mmm",
    type: "eye", set: null, skin: ALL_SKIN, concerns: ["podbuhlost", "anti-age"],
    desc: "Bogata, baršunasta okoloočna krema s cvijetom mimoze za dubinsku njegu.",
    pack: { shape: "jar", body: "#F4F1EA", cap: "#2F6F7E", tint: "#ECE6DA", short: "Eye Cream", small: true },
  },
  {
    id: "hydrating-cleanser", name: "Hydrating Cleanser", price: 19.9, rating: 4.8, reviews: 274, img: "mm",
    type: "cleanser", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "osjetljiva"],
    desc: "Azurno plavi gel za čišćenje svih tipova kože koji osvježava poput vala.",
    pack: { shape: "tube", body: "#E9F0F1", cap: "#0E1E2B", tint: "#DCEBEC", short: "Hydrating Cleanser" },
  },
  {
    id: "purifying-cleanser", name: "Purifying Cleanser", price: 19.9, img: "mm",
    type: "cleanser", set: null, skin: ["mjesovita", "masna"], concerns: ["nepravilnosti"],
    desc: "Gel za mješovitu do masnu kožu s BHA i PHA kiselinama koje nježno, a temeljito čiste pore.",
    pack: { shape: "tube", body: "#F7F7F5", cap: "#2F8F96", tint: "#E2F0F0", short: "Purifying Cleanser" },
  },
  {
    id: "nourishing-cleanser", name: "Nourishing Cleanser", price: 19.9, img: "m",
    type: "cleanser", set: null, skin: ["suha", "normalna"], concerns: ["hidratacija", "osjetljiva"],
    desc: "Kremasti gel za suhu do normalnu kožu koji je hrani i blago uklanja šminku i nečistoće.",
    pack: { shape: "tube", body: "#F7F3EC", cap: "#2F6F7E", tint: "#EFE9DE", short: "Nourishing Cleanser" },
  },
  {
    id: "cleansing-balm", name: "Cleansing Balm", price: 22.9, img: "mmf",
    type: "balm", set: null, skin: ALL_SKIN, concerns: ["nepravilnosti"],
    desc: "Duboko plavi balzam za čišćenje s pročišćavajućim efektom dragocjenih morskih minerala.",
    pack: { shape: "jar", body: "#2FB3B0", cap: "#FFFFFF", tint: "#DFF0EF", short: "Cleansing Balm" },
  },
  {
    id: "face-polish", name: "Face Polish", price: 22.9, img: "mm",
    type: "balm", set: null, skin: ALL_SKIN, concerns: ["sjaj"],
    desc: "Piling za lice s vrlo finim česticama mikrodermoabrazijskog pijeska i morskim mineralima.",
    pack: { shape: "jar", body: "#CDB592", cap: "#FFFFFF", tint: "#F3ECDF", short: "Face Polish" },
  },
  {
    id: "instant-revitalizing-serum", name: "Instant Revitalizing Serum", price: 24.9, rating: 4.9, reviews: 213, img: "mm",
    type: "serum", set: null, skin: ALL_SKIN, concerns: ["sjaj", "hidratacija"],
    desc: "Serum za trenutnu revitalizaciju svih tipova kože, za ultra hidratiziranu i mladoliku kožu.",
    pack: { shape: "dropper", body: "#F4F6F6", cap: "#2F6F7E", tint: "#E6EFF0", short: "Revitalizing Serum" },
  },
  {
    id: "clarifying-serum", name: "Clarifying Serum", price: 24.9, img: "mm",
    type: "serum", set: null, skin: ["mjesovita", "masna"], concerns: ["nepravilnosti"],
    desc: "Nježni serum s 2 % BHA za mješovitu do masnu kožu bez nepravilnosti.",
    pack: { shape: "dropper", body: "#F7F7F5", cap: "#2F8F96", tint: "#E2F0F0", short: "Clarifying Serum" },
  },
  {
    id: "brightening-perfecting-serum", name: "Brightening Perfecting Serum", price: 28.9, img: "mm",
    type: "serum", set: null, skin: ALL_SKIN, concerns: ["sjaj"],
    desc: "Serum za blistav, ujednačen ten bez tamnih mrlja, uz snagu cvjetova s pješčanih obala Jadrana.",
    pack: { shape: "tube", body: "#F4F6F6", cap: "#9AA3A8", tint: "#F6EDEB", short: "Brightening Serum" },
  },
  {
    id: "vitamin-c-ritual", name: "Vitamin C Ritual", price: 49.9, img: "mmf",
    type: "serum", set: null, skin: ALL_SKIN, concerns: ["sjaj", "anti-age"],
    desc: "Stabilna dvofazna formula s izvornim oblikom vitamina C i biljem jadranske obale.",
    pack: { shape: "duo", items: ["tube", "tube"], body: "#F4F6F6", cap: "#B08D57", tint: "#F6EFDC", short: "Vitamin C" },
  },
  {
    id: "rejuvenating-oil", name: "Rejuvenating Oil", price: 26.9, img: "mm",
    type: "oil", set: null, skin: ["suha", "normalna"], concerns: ["anti-age", "sjaj"],
    desc: "Ulje za pomlađivanje kože s njegujućim uljem algi iz Jadrana.",
    pack: { shape: "dropper", body: "#1F6F86", cap: "#F7F3EC", tint: "#DDEAEE", short: "Rejuvenating Oil" },
  },
  {
    id: "restorative-mist", name: "Restorative Mist", price: 21.9, rating: 4.8, reviews: 156, img: "mm",
    type: "mist", set: null, skin: ALL_SKIN, concerns: ["hidratacija", "osjetljiva"],
    desc: "Fino raspršena emulzijska maglica s obnavljajućom snagom Jadrana.",
    pack: { shape: "mist", body: "#ECEDED", cap: "#B9C0C6", tint: "#EEF4F4", short: "Restorative Mist" },
  },
  {
    id: "sun-fluid-spf-50", name: "Sun Fluid SPF 50+", price: 29.9, img: "mmf",
    type: "spf", set: null, skin: ALL_SKIN, concerns: ["osjetljiva"],
    desc: "Fluidna, lagana zaštita od sunca s dodatnom njegom kože, bez bijelog traga.",
    pack: { shape: "tube", body: "#1C3F8C", cap: "#F4F6F6", tint: "#E3EAF5", short: "SPF 50+" },
  },
  {
    id: "lip-mask", name: "Lip Mask", price: 19.9, rating: 5.0, reviews: 91, badge: "Limited edition", img: "mmmf",
    type: "lip", set: null, skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Ružičasta maska za usne koja trenutno hidratizira, zaglađuje i daje im puniji, sočan izgled.",
    pack: { shape: "jar", body: "#EBC3BC", cap: "#F7F3EC", tint: "#F6E7E3", short: "Lip Mask", small: true },
  },
  {
    id: "lip-oil", name: "Lip Oil", price: 19.9, img: "mmf",
    type: "lip", set: null, skin: ALL_SKIN, concerns: ["hidratacija"],
    desc: "Luksuzni serum za usne koji daje zrcalni sjaj i dašak boje.",
    pack: { shape: "tube", body: "#D8433F", cap: "#FFFFFF", tint: "#F8E6E2", short: "Lip Oil", small: true },
  },

  // ---------- Dodaci ----------
  {
    id: "gua-sha-timeless-beauty-ritual", name: "Gua Sha Timeless Beauty Ritual", price: 99.9, badge: "Limited edition", img: "mmf",
    type: "accessory", set: null, skin: ALL_SKIN, concerns: ["anti-age"],
    desc: "Gua sha kamen, roller i serum: svakodnevna njega pretvorena u luksuzni spa ritual.",
    pack: { shape: "box", body: "#E9ECEC", cap: "#2F8F96", tint: "#E6F0F0", short: "Gua Sha Ritual" },
  },
  {
    id: "kozmeticka-torbica", name: "L'ADRIA kozmetička torbica", price: 26.9, img: "mmf",
    type: "accessory", set: null, skin: ALL_SKIN, concerns: [],
    desc: "Luksuzna torbica od prirodnih, biorazgradivih bambusovih vlakana s blagim presijavanjem.",
    pack: { shape: "box", body: "#BFE0E2", cap: "#2F6F7E", tint: "#E6F2F2", short: "Torbica" },
  },
];

const map = new Map(PRODUCTS.map((p) => [p.id, p]));
export const byId = (id) => map.get(id);

/** Fotografije proizvoda: [{ src, full }]; prva "m" slika je glavna. */
export function photos(p) {
  return [...(p.img ?? "")].map((k, i) => ({ src: `img/proizvodi/${p.id}-${i + 1}.webp`, full: k === "f" }));
}

export function formatPrice(n) {
  return "€" + n.toFixed(2).replace(".", ",");
}

// Za poredak "najprodavanije": proizvodi bez recenzija idu na kraj
export const popularity = (p) => p.reviews ?? 0;

/** Filtrira proizvode prema izrazu iz data-product-grid: "all", "ids:a,b", "set:KIT", "type:cream", "best". */
export function query(expr = "all") {
  const [kind, value = ""] = expr.split(":");
  switch (kind) {
    case "ids": return value.split(",").map((s) => byId(s.trim())).filter(Boolean);
    case "set": return PRODUCTS.filter((p) => p.set === value);
    case "type": return PRODUCTS.filter((p) => p.type === value);
    case "best": return [...PRODUCTS].sort((a, b) => popularity(b) - popularity(a)).slice(0, Number(value) || 4);
    default: return PRODUCTS;
  }
}
