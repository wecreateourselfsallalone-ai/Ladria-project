// Navigacija, footer i poruke u traci s ponudom (iz rekonstrukcije ladria.hr)

export const ANNOUNCEMENTS = [
  "Black Friday · 100% shopa sniženo do 50%",
  "Prvih 100 kupaca dnevno dobiva bonuse",
  "Dvostruki loyalty bodovi iznad €40",
  "Gratis Regenerative Cream iznad €90",
  "Novi kupci: €10 popusta na prvu kupnju iznad €60",
];

export const NAV = [
  { label: "Shop", href: "shop.html", page: "shop", mega: true },
  { label: "Setovi", href: "shop.html?set=KIT", page: "shop" },
  { label: "Body line", href: "shop.html?linija=body", page: "shop" },
  { label: "O nama", href: "about.html", page: "about" },
  { label: "Blog", href: "blog.html", page: "blog" },
];

export const MEGA = [
  {
    title: "Tip kože",
    links: [
      ["Normalna", "shop.html?koza=normalna"],
      ["Masna", "shop.html?koza=masna"],
      ["Mješovita", "shop.html?koza=mjesovita"],
      ["Suha", "shop.html?koza=suha"],
    ],
  },
  {
    title: "Problematika",
    links: [
      ["Hidratacija", "shop.html?problem=hidratacija"],
      ["Anti-age", "shop.html?problem=anti-age"],
      ["Osjetljiva koža", "shop.html?problem=osjetljiva"],
      ["Podbuhlost i tamni krugovi", "shop.html?problem=podbuhlost"],
      ["Blistavost", "shop.html?problem=sjaj"],
    ],
  },
  {
    title: "Vrsta proizvoda",
    links: [
      ["Cleanser", "shop.html?vrsta=cleanser"],
      ["Cream", "shop.html?vrsta=cream"],
      ["Serum", "shop.html?vrsta=serum"],
      ["Oil", "shop.html?vrsta=oil"],
      ["Mist", "shop.html?vrsta=mist"],
      ["Maske", "shop.html?vrsta=mask"],
      ["Eye care", "shop.html?vrsta=eye"],
    ],
  },
  {
    title: "Setovi",
    links: [
      ["SEAcrets", "shop.html?set=SEAcrets"],
      ["KIT", "shop.html?set=KIT"],
      ["DUO", "shop.html?set=DUO"],
      ["Travel Essentials", "shop.html?set=Travel%20Essentials"],
    ],
  },
];

export const FOOTER = {
  menu: [
    ["Svi proizvodi", "shop.html"], ["Setovi", "shop.html?set=KIT"], ["O nama", "about.html"], ["Blog", "blog.html"],
    ["Mediji", "#"], ["Kontakt", "about.html#kontakt"], ["Favoriti prijatelja brenda", "#"], ["Prodajna mjesta", "#"],
    ["Loyalty program", "#"], ["Uskoro u prodaji", "#"], ["Suradnja s brendom", "#"], ["Karijere", "#"],
  ],
  terms: [
    ["EU Projekti", "#"], ["Izjava o kolačićima", "#"], ["Politika privatnosti", "#"], ["Opći uvjeti i odredbe", "#"],
    ["Plaćanje i dostava", "#"], ["Povrat i reklamacija", "#"], ["Obrazac za odustanak", "#"],
  ],
  social: [
    ["Instagram", "https://www.instagram.com/ladria.cosmetics", "instagram"],
    ["Facebook", "https://www.facebook.com/ladria.cosmetics", "facebook"],
    ["TikTok", "https://www.tiktok.com/@ladria.cosmetics", "tiktok"],
  ],
  email: "info@ladria.eu",
  phone: "+385 1 5510 645",
};

export const VALUES = [
  "Bez okrutnosti",
  "Bez parafina i parabena",
  "Bez sulfata, etilnog alkohola i isušujućih sastojaka",
  "Proizvedeno u Hrvatskoj",
  "Posvajamo dupine",
  "Dermatološki testirano",
];
