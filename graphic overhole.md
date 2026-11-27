# Graphic overhole — analiza Three.js animacija i plan

Datum analize: 13. 11. 2026.
Opseg: sve četiri Three.js scene — hero „Zaron” (naslovnica), obala i sastojci (O nama), preglednik proizvoda.

## Kako je analizirano

- Headless Chrome na pravom GPU-u (Intel Arc, 60 Hz), 1440×900, uz dodatne probe na 2880×1800 i mobitelu 390×844.
- Stvarni scroll kotačićem (100 px svakih 150 ms ≈ 670 px/s), scroll natrag i brzi scroll.
- Sekvence sličica kroz vrijeme (film), plus telemetrija svake sličice: položaj bočice na ekranu, kamera, okret, prozirnost teksta, trajanje sličice.
- Pretpostavke o uzroku provjerene uživo (npr. isključivanjem objekta u sceni).
- Kontrast teksta izračunat iz boja uzorkovanih sa snimki (WCAG omjer).

Što nije provjereno: stvarni mobiteli (fps na mobitelu nije mjeren), mreškanje vode pod mišem (nije se dalo razabrati na sličicama).

## 1. Dva uzroka koja kvare ulazne animacije na svim stranicama

**Zastoj pri prvom renderu.** Glavna nit stoji dok se shaderi kompiliraju.

| Scena | Zastoj | Od toga čekanje shadera |
|---|---|---|
| Hero, prvi posjet | 2,5 s | 2,1 s (28 programa) |
| Hero, ponovni posjet | 0,9 s | 0,3 s |
| Obala | 2,35 s | 1,9 s |
| Sastojci | 2,0 s | 1,9 s |
| Preglednik proizvoda | 0,5 + 1,2 s | 1,3 s |

**Animacije nakon zastoja preskoče na kraj.** `js/core/smooth.js` postavlja `gsap.ticker.lagSmoothing(0)`, pa GSAP nakon zastoja ne nastavlja, nego skoči.

Posljedice:

- Hero: slova naslova stanu na pola puta, 2,5 s se ne miče ništa, pa sve iskoči odjednom; pretapanje mora (1,4 s) se ne odigra.
- O nama: 2,6 s prazna stranica s komadićima slova; otkrivanje okvira obale se ne odigra.
- Sastojci: zastoj dolazi dok korisnik još skrola prema sekciji (scroll zapne); ulazna animacija odigra se izvan ekrana.
- Preglednik: teglica iskoči; pretapanje i ulazni okret uglavnom se ne vide.

## 2. Hero „Zaron”

### Kretanje

Pri normalnom scrollu cijeli zaron traje oko 4 s:

| Dio scrolla | Trajanje | Što se vidi |
|---|---|---|
| 0–31 % | 1,3 s | spor prilaz kamere, tekst blijedi |
| 31–37 % | 0,3 s | bočica tone |
| 37–43 % | 0,25 s | prolaz kroz površinu |
| 43–60 % | 0,7 s | bočica se prevrće, mjehurići |
| 60–80 % | 0,7 s | ulazi poruka |
| 80–100 % | 0,7 s | smirivanje |

- **Ritam je naopak.** Glavni trenutak (prolaz kroz površinu) dobije oko 110 px scrolla, otprilike jedan klik kotačića; prazan prilaz dobije trećinu puta.
- **Kamera trza.** Brzina skoči s 1,4 na 2,6 u/s na 32 %, pa padne s 3,9 na 2,5 na 52 %. Pogled „kimne”: dolje, gore, dolje. Uzrok: neravnomjerno raspoređene ključne točke na ravnomjerno parametriziranoj krivulji.
- **Bočica ide cik-cak po ekranu.** 244 px gore, 258 dolje, 306 gore, 96 dolje; brzine 322 → 41 → 702 → 80 → 340 px/s.
- **Kriva slika usred prolaza.** Na 39–42 % nakratko se vidi blijeda plićina s pijeskom i travom odmah ispod bočice i sivo nebo, pa duboko plavo bez dna. Uzrok: boja i doseg magle te nebo linearno se pretapaju između zraka i vode. Pri brzom scrollu to bljesne kao jedna isprana sličica. Na mobitelu nema crte vode koja prijelaz prikriva.
- **Tvrda vodoravna crta pod vodom.** Uzrok su snopovi svjetla koji probijaju površinu (provjereno: s isključenim snopovima crta nestane).
- **Bočica okrenuta leđima kad stigne poruka.** Na 64 % okrenuta je oko 200° i vrti se oko 250°/s; natpis se čita tek od 80 %.
- **Zaustavljanje usred zarona (43–58 %).** Bočica ostane odrezana dolje desno, gledana odostraga.
- **Pljusak se ne vidi.** Pjena je najjača na 40 %, kad je kamera već pod vodom.
- **Scroll natrag.** Bočica prolazi kroz naslov i iskoči iz vode brzinom 1075 px/s.
- **Mobitel.** Na 18 % bočica se digne u gumb „Najbolje prilike”.
- **Mirovanje.** Dobro: 60 fps, bočica se njiše 46 px, bočni nagib −4° do +2°.
- **HiDPI (2880×1800).** 58 fps, poneka sličica 33–80 ms.

### Kompozicija

- Početni kadar: kraj naslova, sunce i pumpica se dodiruju. Sunce je plosnat disk tvrdog ruba, veći od bočice.
- Završni kadar: tekst u sredini, bočica desno, lijeva trećina prazna; naslov dodiruje bočicu.
- Dno, kaustike i posidonija gotovo su nevidljivi (magla + gradijent `.hero-seam` preko donjih 32 %).
- Mobitel: sunce odrezano rubom ekrana i iza gumba.

