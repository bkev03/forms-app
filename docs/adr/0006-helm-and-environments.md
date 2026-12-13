# ADR-0006: Deklaratív telepítés Helm charttal, két környezetben

**Állapot:** elfogadva

## Kontextus

Ugyanazt az alkalmazást fejlesztői és éles jellegű környezetbe kell telepíteni, eltérő beállításokkal, leállás nélküli verzióváltással és gyors visszaállítással.

## Döntés

- **Egy Helm chart** (`deploy/helm/forms-app`), környezetenként egy rövid értékfájl (`deploy/environments/`).
- **Környezet = névtér** ugyanabban a klaszterben, saját adatbázissal, titkokkal és porttal. Demóadat csak a dev környezetbe kerül.
- **Ugyanaz az image** megy mindkét környezetbe; a verziót egyetlen `image.tag` érték jelöli.
- **Verzióváltás:** `RollingUpdate`, `maxUnavailable: 0`, readiness probe és rövid `preStop` várakozás.
- **Biztonság:** a névterek a `restricted` Pod Security szintet követelik meg; nem root felhasználók, csak olvasható gyökér fájlrendszer, eldobott képességek, token nélküli podok.
- **Adatbázis:** egypéldányos MongoDB StatefulSet PVC-vel, a hivatalos image-ből.
- **Elérés:** a frontend NodePort, a kind a `localhost`-ra vezeti ki.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Kustomize | A Helm sablonozása mellett kiadás-előzményt és `rollback` parancsot is ad. |
| MongoDB operátor vagy külső chart | Egy példányhoz aránytalan; a külső chartok ingyenes katalógusa beszűkült. |
| Ingress controller | A frontend nginx már reverse proxy; egy további komponens nem adna hozzá semmit helyben. |
| Külön klaszter környezetenként | Helyi gépen fölösleges erőforrás; a névtér elég elkülönítést ad a demonstrációhoz. |

## Következmények

- Az adatbázis egyetlen példány: a pod újraindulása alatt az alkalmazás nem elérhető, az adat a PVC-n megmarad. Éles környezetben replika halmaz vagy menedzselt szolgáltatás kell.
- A két környezet egy klaszteren osztozik, a klaszter hibája mindkettőt érinti.
- A `helm rollback` csak a telepítést állítja vissza, az adatbázis tartalmát nem.
