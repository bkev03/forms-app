# QuickForms — Projektdokumentáció

Kapcsolódó dokumentumok: [felhasználói folyamatok](user-flows.md), [architektúra](architecture.md), [SLO és megfigyelhetőség](slo.md), [biztonság](security.md).

## 1. Technológiai stack

### Backend

| Technológia | Verzió | Szerepe |
|-------------|--------|---------|
| Node.js | 24 | Futtatókörnyezet (a Mongoose 9 legalább 20.19-et kíván) |
| Express | 5.x | HTTP keretrendszer, útvonalkezelés |
| Mongoose | 9.x | MongoDB ODM, séma-definíció és validáció |
| MongoDB | 8.0 | Dokumentum-alapú adatbázis |
| jsonwebtoken | 9.x | JWT generálás és verifikáció |
| bcrypt | 6.x | Jelszó hashelés |
| validator | 13.x | E-mail-cím és jelszóerősség ellenőrzése regisztrációkor |
| cors | 2.x | Cross-Origin Resource Sharing middleware |
| dotenv | 17.x | Környezeti változók betöltése |
| pino | 10.x | Strukturált (JSON) naplózás |
| prom-client | 15.x | Prometheus-metrikák |
| nodemon | 3.x | Automatikus újraindítás fejlesztés közben (fejlesztői függőség) |

### Frontend

| Technológia | Verzió | Szerepe |
|-------------|--------|---------|
| React | 18.x | UI komponens könyvtár |
| Vite | 6.x | Build eszköz és fejlesztői szerver |
| React Router | 7.x | Kliensoldali útvonalkezelés |
| Sima CSS | — | Stílusok (nincs UI keretrendszer) |

---

## 2. Technológiai döntések indoklása

