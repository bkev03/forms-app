# Felhasználói folyamatok

Két szerepkör van, regisztrációkor választható:

- **Szerkesztő:** kérdőívet készít és publikál, elemzi és exportálja a válaszokat. Csak a saját kérdőívei felett van joga.
- **Kitöltő:** publikált kérdőívet tölt ki (kérdőívenként egyszer), és visszanézi a saját válaszait.

A felület feliratai angolok, ezért a lépésekben a gombok és menüpontok angol neve szerepel.

| # | Folyamat | Szereplő | Automatizált ellenőrzés |
|---|---|---|---|
| UF1 | Kérdőív létrehozása és publikálása | szerkesztő | folyamatteszt, füstteszt |
| UF2 | Kérdőív kitöltése | kitöltő | folyamatteszt, füstteszt |
| UF3 | Eredmények elemzése és export | szerkesztő | folyamatteszt, füstteszt |
| UF4 | Hibák és helyreállítás | mindkettő | integrációs tesztek, füstteszt |

- **Folyamatteszt:** [user-flow.test.js](../backend/test/integration/user-flow.test.js), valódi MongoDB-vel, a worker egy ciklusát közvetlenül futtatva.
- **Füstteszt:** [smoke.sh](../scripts/smoke.sh) (`make smoke`), a futó konténereken, a nyilvános belépési ponton és a valódi workerrel. A CI minden futásban elvégzi.

Mindkettő a HTTP API-n keresztül ellenőriz. A böngészős felület lépéseit automatizált teszt nem játssza végig, a frontendet lint és build ellenőrzi.

## UF1: Kérdőív létrehozása és publikálása

**Előfeltétel:** szerkesztőként regisztrált felhasználó.

1. Bejelentkezés (**Log in**).
2. **My forms** → **+ New form**.
3. Cím, opcionális leírás, majd **+ Add question** minden kérdéshez. Típusok: rövid szöveg, hosszú szöveg, egy választás, több választás, legördülő. A választós típusokhoz legalább két lehetőség kell.
4. **Save:** a kérdőív vázlat (**Draft**), csak a tulajdonos látja.
5. A listában **Publish**.

**Eredmény:** a kérdőív **Published** állapotú, és megjelenik a nyitólapon bejelentkezés nélkül is.

| Lépés | API |
|---|---|
| létrehozás | `POST /api/forms` → `201` |
| publikálás | `PATCH /api/forms/:id/status` → `200` |
| nyilvános lista | `GET /api/forms` |

## UF2: Kérdőív kitöltése

**Előfeltétel:** van publikált kérdőív.

1. A nyitólapon (**Home**) a kérdőív kiválasztása; ehhez nem kell bejelentkezni.
2. A kérdések megválaszolása, **Submit response**.
3. Ha a látogató nincs bejelentkezve, a felület a bejelentkezéshez irányítja, majd vissza a kérdőívhez. A bejelentkezés előtt beírt válaszok nem maradnak meg.
4. Sikeres beküldés után „Thank you!” üzenet.
5. **My responses:** a saját válaszok listája és részletei.

**Eredmény:** a válasz eltárolódik, a szerkesztő látja a **Responses** és a **Statistics** oldalon.

| Lépés | API |
|---|---|
| kérdőív megnyitása | `GET /api/forms/:id` → `200` |
| beküldés | `POST /api/responses` → `201` |
| saját válaszok | `GET /api/responses/my-responses` |

## UF3: Eredmények elemzése és export

**Előfeltétel:** saját kérdőív, legalább egy válasszal.

1. **My forms** → **Responses:** a beérkezett válaszok egyenként.
2. **My forms** → **Statistics:** összes válasz, az utolsó 30 nap beküldései, kérdésenkénti kitöltöttség, választási lehetőségek megoszlása, legutóbbi szöveges válaszok.
3. **Export responses:** az API egy feladatot vesz fel a sorba, a háttérfolyamat (worker) dolgozza fel. A felület mutatja az állapotot és a haladást.
4. **Download CSV**, amikor az export elkészült.

**Eredmény:** CSV-fájl az összes válasszal, ékezet- és idézőjel-helyesen.

| Lépés | API |
|---|---|
| statisztika | `GET /api/forms/:id/stats` |
| export kérése | `POST /api/forms/:id/exports` → `202` + `jobId` |
| állapot | `GET /api/exports/:jobId` |
| letöltés | `GET /api/exports/:jobId/download` (amíg nem kész: `409`) |

## UF4: Hibák és helyreállítás

### Elutasított beküldés

| Helyzet | Válasz | Mit tehet a felhasználó |
|---|---|---|
| ugyanarra a kérdőívre másodszor küld be | `409`, „You have already submitted a response to this form.” | a korábbi válasz a **My responses** alatt megtekinthető |
| hiányzik egy kötelező válasz | `400`, a hiányt megnevező üzenet | pótolja és újra beküldi, a beírt válaszok megmaradnak |
| a kérdőívet közben bezárták | `403`, „This form is no longer accepting responses.” | nincs teendő, a szerkesztő nyithatja újra |

Az ismételt beküldést párhuzamos kérések esetén is az adatbázis egyedi indexe (`formId` + `userId`) akadályozza meg.

### Lejárt vagy érvénytelen bejelentkezés

1. A szerver `401`-gyel válaszol (a token 3 napig érvényes).
2. A felület törli a tárolt tokent és kijelentkeztetett állapotba vált.
3. Védett oldalon azonnal a bejelentkezéshez irányít, majd vissza ugyanarra az oldalra. Kitöltés közben a **Submit response** újbóli megnyomása vezet a bejelentkezéshez.
4. Bejelentkezés után a művelet folytatható. A még be nem küldött válaszokat újra ki kell tölteni.

Kézi kipróbálás: bejelentkezve a böngésző fejlesztői eszközeiben a `localStorage` `token` értékét írd át, majd nyisd meg a **My responses** oldalt.

### Export közbeni hibák

| Helyzet | Mi történik |
|---|---|
| már fut export ugyanarra a kérdőívre | `409`, a felület a futó feladatot követi tovább |
| nem fut a worker | a feladat `pending` marad, és a worker indulása után feldolgozódik |
| a worker feldolgozás közben leáll | a lefoglalás lejárta után a feladat újra kiosztható, legfeljebb 3 próbálkozásig ([ADR-0002](adr/0002-background-worker.md)) |

## Üzemeltetési helyreállítási utak

| Helyzet | Helyreállítás | Leírás |
|---|---|---|
| az adatbázis kiesik | a backend nem kész (`503` a `/readyz`-n), riasztás tüzel; az adatbázis visszatérése után magától helyreáll | [postmortem](postmortems/2026-12-13-database-outage.md) |
| hibás kiadás | `git revert`, az Argo CD visszaállítja az előző verziót | [rollback runbook](runbooks/rollback.md) |
| adatvesztés | visszaállítás mentésből | [mentés és visszaállítás](runbooks/backup-restore.md) |
| törlődik egy pod vagy kézzel módosítják a klasztert | a Kubernetes, illetve az Argo CD visszaállítja a Gitben leírt állapotot | [kísérletek](reliability/experiments.md) |
