# Titokkezelés és biztonsági vizsgálatok

## Titkok

| Titok | Mire való | Helyi környezet (Compose) | CI |
|---|---|---|---|
| `JWT_SECRET` | bejelentkezési tokenek aláírása | `.env` | futásonként generált, a géppel együtt elvész |
| `MONGO_ROOT_PASSWORD` | adatbázis-adminisztrátor | `.env` | ugyanígy |
| `MONGO_APP_PASSWORD` | az alkalmazás adatbázis-felhasználója (csak `readWrite` a saját adatbázisán) | `.env` | ugyanígy |
| `SEED_PASSWORD` | a demófiókok közös jelszava | `.env` | ugyanígy |
| `GITHUB_TOKEN` | image-ek feltöltése a GHCR-be | nincs | a GitHub adja, a job idejére érvényes |

- A repóban nincs titok: a `.env` fájlokat a git figyelmen kívül hagyja, az `.env.example` értékei üresek.
- Az image-ekben nincs titok: a `.env` fájlokat a `.dockerignore` kizárja, az értékeket a konténer indításkor kapja meg. Feltöltés előtt a Trivy ezt ellenőrzi.
- A helyi titkokat a `make env` (`scripts/gen-env.sh`) generálja véletlenszerűen, meglévő `.env` fájlt nem ír felül.
- Az alkalmazás nem indul el hiányzó vagy 32 karakternél rövidebb `JWT_SECRET` értékkel.
- A CI alapértelmezett jogosultsága `contents: read`; `packages: write` jogot csak az image-eket feltöltő job kap.
- A konténerek nélküli fejlesztés (`npm run dev`) a `backend/.env` fájlt használja, ez sem kerül a repóba.

## Titkok cseréje (helyi környezet)

A parancsok a repó gyökeréből, futó stack mellett adhatók ki.

**JWT-kulcs.** A csere után minden korábbi token érvénytelen, a felhasználóknak újra be kell jelentkezniük.

```bash
sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
make up
```

**Az alkalmazás adatbázis-jelszava.** Az `.env` átírása önmagában nem elég, mert az adatbázis-felhasználó csak az üres adatbázis első indításakor jön létre.

```bash
new="$(openssl rand -hex 24)"
docker compose exec -T -e NEW="$new" mongo sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin quickforms --eval "db.changeUserPassword(process.env.MONGO_APP_USERNAME, process.env.NEW)"'
sed -i "s/^MONGO_APP_PASSWORD=.*/MONGO_APP_PASSWORD=$new/" .env
make up
```

**Az adatbázis-adminisztrátor jelszava.**

```bash
new="$(openssl rand -hex 24)"
docker compose exec -T -e NEW="$new" mongo sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin admin --eval "db.changeUserPassword(process.env.MONGO_INITDB_ROOT_USERNAME, process.env.NEW)"'
sed -i "s/^MONGO_ROOT_PASSWORD=.*/MONGO_ROOT_PASSWORD=$new/" .env
make up
```

**Demófiókok jelszava.** Az új `SEED_PASSWORD` csak az újonnan létrehozott fiókokra hat: `make clean`, majd `make up seed` (ez törli az adatbázist).

## Vizsgálatok

| Hol | Mit vizsgál | Mikor állítja meg a folyamatot |
|---|---|---|
| `security` job | futó függőségek (`npm audit`, Trivy), titkok a repóban, Dockerfile- és Helm-beállítások | bármilyen titok; `HIGH`/`CRITICAL` függőséghiba vagy hibás beállítás |
| `security` job | fejlesztői függőségek | nem állítja meg, csak jelentés készül |
| `images` job | a kész image-ek csomagjai, fájljai és beállításai | bármilyen titok; javítható `HIGH`/`CRITICAL` sebezhetőség |

- Az image-ek csak a tesztek, a füstteszt és a repó vizsgálata után épülnek meg, és csak sikeres vizsgálat után kerülnek a GHCR-be.
- Minden image-hez CycloneDX formátumú SBOM készül; a jelentésekkel együtt a CI-futás artifactjai között tölthető le.
- Helyben ugyanez: `make scan` (a jelentések a `reports/` mappába kerülnek).

## Döntések naplója

| Dátum | Találat | Döntés |
|---|---|---|
| 2026-12-12 | A függőségekben több, köztük kritikus sebezhetőség (`npm audit`) | `npm audit fix` és `react-router` 7 |
| 2026-12-13 | A frontend alapképében (nginx 1.29) 71 javítható `HIGH`/`CRITICAL` sebezhetőség | nginx 1.31 `alpine-slim` és `apk upgrade`; a stabil 1.30-as image-ben az nginx javítása még nem volt elérhető |
| 2026-12-13 | A Vite 5.4 fejlesztői szerverében `HIGH` sebezhetőség (CVE-2026-112942) | frissítés Vite 6.4-re |
| 2026-12-13 | `nodemon` → `minimatch`: két `moderate` hiba | elfogadva: csak fejlesztői eszköz, nincs benne az image-ben, és a javasolt javítás visszalépés egy régebbi verzióra |

A kivételek a `.trivyignore.yaml` fájlban vannak, mindegyik indoklással és lejárati dátummal. Jelenleg egy van:

| Azonosító | Hol | Indoklás |
|---|---|---|
| `KSV-0109` | a chart MongoDB init ConfigMap-je | téves riasztás: a script a jelszót környezeti változóból olvassa, a ConfigMap nem tartalmaz titkot |

## Ismert korlátok

- A titkok környezeti változóként jutnak a konténerekbe; aki a Docker démonhoz hozzáfér, ki tudja olvasni őket.
- Nincs titoktár és automatikus csere. Éles környezetben erre például az External Secrets Operator és a Vault, vagy a SOPS való.
- Az image-ek nincsenek aláírva.
- A vizsgálat építéskor fut; a már feltöltött image-eket nem vizsgálja újra ütemezetten.
