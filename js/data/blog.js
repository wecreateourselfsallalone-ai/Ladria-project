// Članci Edukativnog kutka (naslovi i datumi iz rekonstrukcije ladria.hr)
// naslovna fotografija: img/blog/<id>.webp (js/ui/cover.js); cover: paleta brenda za članak (više se ne crta)
// excerpt: kratki uvod, izmišljen za prototip (originalni tekstovi članaka nisu u izvoru)

export const ARTICLES = [
  { id: "gel-za-tusiranje", date: "2026-11-06", tag: "Body", title: "Pažljivo biramo čistač za lice — biramo li tako i gel za tuširanje?", cover: ["#2F6F7E", "#E9F0F1", "#C9A15A"], excerpt: "Koža tijela zaslužuje jednako pažljiv odabir kao i lice. Što gledati u sastavu gela za tuširanje i zašto blage formule čine razliku." },
  { id: "lip-care-duo", date: "2026-10-21", tag: "Proizvodi", title: "Mekše, glađe i sjajnije usne: upoznajte L'ADRIA Lip Care DUO", cover: ["#EBC3BC", "#F7F3EC", "#B5655A"], excerpt: "Dva koraka do njegovanih usana: hidratantna Lip Mask i Lip Oil za zrcalni sjaj. Kako ih koristiti i kada u rutini." },
  { id: "stress-less-kit", date: "2026-10-02", tag: "Rutine", title: "Kako smanjiti utjecaj stresa na kožu? Upoznajte Stress Less KIT", cover: ["#D9CBB8", "#F7F3EC", "#2F6F7E"], excerpt: "Stres se brzo vidi na koži. Rutina koja smiruje, vraća hidrataciju i daje koži trenutak predaha." },
  { id: "primorski-zilj", date: "2026-09-18", tag: "Sastojci", title: "Biljka koja cvjeta noću: kako primorski žilj s jadranskih obala pomaže koži", cover: ["#142A3B", "#4F8F9C", "#F6E3B1"], excerpt: "Primorski žilj cvjeta na pješčanim obalama Jadrana. Upoznajte biljku koja ujednačava ten i smanjuje pigmentacijske mrlje." },
  { id: "dehidrirana-koza", date: "2026-09-02", tag: "Savjeti", title: "5 grešaka zbog kojih je koža dehidrirana iako koristite hidratantnu kremu", cover: ["#7FB0B5", "#E9F0F1", "#0E1E2B"], excerpt: "Kremu nanosite svaki dan, a koža i dalje zateže? Pet čestih navika koje joj oduzimaju vodu." },
  { id: "masking", date: "2026-08-20", tag: "Rutine", title: "Jedna maska nije dovoljna: upoznajte masking", cover: ["#2F6F7E", "#DCEBEC", "#EBC3BC"], excerpt: "Različiti dijelovi lica imaju različite potrebe. Kako kombinirati maske za T-zonu, obraze i područje oko očiju." },
  { id: "morske-alge", date: "2026-08-05", tag: "Sastojci", title: "Morske alge u kozmetici — tajna hidratacije iz dubina Jadrana", cover: ["#1C4D59", "#6FA3A0", "#E9F0F1"], excerpt: "Alge su bogate mineralima i polisaharidima koji vežu vodu. Zašto su temelj L’ADRIA formula." },
  { id: "after-sun", date: "2026-07-22", tag: "Savjeti", title: "Što nakon dana na suncu? After sun rutina koja stvarno ima smisla.", cover: ["#E7C89A", "#F7EEDD", "#2F6F7E"], excerpt: "Nakon sunca koži treba hlađenje, hidratacija i obnova. Jednostavna večernja rutina za ljetne dane." },
  { id: "vitamin-c-ljeti", date: "2026-07-08", tag: "Mitovi", title: "Vitamin C nije poželjan ljeti: istina ili mit?", cover: ["#D8B78A", "#F5ECDD", "#0E1E2B"], excerpt: "Vitamin C i ljeto: pomaže li ili šteti? Razbijamo jedan od najčešćih mitova o njezi kože." },
  { id: "ljetna-rutina", date: "2026-06-24", tag: "Rutine", title: "Mali proizvodi, velika zaštita: tvoj vodič za ljetnu skin-care rutinu", cover: ["#5E9AA6", "#E9F0F1", "#C9A15A"], excerpt: "Putni formati koji stanu u torbu za plažu, a pokrivaju sve korake: čišćenje, zaštitu i njegu." },
];

export function formatDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}. ${m}. ${y}.`;
}