A MERN stack választásának indoklása: [ADR-0001](adr/0001-mern-stack.md). A többi döntés és az elvetett alternatívák: [architektúra](architecture.md#technológiai-választások).

---

## 3. Funkcionális követelmények

### 3.1 Felhasználókezelés

| # | Követelmény | Állapot |
|---|-------------|---------|
| F1 | A felhasználók felhasználónévvel, e-mail-lel, jelszóval és szerepkörrel (editor vagy filler) tudnak regisztrálni | Megvalósítva |
| F2 | A felhasználók e-mail-lel és jelszóval tudnak bejelentkezni | Megvalósítva |
| F3 | Bejelentkezéskor és regisztrációkor a felhasználó 3 napig érvényes JWT tokent kap | Megvalósítva |
| F4 | A bejelentkezett felhasználó megtekintheti saját profilját | Megvalósítva |
| F5 | A felhasználó automatikusan kijelentkezik, ha a tokenje lejár vagy érvénytelenné válik | Megvalósítva |

### 3.2 Kérdőívkezelés (Szerkesztő)

| # | Követelmény | Állapot |
|---|-------------|---------|
| F6 | A szerkesztők új kérdőívet hozhatnak létre címmel és leírással | Megvalósítva |
| F7 | A szerkesztők kérdéseket adhatnak a kérdőívhez | Megvalósítva |
| F8 | Támogatott kérdéstípusok: rövid szöveges, hosszú szöveges, egyszeres választós, többszörös választós, legördülő | Megvalósítva |
| F9 | A választós típusú kérdéseknél (egyszeres, többszörös, legördülő) legalább 2 lehetőség szükséges | Megvalósítva |
| F10 | A kérdések megjelölhetők kötelezőként | Megvalósítva |
| F11 | A szerkesztők módosíthatják saját kérdőíveiket (cím, leírás, kérdések) | Megvalósítva |
| F12 | A szerkesztők törölhetik saját kérdőíveiket; a hozzá tartozó válaszok is törlődnek | Megvalósítva |
| F13 | A szerkesztők publikálhatják vagy visszavonhatják a kérdőívet (nyitott/zárt állapot váltás) | Megvalósítva |
| F14 | Az új kérdőívek alapértelmezetten vázlat (zárt) állapotban jönnek létre | Megvalósítva |
| F15 | A szerkesztők megtekinthetik saját kérdőíveikre beérkezett összes választ | Megvalósítva |
| F16 | A szerkesztők megtekinthetik bármelyik beérkezett válasz részleteit | Megvalósítva |

### 3.3 Kérdőív kitöltése (Kitöltő / Bármely bejelentkezett felhasználó)

| # | Követelmény | Állapot |
|---|-------------|---------|
| F17 | Bármely látogató böngészheti a nyitott (publikált) kérdőívek listáját bejelentkezés nélkül | Megvalósítva |
| F18 | Bármely látogató megtekintheti egy nyitott kérdőív kérdéseit bejelentkezés nélkül | Megvalósítva |
| F19 | A bejelentkezett felhasználók választ adhatnak be nyitott kérdőívekre | Megvalósítva |
| F20 | Minden felhasználó kérdőívenként legfeljebb egyszer tölthet ki egy kérdőívet (az ismétlés 409-es hibával elutasítva) | Megvalósítva |
| F21 | A kötelező kérdésekre válaszolni kell a beküldés előtt | Megvalósítva |
| F22 | A bejelentkezett felhasználók megtekinthetik saját korábban beküldött válaszaik listáját | Megvalósítva |
| F23 | A bejelentkezett felhasználók megtekinthetik saját válaszaik részleteit | Megvalósítva |

### 3.4 Hozzáférés-vezérlés

| # | Követelmény | Állapot |
|---|-------------|---------|
| F24 | Kérdőívet csak szerkesztők hozhatnak létre, módosíthatnak, törölhetnek és publikálhatnak | Megvalósítva |
| F25 | A szerkesztők csak saját kérdőíveiket kezelhetik, másokét nem | Megvalósítva |
| F26 | A zárt kérdőívek senki számára nem láthatók a tulajdonoson kívül | Megvalósítva |
| F27 | A válasz részletei csak a beküldő vagy a kérdőív tulajdonosa számára érhetők el | Megvalósítva |
| F28 | A nem bejelentkezett felhasználókat a rendszer a bejelentkezési oldalra irányítja, ha védett műveletet kísérelnének meg | Megvalósítva |

### 3.5 Elemzés és export (Szerkesztő)

| # | Követelmény | Állapot |
|---|-------------|---------|
| F29 | A szerkesztő statisztikát lát saját kérdőíveiről: összes válasz, az utolsó 30 nap beküldései, kérdésenkénti kitöltöttség | Megvalósítva |
| F30 | A választós kérdéseknél lehetőségenkénti darabszám és arány, a szöveges kérdéseknél a legutóbbi válaszok láthatók | Megvalósítva |
| F31 | A szerkesztő CSV-exportot kérhet; az export háttérfolyamatban készül, a haladás követhető | Megvalósítva |
| F32 | A kész CSV letölthető; kérdőívenként egyszerre csak egy export futhat | Megvalósítva |
| F33 | A beküldött válaszok típusa és értéke a kérdés definíciója szerint ellenőrzött | Megvalósítva |

---

## 4. Nem-funkcionális követelmények

### 4.1 Biztonság

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF1 | A jelszavak bcrypttel hashelve tárolódnak, soha nem plain text formátumban | Megvalósítva |
| NF2 | A JWT tokeneket egy környezeti változóban tárolt titkos kulccsal írják alá | Megvalósítva |
| NF3 | Az összes védett API végpont érvényes Bearer tokent vár az `Authorization` fejlécben | Megvalósítva |
| NF4 | A szerepköralapú hozzáférés-vezérlés szerver oldalon van érvényesítve, nem csak kliensen | Megvalósítva |
| NF5 | Az erőforrások tulajdonjoga (kérdőív, válasz) minden módosító kérésnél szerver oldalon ellenőrzött | Megvalósítva |
| NF6 | Az érzékeny konfigurációk (titkos kulcs, adatbázis URL) `.env` fájlban tárolódnak, nem kerülnek a verziókövetőbe | Megvalósítva |
| NF7 | A CORS környezeti változón keresztül konfigurálható a cross-origin hozzáférés korlátozásához | Megvalósítva |

### 4.2 Megbízhatóság és helyesség

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF8 | Érvénytelen MongoDB ObjectId esetén HTTP 400-at ad vissza, nem 500-as szerverhiba | Megvalósítva |
| NF9 | A Mongoose validációs hibák HTTP 400-ként, leíró hibaüzenettel térnek vissza | Megvalósítva |
| NF10 | Lejárt vagy érvénytelen JWT token HTTP 401-et eredményez, nem szerveromlást | Megvalósítva |
| NF11 | Kaszkád törlés: egy kérdőív törlése az összes hozzá tartozó választ is törli | Megvalósítva |

### 4.3 Használhatóság

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF12 | Az alkalmazás alapvető folyamatai (regisztráció, kérdőív kitöltése, válaszok megtekintése) útmutatás nélkül elvégezhetők | Megvalósítva |
| NF13 | A navigáció tükrözi a felhasználó szerepkörét (a szerkesztőknek fenntartott linkek a kitöltők elől rejtve) | Megvalósítva |
| NF14 | Sikertelen műveletek esetén (validációs hiba, auth-hiba) a felhasználó érthető hibaüzenetet kap | Megvalósítva |
| NF15 | A felület jelzi, hogy egy kérdőív publikált vagy vázlat állapotban van-e | Megvalósítva |

### 4.4 Teljesítmény

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF16 | A lista végpontok lapozhatók (`?page` és `?limit` paraméterekkel, oldalanként max. 100 elem) | Megvalósítva |
| NF17 | A válaszlista a kérdőív címét egyetlen lekérdezésben hozza le Mongoose populate-tel (N+1 elkerülve) | Megvalósítva |

### 4.5 Karbantarthatóság

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF18 | A backend rétegelt architektúrát alkalmaz: route-ok → controllerek → modellek | Megvalósítva |
| NF19 | A hitelesítési logika újrafelhasználható middleware-ekbe van centralizálva (`requireAuth`, `requireRole`, `optionalAuth`) | Megvalósítva |
| NF20 | A hibakezelés egy közös segédprogramba van centralizálva (`handleError.js`) | Megvalósítva |
| NF21 | Minden környezetfüggő érték környezeti változóból olvasódik (helyben `.env`); a szükséges kulcsokat `.env.example` dokumentálja | Megvalósítva |

### 4.6 Üzemeltethetőség

| # | Követelmény | Állapot |
|---|-------------|---------|
| NF22 | Titok nem kerül a repóba és az image-ekbe; a CI titok- és sebezhetőség-vizsgálatot futtat | Megvalósítva |
| NF23 | Liveness, readiness és verzió végpont | Megvalósítva |
| NF24 | Leálláskor a folyamatban lévő kérések és feladatok rendezetten lezárulnak | Megvalósítva |
| NF25 | Strukturált napló kérés-azonosítóval, Prometheus-metrikák, SLO-k és riasztások | Megvalósítva |
| NF26 | Egység-, integrációs, folyamat- és füstteszt a CI-ban | Megvalósítva |
| NF27 | Az alkalmazás konténerei nem root felhasználóval, csak olvasható fájlrendszerrel futnak | Megvalósítva |
| NF28 | A klaszter, a környezetek és a telepítés kódból előállítható | Megvalósítva |
| NF29 | Az adatbázis menthető és visszaállítható | Megvalósítva |
