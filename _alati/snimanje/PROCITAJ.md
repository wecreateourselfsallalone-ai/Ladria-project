# Snimanje i mjerenje animacija

Alati kojima su analizirane i provjerene Three.js scene (vidi `graphic overhole.md`). Rade preko
Chrome DevToolsa na pravom GPU-u (headless Chrome, `--use-angle=d3d11`), šalju stvarne događaje
kotačića i bilježe telemetriju svake sličice. Ne mijenjaju projekt.

Prije pokretanja: lokalni server na portu 8766 (`_alati\serve.ps1 -Root . -Port 8766`) i Node 22+.
Snimke idu u privremenu mapu sustava (`ladria-snimke`) ili u mapu iz varijable `LADRIA_OUT`;
podmapu bira varijabla `OUT` (za `others.mjs` još `OUTA` i `OUTP`).

| Skripta | Što radi |
|---|---|
| `hero.mjs [load,idle,wheel,film,fast,steps]` | Zaron na naslovnici: film, fps, tablica kretanja bočice i kamere, telemetrija (`tel-*.json`) |
| `others.mjs [jank,mobile,about,pdp]` | Mobilni zaron, obala, sastojci, preglednik: filmovi, fps, zastoji |
| `stalls.mjs <baza> [n] [home,about,pdp]` | Zastoji glavne niti (> 50 ms) pri učitavanju, s vremenom svakog zastoja i trenutkom prikaza scene; za usporedbu dviju verzija jedne uz drugu |
| `telstat.mjs <tel.json>…` | Najveća brzina bočice na ekranu iz telemetrije (samo dok se bočica vidi) |
| `plancheck.mjs <tel-down.json>…` | Putanja bočice po ekranu, povratni trzaji pogleda kamere, skokovi brzine kamere |
| `okvir.mjs [mobile]` | Je li bočica cijela u kadru: u pokretu i kad se scroll zaustavi usred zarona |
| `kontrast.mjs [mobile]` | Kontrast teksta heroja prema stvarnoj slici iza slova (prosjek i najgorih 5 % piksela) |
| `hidpi.mjs <baza>…` | Fps heroja na 2880×1800, s pauzama za hlađenje između pokretanja |
| `mis.mjs` | Mreškanje pod mišem: jačina kroz vrijeme, sličice s efektom i bez njega |
| `reduced.mjs` | Sve scene uz smanjeno kretanje |
| `cold.mjs [baza] [n]` | Vrijeme do prve 3D sličice sa svježim profilom preglednika i pri ponovnom učitavanju u istom profilu |
| `ingr.mjs <izlaz> [mobile]` | Sastojci: mirovanje, odabir, fps |
| `obala.mjs [ulaz,kamera,scroll,natpis,pjena,lako]` | Obala: prilaz kamere prema pretapanju platna, pomak orijentira u prozorima od 3 i 5 s, kamera pri scrollu, veličina i kontrast natpisa na bočici, pjena kroz vrijeme (zona zapljuskivanja), fps lakše verzije |
| `sastojci.mjs [odabir,scroll,ulaz,mobitel]` | Sastojci: sjeda li oznaka na sastojak (stvarni obris), sudari oznaka, izlasci preko ruba, u mirovanju, pri odabiru i pri scrollu; je li svaki sastojak u kadru dok ulazi; mobitel i odabir dodirom |
| `preglednik.mjs [ulaz,velicina,natpis] [mobile]` | Preglednik: koliko se ulaznog okreta odigra dok je platno prozirno, koliko model miruje prema kupcu, udio pozornice po oblicima ambalaže, natpis „Povuci za okretanje” |
| `shot.mjs <url> <izlaz> <scrollovi> …` | Sličice u punoj veličini |
| `cdp.mjs` | Zajednički klijent (pokretanje Chromea, sličice, kontaktni listovi) |

Usporedba s ranijom verzijom: raspakirati kopiju iz `_izvor` u zasebnu mapu, poslužiti je na drugom
portu i pokrenuti `stalls.mjs` naizmjence na obje (mjerenja učitavanja jako variraju od pokretanja
do pokretanja, pa jedno mjerenje nije dovoljno).

Mjerenja fps-a i zastoja ovise o temperaturi računala: nakon duge serije snimanja (osobito na HiDPI)
brojke se pogoršaju za svaku verziju. Prije usporedbe pričekati nekoliko minuta i mjeriti naizmjence.

Mjeriti s laptopom na punjaču. Na bateriji zastoji pri učitavanju i vrijeme do prve 3D sličice jako variraju (15. 11. 2026.: ista verzija 2,2 s ili više od 6 s do prikaza heroja), pa usporedba verzija ne vrijedi. Fps scena u mirovanju pritom je ostao 60.

Snimanje sličica tijekom mjerenja samo ruši fps (obala 57 umjesto 60 fps), pa se fps mjeri u zasebnom prolazu bez sličica. Usporavanje procesora preko DevToolsa (`Emulation.setCPUThrottlingRate`) daje neponovljive brojke; korisnija je mjera vrijeme koje scena po sličici troši na glavnoj niti.
