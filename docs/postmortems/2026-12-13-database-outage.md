# Postmortem: az éles adatbázis kiesése (kísérlet)

Hibáztatásmentes elemzés egy szándékosan előidézett kiesésről, 2026-12-13, `forms-prod`.

## Összefoglaló

A MongoDB leállt, ezért a backend podok nem voltak készek, és az alkalmazás API-ja kb. 100 másodpercig nem szolgált ki kéréseket. Az adatbázis visszaindítása után a rendszer beavatkozás nélkül helyreállt.

## Hatás

- Az `/api/forms` folyamatos lekérdezésében 172 kérésből 157 hibás volt (151 darab 502, 6 időtúllépés); a hibás szakasz kb. 100 másodpercig tartott.
- A statikus oldal elérhető maradt, az adatot igénylő funkciók nem működtek.
- Adat nem veszett el: a rekordok száma a kiesés előtt és után azonos.
- Error budget: 100 s a 28 napos kb. 12 100 s keret **0,8%-a**.

## Idővonal

| Idő | Esemény |
|---|---|
| 20:47:02 | `mongodb` StatefulSet 0 replikára skálázva; az első kérés időtúllépéssel elhasal |
| 20:47:02 után | a backend readiness probe-ja megbukik, a podok kikerülnek a Service-ből, az nginx 502-t ad |
| 20:48:29 | a `BackendUnavailable` riasztás tüzel (87 s) |
| 20:48:30 | `mongodb` vissza 1 replikára |
| 20:48:42 | az utolsó hibás kérés |

## Kiváltó ok

Az egypéldányos adatbázis leállása. Az alkalmazás minden adatművelete ettől függ, tartalék példány nincs.

## Észlelés

Riasztás 87 másodperc után. A hibaarányra épülő SLI **nem jelezte** a kiesést: a backend podok kikerültek a forgalomból, a kérések el sem jutottak hozzájuk, így az 502-k nem szerepelnek a backend metrikáiban.

## Mi ment jól

- A readiness probe kivette a hibás podokat, a liveness probe viszont nem indította őket fölöslegesen újra.
- A helyreállás automatikus volt, az adat a PVC-n megmaradt.
- A riasztás a tünetre figyelt, és tüzelt akkor is, amikor a hibaarány nem látszott.

## Mi ment rosszul

- A riasztás a tünetet mutatta (nincs kész backend), az okot nem.
- Az SLI vak a belépési ponton keletkező hibákra.
- Egyes kérések a kiesés elején nem gyors hibát kaptak, hanem várakoztak az időtúllépésig.

## Teendők

| Teendő | Állapot |
|---|---|
| `MongoDBUnavailable` riasztás, amely 30 másodperc után az okra mutat | **kész** (chart) |
| A hibaarány mérése a belépési ponton is (nginx vagy ingress metrikák) | nyitott |
| Rövidebb adatbázis-kiválasztási időkorlát, hogy a kérés gyorsan hibázzon | nyitott |
| Éles környezetben MongoDB replika halmaz vagy menedzselt adatbázis | nyitott, a helyi klaszter keretein túl |