### Kontrast

| Tekst | Omjer | Potrebno |
|---|---|---|
| „ZARONI” (desktop / mobitel) | 1,8 / 2,5 | 4,5 |
| Nadnaslov na nebu | 3,3 | 4,5 |
| Uvodni tekst preko crte horizonta | 3,7 | 4,5 |
| Nadnaslov pod vodom (pri ulasku / na kraju) | 2,3 / 3,9 | 4,5 |
| Naslov pod vodom (pri ulasku / na kraju) | 4,8 / 7,3 | 3 |

- Podvodni kadar je tonski plosnat (jedan srednji tirkiz).
- Bočica pod vodom postane sivo-maslinasta; kaustike na njoj izgledaju kao udubine.

## 3. Obala (O nama)

- Kamera se okreće 0,9°/s (19° → −5° u 28 s): u pogledu od 3–5 s čita se kao fotografija.
- More se praktički ne miče (tekstura klizi 0,03 jedinice u sekundi).
- Slika je gotovo jednobojno siva: AgX tone mapping i siva izmaglica gase tirkiz i krem (ostale scene koriste Neutral).
- Trag sunca je na lijevom rubu i izlazi iz kadra kako kamera ide; bočica je točno u sredini, bez veze sa svjetlom.
- Staklo je mutno sivo, natpis nečitljiv u kadru 16:7.
- Kamen izgleda kao jastuk; potpis slike prelazi preko kamenčića.
- 60 fps.

## 4. Sastojci (O nama)

- Sva četiri predmeta lebde istom amplitudom (±15 px) i istim periodom (oko 8 s).
- Odabir je brz i dobar, ali oznaka 02 sjedne na cvijet sastojka 04; „ODABERI SASTOJAK” ima kontrast 3,3:1.
- Gubi se 3–7 % sličica zbog `backdrop-filter` na oznakama koje se miču svake sličice (provjereno: bez njega 0 izgubljenih).
- Četiri predmeta, četiri stila materijala; nema osjećaja vode (mjehurići su točkice).
- Paralaksa pri scrollu pomiče stupce u suprotnim smjerovima, pa se sudari mijenjaju.

## 5. Preglednik proizvoda

- Povlačenje i inercija su glatki, 60 fps.
- Predmet zauzima oko trećine visine; krem tijelo na gotovo bijeloj pozadini ima slab rub.
- Natpis „Povuci za okretanje” nikad ne nestane.

## Plan

### Faza 0 — glatkoća (sve scene)
- Shaderi se kompiliraju unaprijed i bez blokiranja; scena se prikaže tek kad je spremna.
- Teški izračuni pri gradnji scene podijeljeni u manje korake.
- GSAP nakon zastoja nastavlja animaciju umjesto da je preskoči.
- Ulaz sastojaka vezan uz dolazak u kadar.
- Oznake sastojaka bez zamućenja pozadine.

### Faza 1 — hero koreografija
- Zaron dulji: 2,6 visine ekrana (prije 2,1); mobitel 2,0 (prije 1,6).
- Novi raspored scrolla: prilaz 0–20 %, uron 20–34 %, prolaz 34–52 %, tonuće 52–68 %, poruka 66–85 %, smirivanje do 100 %.
- Kamera: glatka krivulja s neprekinutom brzinom, usporena na površini, bez „kimanja”.
- Bočica: jedan luk prema dolje, okret gotov prije poruke, cijela u kadru i kad se stane usred zarona.
- Prolaz: uži prijelaz zrak/voda bez „plićine”, crta vode i na mobitelu.
- Snopovi svjetla gase se prije površine i uži su.
- Pljusak dok je kamera još iznad vode.

### Faza 2 — hero kompozicija i kontrast
- Sunce manje, mekog ruba, lijevo od bočice s jasnim razmakom; na mobitelu lijevo, horizont niže od gumba.
- Završni kadar: tekst lijevo, bočica desno; dno s kaustikama vidljivo.
- Bočica pod vodom zadržava krem boju; slabije kaustike na njoj.
- Kontrast: „ZARONI”, uvodni tekst, oba nadnaslova.

### Faza 3 — obala
- Neutral tone mapping, vraćena boja.
- Sunce iza bočice (protusvjetlo), bočica malo desno od sredine, kamera bliže.
- More koje se giba (dva sloja valova).
- Kamera: vidljiviji mirni pokret + pomak pri scrollu + blagi ulaz.
- Kamenčić maknut ispod potpisa.

### Faza 4 — sastojci
- Raspored bez sudara oznaka; čitljiv natpis.
- Različiti ritmovi lebdenja; ulaz jedan po jedan.
- Ujednačeniji materijali; krupniji mutni mjehurići u dubini.

### Faza 5 — preglednik
- Ulaz koji se vidi; predmet veći u kadru; malo tamnija pozadina.
- Natpis nestaje nakon prvog povlačenja.

### Faza 6 — provjera
- Isti filmovi i mjerenja prije i poslije (desktop, mobitel, smanjeno kretanje) + `_alati/audit.js`.

## Donesene odluke

- Opseg: sve faze.
- Zaron se produljuje na 2,6 visine ekrana.
- Sunce: manje, lijevo od bočice.
- Završni kadar heroja: tekst lijevo, bočica desno.

