# ADR-0003: Konténerizáció és helyi környezet

**Állapot:** elfogadva

## Kontextus

Az alkalmazásnak tiszta gépen, kevés lépéssel és ugyanúgy kell elindulnia, ahogy később a klaszterben fut. A három folyamat (API, worker, webszerver) és az adatbázis kézi indítása ezt nem biztosítja.

## Döntés

- **Egy backend-image**, amelyből az API, a worker és a seed eltérő paranccsal indul.
- **A frontend saját image-e** nem root nginx: kiszolgálja a lefordított fájlokat, és az `/api` kéréseket továbbítja. Az `API_UPSTREAM` indításkor kerül a konfigurációba, ezért ugyanaz az image minden környezetben használható.
- **Egyetlen belépési pont:** csak a frontend portja van publikálva; az adatbázis belső hálózaton fut.
- **Legkisebb jogosultság:** nem root felhasználók, csak olvasható gyökér fájlrendszer, eldobott Linux-képességek, és az alkalmazás saját, csak a saját adatbázisát elérő adatbázis-felhasználóval csatlakozik.
- **Titkok** csak a helyben generált `.env` fájlban vannak.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Az Express szolgálja ki a frontendet | Egy image lenne, de a statikus kiszolgálás és az API nem skálázható és nem frissíthető külön. |
| Külön worker-image | Azonos kód két build- és sérülékenység-ellenőrzési folyamattal. |
| `node:24-slim` alap az `alpine` helyett | Nagyobb image; a `bcrypt` előre fordított binárisa `alpine` alatt is működik. |

## Következmények

- A csomagkezelők nincsenek benne a futó image-ben, ezért konténerben nem lehet `npm` parancsot futtatni.
- A seed `NODE_ENV=production` mellett nem fut; a Compose seed szolgáltatása fejlesztői módban indítja.
- A Compose egyetlen gépre szól; a skálázás és az önjavítás a Kubernetes-telepítés feladata.
