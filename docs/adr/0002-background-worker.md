# ADR-0002: Háttérfeldolgozás MongoDB-alapú job-sorral

**Állapot:** elfogadva

## Kontextus

A válaszok CSV-exportja nagy adathalmazon sokáig tart. HTTP-kérés közben elvégezve rontaná az API válaszidejét, és egy újraindítás elveszítené a munkát. Olyan megoldás kell, amely külön folyamatban fut, túléli az újraindítást, és kevés új elemet hoz a rendszerbe.

## Döntés

- A job-sor egy MongoDB kollekció (`jobs`); a feldolgozó külön folyamat (`node src/worker.js`) ugyanabból a kódbázisból és image-ből.
- A lefoglalás atomi `findOneAndUpdate`. A futó jobot lease védi (`lockedAt`, `lockedBy`), amelyet a worker rendszeresen megújít. A lejárt lease-ű jobot másik worker átveheti, legfeljebb 3 próbálkozásig.
- A worker lekérdezéssel (polling) keres munkát.
- Az elkészült CSV a job dokumentumába kerül, és 7 nap után TTL-index törli.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Redis + BullMQ | Érettebb sorkezelés, de új állapotos komponens: telepítés, mentés, megfigyelés és titokkezelés is jár vele. Ennél a terhelésnél nem indokolt. |
| `setInterval` az API folyamatában | A hosszú feldolgozás az API késleltetését rontja, a két rész nem skálázható és nem indítható újra külön. |
| Change stream a polling helyett | Replica set kell hozzá; a projekt egypéldányos MongoDB-t használ. |

## Következmények

- A job-ok a meglévő adatbázis mentésébe is bekerülnek; nincs új infrastruktúra.
- A polling legfeljebb egy lekérdezési időköznyi késést okoz.
- Az eredmény mérete a MongoDB 16 MB-os dokumentumkorlátja miatt legfeljebb 15 MB.
- A job legalább egyszer fut le: átvett lease után a feldolgozás elölről indul. Az export ismételhető, mellékhatása nincs.

## Mikor érdemes váltani

Ha a fájlok meghaladják a korlátot (GridFS vagy objektumtár), ha sokféle és sűrű job jelenik meg (dedikált üzenetsor), vagy ha a polling terhelése mérhetővé válik.