## Ishod (izvršeno 13. 11. 2026.)

Mjereno istom metodom kao analiza (Intel Arc, 1440×900, scroll kotačićem ≈ 670 px/s).

| Mjera | Prije | Poslije |
|---|---|---|
| Najduži zastoj pri učitavanju naslovnice | 2,5 s | 0,2–0,4 s |
| Najduži zastoj pri učitavanju O nama | 2,35 s | 0,26 s |
| Zastoj kad se pripreme sastojci | 2,0 s | nema (> 50 ms) |
| Zastoj pri otvaranju 3D preglednika | 0,5 + 1,2 s | nema (> 50 ms) |
| Sastojci, izgubljene sličice | 3–7 % | 0 % |
| Hero zaron, fps | 60 | 60 (0 sličica > 25 ms, i natrag) |
| Prolaz kroz površinu | ≈ 110 px scrolla, 0,25 s | ≈ 190 px, 0,5 s |
| Skokovi brzine kamere | ×1,9 i −36 % na ključnim točkama | nema; brzina raste glatko 1,1 → 2,9 u/s |
| Okret bočice gotov | na 88 % (poruka od 60 %) | na 63 % (poruka od 66 %) |
| Izron: najveća brzina bočice na ekranu | 1075 px/s | 350 px/s |

### Što je napravljeno

- **Sve scene:** shaderi se prevode u pozadini (`look.js`: `compileScene`, `compilePasses`, `studioEnvironmentAsync`), prvi render tek kad su gotovi; GSAP nakon zastoja nastavlja animaciju (`smooth.js`).
- **Hero:** pin 2,6 visine ekrana (mobitel 2,0); nova krivulja kamere; novi raspored urona, okreta i poruke; uzak prijelaz zrak/voda vezan uz stvarnu visinu vala; crta vode, zrno i vinjeta na svim uređajima; snopovi svjetla uži i gase se prije površine; pljusak vidljiv odozgo; bočica ostaje krem i cijela u kadru; sunce manje i mekog ruba, smješteno po kadru (ne po kutu); poruka lijevo, bočica desno; niži pojas prijelaza na dnu (dno s kaustikama se vidi); kontrast teksta popravljen.
- **Obala:** Neutral tone mapping, toplija izmaglica, sunce iza bočice, blagi odsjaj neba da se natpis čita, more u dva sloja valova, kamera bliže s prilazom pri ulasku, njihanjem (period ≈ 24 s) i pomakom pri scrollu; kamenčić maknut ispod potpisa.
- **Sastojci:** raspored bez sudara oznaka, različiti ritmovi lebdenja, ulaz jedan po jedan kad pozornica dođe u kadar, oznake bez zamućenja pozadine, krupni blijedi mjehurići u dubini, mat alge, sedefastija kapljica, čitljiv natpis „Odaberi sastojak”.
- **Preglednik:** ulazni okret se vidi cijeli, predmet veći, tamnija pozadina, natpis nestaje nakon prvog povlačenja.

### Što nije napravljeno ili nije provjereno

- Kamen na obali nije preoblikovan (i dalje je zaobljen kao jastuk) i nema mokri rub ni pjenu uz vodu.
- Sastojci nemaju kaustike ni dubinsku maglu; ujednačeni su samo alge i kapljica.
- Voda u prvom planu heroja (krupne mrlje nalik oblacima) nije mijenjana.
- Između urona bočice i prolaska kamere kroz površinu (oko 7 % scrolla) proizvod se ne vidi; vidi se samo prsten pjene.
- Stvarni mobiteli nisu testirani. Slabiji uređaji sada također koriste post-processing (crta vode), što na slabim telefonima može koštati fps.
- Pri prvom posjetu s praznim GPU cacheom scena se može pojaviti tek nakon nekoliko sekundi (u jednom mjerenju 8 s); stranica za to vrijeme ostaje odzivna i prikazuje CSS pozadinu.
- Mreškanje vode pod mišem nije provjereno.
- `_alati/audit.js` i dalje javlja nalaze koji nisu dio ovog posla: poveznice `a.cart-thumb` bez naziva, kontrast `.film-meta` (O nama) i aktivne teme na blogu.

Stanje prije izmjena: `_izvor/prije-graphic-overhole.zip`.

## Nastavak (izvršeno 14. 11. 2026.)

Odrađene su preostale stavke s gornjeg popisa. Ista metoda mjerenja (Intel Arc, 1440×900, kotačić ≈ 670 px/s); alati su sada u `_alati/snimanje`.

### Što je napravljeno

