# Projektalapok

A Scaratron egy egyetemi deep learning projekt. Webkamerás
szemállapot-, fejelfordulás- és arckifejezés-felismerésre épülő
Chrome/Edge bővítményt készítünk, konfigurálható jumpscare-rel.

## Fő technikai irányok

- Python, uv és PyTorch a modellek tanításához.
- Nulláról tanított modellek szemállapotra és hét arckifejezésre.
- Előtanított arcdetektor/arcpontmodell használható előfeldolgozáshoz.
- ONNX-export és helyi böngészős futtatás.
- TypeScript és Manifest V3 a bővítményhez.
- Időbeli kiértékelés és egyszerű ÉS/VAGY feltételcsoportok.
- A megfigyelt jelek nem bizonyítják a felhasználó tényleges
  érzelmét, fáradtságát vagy figyelmi állapotát.

## Munkavégzési szabályok

- Kódot létrehozni, módosítani, törölni vagy refaktorálni kizárólag
  a felhasználó kifejezett kérésére szabad.
- Tervezési, magyarázati vagy vizsgálati kérés nem engedély kódírásra.
- Dokumentációs kérés kizárólag a kért dokumentáció módosítására jogosít.
- Függőségeket, konfigurációt és fejlesztői eszközöket csak az adott
  feladatra vonatkozó kifejezett kérés alapján módosíts.
- Automatikus javítást és formázást csak engedélyezett módosítás
  részeként futtass; ellenőrzéshez használd a csak olvasó módot.
- Mindig figyelj a DRY és SOLID elvekre.
- Kerüld a duplikált logikát, a túl sok felelősségű komponenseket
  és az indokolatlan absztrakciókat.
- Válaszd külön az adatfeldolgozást, tanítást, kiértékelést,
  inferenciát és a bővítmény megjelenítési logikáját.

## Reprodukálhatóság és adatok

- A függőségeket uv-val kezeld; a uv.lock kerüljön verziókövetésbe.
- Rögzítsd a kísérletek konfigurációját, seedjét és adatszétosztását.
- Kerüld a személyek és videók közötti tanító/teszt adatszivárgást.
- Nyers felvételek, adatkészletek, checkpointok és titkok
  ne kerüljenek Gitbe.
- A kész bővítmény helyben dolgozza fel a kameraképet.