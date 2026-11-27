# L'ADRIA — osobni redizajn

Animirani prototip redizajna stranice L'ADRIA (prirodna kozmetika inspirirana Jadranom).
Statičke stranice bez build alata; biblioteke s CDN-a preko `importmap`.

Koncept: **„Zaron u Jadran”**. Scroll je zaron od svijetle površine (krem) prema dubini (tamnoplava), a footer je dno mora.

## Pokretanje
ES moduli ne rade preko `file://`. Pokreni lokalni server u ovoj mapi, npr. VS Code **Live Server** ili `powershell -ExecutionPolicy Bypass -File _alati\serve.ps1 -Root . -Port 8766` pa otvori http://localhost:8766/.

## Struktura
```
index.html, shop.html, product.html, about.html, blog.html
css/core.css        tokeni (boje, fontovi), reset, gumbi
css/shell.css       header, mega izbornik, mobilni izbornik, pretraga, košarica, prijelaz, footer
css/components.css  kartica proizvoda, mreža
css/pages.css       stilovi pojedinih stranica
js/main.js          pokreće sve
js/lib/             env.js (uređaj, kvaliteta 3D-a), lazy.js (lazy učitavanje, vidljivost), focus.js (fokus u ladicama)
js/core/            zajedničko: shell, header, cart, search, transitions, reveal, interactions, footer, depth
js/data/            products.js (svi proizvodi), site.js (navigacija, footer), blog.js (članci)
js/ui/              packshot.js (prava fotografija proizvoda ili rezervna SVG ambalaža), card.js, icons.js, cover.js (naslovnice članaka)
js/pages/<page>.js  logika pojedine stranice (body[data-page])
js/sections/*.js    teške sekcije, lazy (data-section="ime"): hero-sea, about-ingredients
js/three/           Three.js scene: more (hero), proizvodi, preglednik, sastojci i obala (O nama); look.js = zajednički izgled, podvodni dodatak i učitavanje bez zastoja; oil-bottle.js = Rejuvenating Oil na obali (mjere i boje sa slika u Ladria pictures/Bocica O nama)
img/proizvodi/      prave fotografije proizvoda, <id>-<n>.webp (prva je glavna, na prozirnoj pozadini)
img/blog/, img/daruje/  naslovnice članaka i fotografije sekcije "L'ADRIA daruje"
Ladria pictures/    izvorne fotografije koje stranica koristi (nekorištene obrisane 27. 11. 2026., ostaju u gitu) i Bocica za uron
scena.html          samostalni prikaz scene s obale
_izvor/             originalni dizajn iz zipa
```