- **Obala, kamen:** više nije „jastuk”. Klesan vapnenac od ravnih ploha s blago zaobljenim bridovima, niža stepenica, sitne škrape, tanke pukotine i crte slojeva na strmim plohama; oblutci istim postupkom.
- **Obala, mokri rub i pjena:** uz crtu mora kamen je taman i gladak, s tamnim pojasom na samoj crti; rub mokrog dijela diže se i spušta. More uz kamen ima isprekidan rub pjene koji se primiče i odmiče, trag pjene koji otplovi, blage krugove i svjetliji plićak. Na uskom kadru kamen više ne zalazi pod potpis slike.
- **Sastojci, osjećaj vode:** kaustike na svim sastojcima, dubinska magla (kad je jedan odabran, ostali se odmaknu i izblijede u vodu), snopovi svjetla u pozadini. Odabrani sastojak više ne izlazi preko ruba platna, a uputa „Odaberi sastojak” nestane dok je nešto odabrano.
- **Sastojci, materijali:** alge, bilje, sol i oblutak imaju isti mat-satenski završni sloj; sol je neprozirna (kocke se više ne crtaju jedna kroz drugu). Kapljica kolagena ostaje jedina sedefasta.
- **Hero, voda u prvom planu:** sitni valovi izduženi poprijeko na pogled i dva sitnija sloja blizu kamere; mrlje nalik oblacima su nestale.
- **Hero, prolaz kroz površinu:** dno, trava, snopovi i površina odozdo uvijek su u magli mora. Blijeda „plićina” više se ne vidi ni kad se scroll zaustavi točno na površini (prije se vidjela u mirnom kadru na d ≈ 0,42).
- **Hero, izron:** bočica isplivava najviše brzinom uzgona (vidi ispravak niže).
- **Hero, mreškanje pod mišem:** provjereno i popravljeno (vidi niže).
- **Hero, mobitel:** „Zaroni” je uz lijevi rub, ne dodiruje bočicu.
- **Audit:** poveznica sa slikom u košarici više nije bez naziva (ista poveznica je naziv proizvoda do nje); brojač aktivne teme na blogu koristi `--sea-light`. Nalazi o kontrastu `.film-meta` i aktivne teme bili su lažne uzbune: podlogu crta susjedni element, pa ih je audit uspoređivao s bojom stranice. Stvarni omjeri su 5,8–9,8 i 15,3; audit sada zna za te dvije podloge. Sve stranice prolaze bez nalaza (desktop; naslovnica i O nama i na mobitelu).

### Ispravak jučerašnjeg ishoda

Tablica gore navodi izron s najvećom brzinom bočice 350 px/s. Jučerašnja telemetrija to ne potvrđuje: istom metodom daje 865–950 px/s (prije svega 1075). Bočica je dakle i dalje iskakala iz vode. Sada je brzina isplivavanja ograničena:

| Mjera | Jučer (stvarno) | Danas |
|---|---|---|
| Izron: najveća brzina bočice na ekranu | 865–950 px/s | 410–430 px/s |
| Zaron: najveća brzina bočice na ekranu | 548–588 px/s | 542–581 px/s (nije mijenjano) |

### Mjerenja

| Mjera | Jučerašnja verzija | Današnja |
|---|---|---|
| Hero zaron i izron, fps | 60 | 60 (jedna sličica od 33 ms u jednom od dva snimanja) |
| Obala, fps | 60 | 60 (0 sličica > 25 ms) |
| Sastojci, fps | 60 | 60 (0 sličica > 25 ms) |
| Najduži zastoj, naslovnica | 269–311 ms | 314–334 ms |
| Najduži zastoj, O nama | 367–433 ms | 133–300 ms |
| Najduži zastoj, priprema sastojaka | 83–117 ms | 67 ms |
| Najduži zastoj, otvaranje preglednika | 100 ms | 100–116 ms |

Zastoji su mjereni na obje verzije naizmjence, po dva puta (`stalls.mjs`). Jako variraju od pokretanja do pokretanja, pa se razlike unutar stotinjak milisekundi ne mogu pripisati izmjenama. Jučerašnje „nema zastoja > 50 ms” za sastojke i preglednik ovim se mjerenjem nije ponovilo ni na jučerašnjoj verziji.

- **Mreškanje pod mišem:** radilo je, ali se nije vidjelo. Jačina je dosezala 0,1–0,2, što je pomak površine od 1–2 cm, a sličice s efektom i bez njega bile su jednake. Sada su to krugovi u nagibu površine računati po pikselu; jačina pri običnom kretanju miša doseže 0,7–0,9 i krugovi se vide.
- **Prvi posjet sa svježim profilom preglednika:** hero se prikaže nakon 1,4–1,6 s, obala nakon 0,9–1,0 s (tri mjerenja). Slučaj od 8 s nije se ponovio; na ovom računalu upravljački program grafike čuva vlastiti cache shadera, pa pravi hladni start ovdje nije moguće izazvati.
- **Smanjeno kretanje:** sve četiri scene se prikažu, konzola bez grešaka.

### Što i dalje nije provjereno

- Stvarni mobiteli (fps i izgled). Vrijedi i jučerašnja napomena o post-processingu na slabijim uređajima.
- Firefox i Safari: na ovom računalu nisu instalirani; sve je mjereno u Chromeu.
- Prvi posjet na drugom računalu (hladan cache shadera).
- Dojam: mjereno je kretanje i brzina, a ocjena izgleda kamena, pjene i sastojaka ostaje vlasnici projekta.

### Otvorena odluka

Između urona bočice i prolaska kamere kroz površinu proizvod se ne vidi. Pri običnom scrollu to traje 0,15–0,3 s (čep nestaje na d ≈ 0,36, kamera je pod vodom na d ≈ 0,42), a u kadru su prsten pjene i crta vode koja se diže. Nije mijenjano. Preporuka: ostaviti, jer se u pokretu čita kao trenutak urona; smeta samo ako se scroll zaustavi baš ondje.

Stanje prije nastavka: `_izvor/prije-nastavka-2026-11-14.zip`.

## Provjera plana mjerenjem (14. 11. 2026., drugi dio)

Budući da jedna jučerašnja tvrdnja nije bila točna, svaka stavka plana za hero provjerena je na telemetriji trenutne verzije. Što nije bilo ispunjeno, popravljeno je.

### Što nije bilo ispunjeno i sada jest

| Stavka plana | Stanje jutros | Sada |
|---|---|---|
| Bočica cijela u kadru kad se scroll zaustavi usred zarona (desktop) | odrezana dnom kadra 9–75 px na d = 0,40–0,54; u pokretu 32 px | cijela u kadru u svakoj točki; u pokretu najmanje 48 px do ruba |
| Isto, mobitel | odrezana lijevo oko 10 px na d = 0,48 | cijela u kadru; najmanje 24 px do ruba |
| Kamera bez „kimanja” | pogled se dvaput vraćao prema gore (0,4° i 0,3°) | pogled se samo spušta, ukupno 10,9° |
| Izron, najveća brzina bočice dok se vidi | 374–387 px/s (jučer 865–953, izvorno 962–1364) | 334–350 px/s |

- **Kako:** pogled kamere je pri prolasku kroz površinu strmiji (oko 9° umjesto 6°) i takav ostaje do dna; bočica se veže uz kadar dok je kamera još iznad vode i ne vidi je; granice njezina mjesta u kadru računaju se iz veličine obrisa; uronjena bočica ne može probiti površinu odozdo.
- **Posljedice u slici:** crta vode prelazi kadar nešto ranije (na d ≈ 0,38 je na sredini), u završnom kadru vidi se malo više dna, bočica na kraju stoji oko 36 px niže.

### Što plan traži, a nije doslovno postignuto

**„Bočica: jedan luk prema dolje.”** Putanja središta bočice po ekranu i dalje ide gore, dolje, gore:

| | gore | dolje | gore | dolje |
|---|---|---|---|---|
| Izvorno | 259 px | 273 px | 308 px | 97 px |
| Jučer | 189 px | 226 px | 276 px | 35 px |
| Sada | 193 px | 196 px | 206 px | 35 px |

Prvi dio nastaje jer se kamera spušta prema vodi, pa bočica koja pluta dođe u sredinu kadra. Treći dio je pod vodom: dok se vidi, bočica se sada digne oko 100 px (jutros 216 px). Do nule se s ovom kamerom ne može: tek uronjena bočica mora biti cijela pod površinom, pa u kadar ulazi ispod sredine. Za putanju koja samo pada kamera bi pri uronu morala gledati oko 20° prema dolje, što mijenja cijeli prolaz kroz površinu. Nije rađeno.

### Ostalo provjereno

- **Kontrast teksta preko nove vode** (mjereno prema stvarnoj slici iza slova; prosjek / najgorih 5 % piksela, potrebno 4,5 za sitan tekst):

| Tekst | Desktop prije | Desktop sada | Mobitel prije | Mobitel sada |
|---|---|---|---|---|
| Nadnaslov na nebu | 4,7 / 4,3 | 6,0 / 5,4 | 4,7 / 3,7 | 6,0 / 4,8 |
| Uvodni tekst | 6,9 / 5,7 | 6,9 / 5,7 | 6,9 / 5,7 | 6,9 / 5,7 |
| „Zaroni” | 6,8 / 4,5 | 9,0 / 5,0 | 4,9 / 3,0 | 7,3 / 4,0 |
| Nadnaslov pod vodom (d = 0,80) | 6,6 / 3,5 | 7,5 / 6,3 | 5,7 / 3,0 | 7,6 / 6,4 |
| Oznake sastojaka (d = 0,80) | 7,2 / 6,1 | 7,5 / 5,8 | 6,1 / 5,0 | 8,3 / 5,9 |

  Izmjene: tamniji nadnaslov na nebu, svijetla aura oko „Zaroni”, sjena pod podvodnim nadnaslovom, na mobitelu mekana tamna podloga iza cijele poruke i gušće oznake. „Zaroni” na mobitelu u najtamnijim dolovima vala ostaje na 4,0. Krupni podvodni naslov je svugdje iznad 4,4 (potrebno 3). Dok poruka još ulazi (d ≈ 0,72, blok je poluproziran), podvodni nadnaslov je na 4,1–4,6.
- **HiDPI (2880×1800):** 60 fps, nijedna sličica dulja od 25 ms u mirovanju, zaronu i izronu; jutrošnja verzija jednako. Izvorna analiza navodila je 58 fps.
- **Hero, 1440×900:** 60 fps u oba smjera, nijedna sličica dulja od 25 ms.
- **Mobitel, rubovi:** hero i sastojci na mobitelima i slabijim uređajima nisu imali zaglađivanje rubova, pa su rubovi bočice bili nazubljeni. Dodano (hero: MSAA ×4 u render targetu; sastojci: zaglađivanje renderera). Na mobitelu se crta u maloj razlučivosti, pa je trošak malen, ali na pravom telefonu nije izmjeren.
- **Lom slike uz crtu vode** ublažen: snopovi svjetla su se pri prolasku vidjeli kao vijugave pruge.
- **Audit:** bez nalaza na svim stranicama. **Smanjeno kretanje:** sve scene rade, konzola čista.

### Napomena o mjerenjima

- Zastoji pri učitavanju u ovom su krugu ispali dva do tri puta veći nego jutros, i to jednako za jutrošnju i za današnju verziju. Uzrok je stanje računala (dugo snimanje, vjerojatno i stranica otvorena u drugom pregledniku), pa se iz njih ne može zaključiti ništa o izmjenama. Jutrošnja usporedba ostaje jedina mjerodavna.
- Prvo HiDPI mjerenje bilo je neispravno (greška u skripti i zagrijano računalo: do 38 fps). Ponovljeno je s pauzama za hlađenje; gore su ti rezultati.
- Brzina kamere između 0,47 i 0,49 naraste s oko 1,7 na 2,3 u/s u 100 ms. To je namjerno ubrzanje nakon sporog prolaska kroz površinu; jednako je bilo i jutros.