## Konvencije
- **Fotografije proizvoda:** popis slika po proizvodu je u `_alati/slike-mapa.json`; `node _alati/slike.mjs [id]` (uz server na :8766) iz izvornih fotografija napravi `img/proizvodi/<id>-<n>.webp` (bijela pozadina postaje prozirna, slika se obreže i smanji). U `products.js` polje `img` ima jedno slovo po slici: `m` = proizvod na prozirnoj pozadini, `f` = fotografija preko cijelog kadra. Proizvod bez slike prikazuje SVG ilustraciju.
- **Katalog:** nazivi, cijene i opisi prema ladria.hr (27. 11. 2026.). Ocjene i recenzije su izmišljene i postoje samo za prvotni dio kataloga; proizvod bez `rating` ih ne prikazuje.
- **Izgled 3D-a:** novi 3D predmeti koriste `js/three/look.js` (studijsko okruženje, jedno meko svjetlo, kontaktna sjena) i satenske ili mat materijale. Bez jakog clearcoata i točkastih svjetala.
- **Proizvodi:** dodaju se samo u `js/data/products.js`. Kartice se generiraju s `data-product-grid="all | best:4 | set:KIT | ids:a,b"`.
- **Košarica:** svaki gumb s `data-add-to-cart="id"` (ili `"id1,id2"`) dodaje proizvod uz animaciju leta. Stanje je u localStorage.
- **Animacije pojavljivanja:** `data-reveal` = `up | split | chars | stagger | clip | draw` (draw = linije SVG ikone se iscrtaju).
- **Dubina:** sekcija s `data-depth="#boja"` mijenja boju stranice dok skrolaš (`core/depth.js`); tamne sekcije uz to dobiju val na gornjem rubu.
- **Ostali atributi:** `data-magnetic` za gumbe koji prate kursor, `data-tilt` za 3D nagib, `data-marquee` za beskonačnu traku.
- **Tamne sekcije:** dobivaju `data-header-theme="dark"`, pa je header iznad njih svijetao.
- **Funkcije koje ne postoje:** elementi s `data-prototype="Naziv"` prikazuju poruku umjesto njih.
- **3D scene:** lakša verzija na mobitelu (`env.detail`, `env.pixelRatio`), poštovanje postavke za smanjeno kretanje, lazy učitavanje, pauza renderiranja izvan ekrana. Zaglađivanje rubova ostaje i u lakšoj verziji (scena kroz EffectComposer: MSAA u render targetu ili SMAA; izravno crtanje: `antialias: true`), jer se ondje crta u maloj razlučivosti pa su rubovi inače nazubljeni.
- **3D scene, učitavanje bez zastoja:** shaderi se prevode u pozadini, a prvi render ide tek kad su gotovi (`compileScene`, `compilePasses`, `studioEnvironmentAsync` u `js/three/look.js`). Nova scena mora raditi isto: bez toga prvi render zaustavi glavnu nit 1–2,5 s i ulazne animacije „iskoče”. Ulazna animacija scene pokreće se kad je scena spremna i u kadru, ne pri pripremi sekcije.
- **3D scene, ulaz u kadar:** što ulazi mora se vidjeti dok ulazi. Sastojci na O nama narastu svaki za sebe, kad im središte dođe u kadar (vodi ih sama scena, ne ScrollTrigger sekcije); ulazni okret u pregledniku proizvoda kreće tek kad je platno gotovo neprozirno.
- **3D scene, odabir:** što se odabire prelaskom miša mora se moći odabrati i dodirom (`onPick` u sceni sastojaka: klik ili dodir zadrži sastojak, ponovni ga otpusti).
- **3D scene, ulaz za mjerenje:** svaka scena izlaže se kao `window.__LADRIA_HERO__`, `__LADRIA_SHORE__`, `__LADRIA_INGR__`, `__LADRIA_VIEWER__` (scena, kamera, renderer i glavni objekti). Koriste ih skripte u `_alati/snimanje` i threejs-devtools.
- **3D scene, pod vodom:** predmet koji je u vodi dobiva `underwater(material, uniformi)` iz `js/three/look.js` (kaustike, gubitak crvene, dubinska magla); shader kaustika je `CAUSTIC` iz iste datoteke. U heroju sve što je ispod površine koristi maglu mora (`FOG_W`), a ne maglu kamere: inače se pri prolasku kroz površinu vidi blijedo dno.
- **Hero zaron:** raspored po scrollu (`state.dive` 0–1) zapisan je na vrhu `js/sections/hero-sea.js`; iste granice koristi `js/three/sea-scene.js` (kamera, bočica, pljusak). Mijenjaju se zajedno.
- **Analiza i odluke o animacijama:** `graphic overhole.md`.
- **Pristupačnost:** ladice i izbornici zadržavaju fokus unutar sebe (`lib/focus.js`, `trapFocus`); skriveni elementi dobivaju `inert`. Tekst na tamnoj podlozi koristi `--sea-light`, ne `--sea-2` (kontrast).
- **Sidra:** `stranica.html#id` nakon učitavanja skrola točno do cilja, i uz pinove (`main.js`).

## Alati (`_alati/`)
- `serve.ps1 -Root <mapa> -Port 8766`: lokalni server.
- `cdp-shot.ps1 -Url … -Out … -Scrolls "0,1vh"`: screenshotovi preko Chrome DevToolsa, ispisuje greške iz konzole. `-Mobile -Width 390 -Height 844` za mobitel, `-Reduced` za smanjeno kretanje, `-Eval "JS"` izvrši kod i ispiše rezultat (`EVAL:`).
- `audit.js`: automatski pregled stranice (vodoravni scroll, gumbi bez naziva, dupli id-jevi, naslovi, kontrast). Pokretanje: `$js = Get-Content _alati\audit.js -Raw; & _alati\cdp-shot.ps1 -Url … -Out … -Eval $js`. Tekst čiju podlogu crta susjedni element (ne predak) upisuje se u popis `BACKDROP` na vrhu provjere kontrasta, inače ga audit uspoređuje s bojom stranice.
- `snimanje/`: filmovi i mjerenja animacija na pravom GPU-u (fps, zastoji, putanje, brzine); upute u `snimanje/PROCITAJ.md`. Animacije se provjeravaju u pokretu, ne iz mirnih kadrova.