Novi alati u `_alati/snimanje`: `plancheck.mjs`, `okvir.mjs`, `kontrast.mjs`, `hidpi.mjs`.

## Plan za dalje (stanje 14. 11. 2026.)

Prijedlog redoslijeda; ništa od ovoga još nije napravljeno.

**Sljedeće na redu (ne treba nova odluka)**

- Provjera plana mjerenjem za obalu, sastojke i preglednik, kao što je napravljeno za hero. Obala: vidi li se kretanje kamere u pogledu od 3–5 s, čita li se natpis na bočici u kadru 16:7, pjena i zapljuskivanje u pokretu, fps u lakšoj verziji. Sastojci: sudari oznaka pri scrollu, ulaz jedan po jedan, mobitel. Preglednik: ulazni okret, veličina predmeta, nestajanje natpisa. Što ne bude ispunjeno, popraviti i ponovno izmjeriti.
- „Zaroni” na mobitelu: kontrast u najtamnijim dolovima vala je 4,0 (prag 4,5).
- Ponoviti mjerenje zastoja pri učitavanju na ohlađenom računalu, bez stranice otvorene u drugom pregledniku, naizmjence na jutrošnjoj i današnjoj verziji, barem tri puta.

**Čeka odluku**

- Strmija kamera pri uronu (oko 20° umjesto 9°), da bočica pod vodom po ekranu samo tone. Veći zahvat u prolaz kroz površinu. Preporuka: raditi samo ako dizanje od oko 100 px smeta kad se gleda uživo.
- Kratki trenutak bez proizvoda između urona i prolaska kamere. Preporuka: ostaviti.

**Treba drugi uređaj**

- Stvarni mobiteli (fps i izgled; ako je sporo, smanjiti omjer piksela ili u lakšoj verziji izostaviti zrno), Firefox i Safari, prvi posjet na drugom računalu.

Stanje na kraju dana: `_izvor/stanje-2026-11-14-kraj.zip`.

## Provjera plana mjerenjem: obala, sastojci, preglednik (15. 11. 2026.)

Isto što je 14. 11. napravljeno za hero: svaka tvrdnja plana provjerena je na telemetriji i filmu trenutne verzije (Intel Arc, 1440×900, kotačić ≈ 670 px/s; mobitel 390×844). Što nije bilo ispunjeno, popravljeno je i ponovno izmjereno. Laptop je cijelo vrijeme bio na bateriji; to ne utječe na položaje, sudare i trajanja animacija, ali utječe na mjerenja učitavanja (vidi „Zastoji pri učitavanju”).

### Obala

| Tvrdnja plana | Izmjereno | Ishod |
|---|---|---|
| Kretanje kamere vidi se u pogledu od 3–5 s | Bočica miruje u kadru (pomak < 0,3 px), pozadina se prema njoj pomiče: u prozoru od 3 s medijan 58 px (najviše 77), u prozoru od 5 s medijan 93 px. Gotovo mirno (< 8 px) je 7 % prozora od 3 s i 2 % prozora od 5 s, na krajevima njihanja. Kut kamere 0°–11,5°. | ispunjeno |
| Pomak sa scrollom | 12° za 1400 px scrolla, prati scroll stranice bez skokova | ispunjeno |
| Prilaz pri ulasku | Kad je platno 50 % vidljivo, prošlo je 30 % prilaza; kad je 90 % vidljivo, 58 %. Preostalih 42 % (bočica naraste oko 13 px) odigra se na punoj vidljivosti kroz 1,6 s. | djelomično: vidi se kraj prilaza, blag je |
| Natpis na bočici čita se u kadru 16:7 | Verzal „L'ADRIA” 8,8 px, kontrast poteza prema staklu 2,2:1 | nije bilo ispunjeno |
| Pjena i zapljuskivanje | Uz oblutak pjena pokriva 10–74 % zone zapljuskivanja, uz kamen 17–51 %, u valu od oko 7 s; na filmu se rub pjene širi, povlači i raspada u pahulje | ispunjeno |
| Fps u lakšoj verziji | Mobitel (platno 447×560 px, bez GTAO-a) 60 fps, 0 sličica > 25 ms; lakša verzija na punom kadru 60 fps; puna verzija 60 fps. Scena po sličici troši 0,5 ms glavne niti (puna 0,9 ms). | ispunjeno na ovom računalu; pravi telefon nije mjeren |

- **Natpis, popravak:** deblji rez (Cormorant 600), veća slova i tanak obrub koji podeblja najtanje poteze. Sada verzal 10,3 px, kontrast 3,7–3,9:1 (na HiDPI-u 4,3:1). Sitni redak („Hidratantna krema”, 3 px) ostaje ukras, ne čita se.
- **Pretpostavka koja se nije potvrdila:** da natpis blijedi zbog odsjaja okoline na tisku. Pokus uživo (odsjaj isključen) nije promijenio kontrast (2,2:1); uzrok su bili tanki potezi koji se pri smanjenju stope sa staklom.

### Sastojci

| Tvrdnja plana | Izmjereno | Ishod |
|---|---|---|
| Oznake se ne sudaraju pri scrollu | Stvarni obris svakog sastojka (svi vrhovi mreže) prema okvirima oznaka, svaku sličicu: nijedna oznaka ne pokriva tuđi sastojak, nema presjeka dviju oznaka ni oznake preko upute, u mirovanju, pri svakom odabiru, pri scrollu u oba smjera i zaustavljeno na svakih 100 px | ispunjeno |
| Odabrani sastojak ne izlazi preko ruba | Odabrano bilje izlazilo je 25–32 px preko donjeg ruba platna; oznake soli i bilja sjedale su na vlastiti sastojak | nije bilo ispunjeno |
| Ulaz jedan po jedan, u kadru | Pri običnom scrollu sol je bila u kadru 52 % trajanja svog ulaza, bilje 76 %; pri sporom scrollu (270 px/s) oboje 0 %: narasli su ispod ruba ekrana | nije bilo ispunjeno |
| Mobitel | Raspored bez sudara i izlazaka; dodir na sastojak u sceni nije ga odabirao | raspored ispunjen, odabir dodirom nije radio |

- **Odabir iz donjeg reda:** odabrani sastojak se podigne prema sredini, a gornji red mu se makne uvis. Ponovljeno mjerenje: bez izlazaka i bez oznake na sastojku, i uz zaključan odabir pri scrollu.
- **Ulaz:** svaki sastojak naraste kad mu središte dođe u kadar (vodi ga sama scena), najmanje 0,27 s nakon prethodnog, a oznaka mu se pojavi kad je gotov. U svih pet načina scrolla (običan, sa zaustavljanjem, spor, brz, spor sa zaustavljanjem na gornjem redu) svaki je sastojak 100 % trajanja ulaza u kadru; donji red čeka dok se ne doskrola.
- **Dodir:** klik ili dodir na sastojak u sceni ga zadrži, ponovni ga otpusti, dodir u prazno otpusti. Izmjereno na 390×844.
- **Ostaje:** na mobitelu su pozornica i popis sastojaka na različitim ekranima (pozornica y = 234–610, popis y = 1015–1352), pa se odabir s popisa u sceni ne vidi. Nije mijenjano.
- Fps 60, nijedna sličica > 25 ms (i uz mjerenje obrisa svake sličice).

### Preglednik proizvoda

| Tvrdnja plana | Izmjereno | Ishod |
|---|---|---|
| Ulazni okret se vidi cijeli | Kad je platno 90 % vidljivo, prošlo je 55 % okreta (19° od 34°); samostalna vrtnja nadovezala se bez stanke, model nije stao prema kupcu | nije bilo ispunjeno |
| Predmet veći u kadru | Teglica i jastučići 44 % visine pozornice; visoke ambalaže 81 %; kutija 50–54 %. Kod visokih ambalaža natpis je bio 7–15 px od dna predmeta, kod vrećice 12 px preko njega | djelomično |
| Natpis nestaje nakon prvog povlačenja | Nestane odmah, ostaje skriven nakon povratka s fotografije; klik bez povlačenja ga ne skriva; isto dodirom na mobitelu | ispunjeno |

- **Ulaz:** okret kreće 0,3 s nakon prve sličice (platno je tada 89 % vidljivo). Sada 0 % okreta prođe prije 90 % vidljivosti; okret je smiren nakon 1,5 s, model 1,3 s miruje prema kupcu, pa krene samostalna vrtnja. Okret uz to završava točno na cilju (prije 2–3° ranije zbog zbrajanja po sličici).
- **Veličina:** širina pri okretanju računa se iz stvarnog promjera oko osi, ne iz dijagonale tlocrta. Teglica 63 % visine i 76 % širine pozornice (mobitel 52 % i 74 %), jastučići 62 %, duo 60–68 %; kutija i visoke ambalaže kao prije. Najmanje 27 px do ruba u svakom položaju i pogledu.
- **Natpis prema predmetu:** predmet stoji oko 19 px više; razmak do natpisa 26–34 px za visoke ambalaže, 8 px za vrećicu.

### „Zaroni” na mobitelu

Polazna mjera s 30 uzoraka kroz 24 s (14. 11. tri uzorka): najgorih 5 % piksela 3,5–6,8, medijan 4,5, polovica uzoraka ispod praga 4,5. Iza natpisa je na uskom kadru dodana meka svijetla podloga. Sada 4,8–8,8, medijan 6,6, nijedan uzorak ispod 4,5.

### Zastoji pri učitavanju: nije zaključeno

Verzija od 13. 11. i današnja mjerene su naizmjence, po osam puta. Najduži zastoj (medijan, raspon):

| | Verzija od 13. 11. | Današnja |
|---|---|---|
| Naslovnica | 360 ms (228–734) | 634 ms (188–1316) |
| O nama | 650 ms (200–700) | 433 ms (167–1025) |
| Priprema sastojaka | 175 ms (78–367) | 150 ms (51–460) |

Laptop je bio na bateriji i rasipanje je veće od razlika: ista verzija pokazala je hero u 3D-u nakon 2,0–2,3 s ili tek nakon više od 6 s (verzija od 13. 11. u dva od pet pokretanja, današnja u tri od pet). Iz ovoga se ne može reći jesu li izmjene od 14. 11. usporile učitavanje naslovnice; brojke za naslovnicu idu u tom smjeru, ali uz ovakvo rasipanje to nije dokaz. Vidi se samo da zastoji na naslovnici uglavnom dolaze prije nego se 3D scena prikaže: od šest pokretanja u kojima se scena prikazala unutar mjerenja, u četiri nakon prikaza nije bilo nijednog, u dva po jedan (134 i 417 ms). Mjerenje treba ponoviti s laptopom na punjaču.

### Provjere nakon izmjena

Audit bez nalaza na svih pet stranica (naslovnica i O nama i na mobitelu). Smanjeno kretanje: sve četiri scene se prikažu, oznake sastojaka vidljive, konzola čista. `scena.html` radi.

Novi alati u `_alati/snimanje`: `obala.mjs`, `sastojci.mjs`, `preglednik.mjs`; `stalls.mjs` i `cold.mjs` primaju adresu verzije. Sastojci i preglednik izlažu se kao `window.__LADRIA_INGR__` i `window.__LADRIA_VIEWER__`.

### Plan za dalje (stanje 15. 11. 2026.)

- Ponoviti mjerenje zastoja i prvog prikaza na punjaču (`stalls.mjs` i `cold.mjs` naizmjence na obje verzije).
- Čeka odluku: strmija kamera pri uronu; trenutak bez proizvoda između urona i prolaska kamere (oboje kao 14. 11.); mobitel: treba li popis sastojaka biti uz pozornicu.
- Treba drugi uređaj: stvarni mobiteli (fps heroja, obale i sastojaka), Firefox i Safari, prvi posjet na drugom računalu.
- Dojam ocjenjuje vlasnica projekta. Novo za pogledati: natpis na bočici na obali, veća teglica u pregledniku i ulazni okret, ulaz sastojaka pri sporom scrollu, podloga iza „Zaroni” na mobitelu, pjena uz kamen (dok je široka, izgleda kao gladak svijetli pojas).

Stanje prije ovog kruga: `_izvor/stanje-2026-11-14-kraj.zip`. Stanje na kraju: `_izvor/stanje-2026-11-15.zip`.

## Nastavak 27. 11. 2026.: nova bočica u heroju (Restorative Mist)

Na zahtjev vlasnice projekta krem bočica s pumpicom zamijenjena je bočicom Restorative Mist prema fotografijama ambalaže (`Ladria pictures/Bocica za uron`: sprijeda, bok, straga, odozgo, packshot).

### Model (`js/three/products3d.js`: `createMistHero`, `MIST_HERO`)

- Mat bijelo tijelo (#ECEDED), visina tijela ≈ 2,2 promjera, gotovo ravno rame, blago zaobljeno dno. Polumjer 0,4, ukupna visina 2,49 (stara bočica: 0,53 i 2,18).
- Kromirana glava raspršivača u tri stepenice: široki prsten s obrubom, uža stepenica, glava s tamnim umetkom na vrhu i rupicom sprijeda. Bez prozirnog poklopca (odluka 27. 11.).
- Krom ima vlastitu okolinu (canvas s vodoravnim i okomitim prugama). Sa svijetlom okolinom scene izgledao je kao bijela plastika.
- Tisak: sprijeda okomito „L’ADRIA” (tirkizni Cormorant, ≈ 70 % visine tijela, čita se odozdo prema gore) i uz njega „RESTORATIVE MIST” (sivi Inter). Straga kratki blok sitnog teksta: upute, crta, nazivi na pet jezika, 125 ml (naznaka, odluka 27. 11.).
- Staru `createCreamBottle` koristio je samo hero; funkcija je ostala u datoteci, ništa je više ne poziva.

### Hero (`js/three/sea-scene.js`)

- Mjere bočice (polovica visine, polumjer) uzimaju se iz `MIST_HERO`: plutanje, uron, granice kadra, odraz i sjena na vodi, prsten pjene, rub vode. Granica kroma u odrazu na vodi: 70 % visine (prije 78 %).
- Bočica pluta plićje: uronjeno ≈ 9 % visine (prije 24 %). Okomiti natpis počinje na 10 % visine, pa je „L’” bio pod vodom (provjereno mjerenjem kuta prema kameri: natpis je bio okrenut prema kameri, skrivala ga je voda).
- Početni zakret prema kameri 0,1 rad (prije -0,28, za vodoravnu etiketu).
- Mjerilo na desktopu 1,02 (prije 1,15): bočica je visoka kao stara, samo uža. Uz 1,15 bila je odrezana dnom kadra 7–26 px kad se scroll zaustavi na d = 0,40–0,42. Mobitel nepromijenjen (0,78).
- Boje za odraz na vodi: tijelo #ECEDED, krom #B9C0C6.

### Izmjereno (Intel Arc, 1440×900, kotačić ≈ 670 px/s; laptop na bateriji)

| | 14. 11. (krem bočica) | 27. 11. (Restorative Mist) |
|---|---|---|
| Fps zaron / izron | 60 / 60 | 59,9 / 60,0 (jedna sličica 33 ms) |
| Bočica cijela u kadru (stoji usred zarona) | da | da, desktop i mobitel, svaka točka d = 0,40–0,70 |
| Najmanji razmak do ruba u pokretu | 48 px | 81 px (desktop) |
| Izron, najveća brzina dok se vidi | 334–350 px/s | 334–353 px/s |
| Putanja po ekranu (gore / dolje / gore) | 193 / 196 / 206 px | 183 / 250 / 187 px |
| Kamera | samo se spušta | samo se spušta (10,9°) |

Pomak prema dolje pri uronu veći je (250 px) jer bočica pluta više, pa do potpunog urona prijeđe dulji put. Smanjeno kretanje radi, konzola bez grešaka i upozorenja.

Stanje prije ove izmjene: `_izvor/stanje-2026-11-27.zip`.
