# Runbook: adatbázis mentése és visszaállítása

## Mikor

- kockázatos adatműveletek vagy adatmodell-változás előtt;
- ha adat törlődött vagy megsérült.

## Mentés

```bash
make backup ENV=prod        # backups/prod-<dátum>-<idő>.archive.gz
```

A fájl a klaszteren **kívülre** kerül, a `backups/` mappa nincs a Gitben, mert felhasználói adatot tartalmaz.

## Visszaállítás

```bash
make restore ENV=prod FILE=backups/<fájl>
```

**Figyelem:** a mentésben lévő kollekciókat lecseréli, a mentés óta keletkezett adat elvész. Visszaállítás előtt készíts mentést a jelenlegi állapotról is.

Ellenőrzés:

```bash
kubectl -n forms-prod exec mongodb-0 -- sh -c 'mongosh --quiet -u "$MONGO_APP_USERNAME" -p "$MONGO_APP_PASSWORD" --authenticationDatabase quickforms quickforms --eval "db.responses.countDocuments()"'
```

## Kipróbált gyakorlat

2026-12-13, `forms-dev` a demóadatokkal:

| Lépés | Felhasználók | Kérdőívek | Válaszok | Idő |
|---|---|---|---|---|
| kiinduló állapot | 12 | 6 | 6 | |
| mentés (4 KB) | | | | 0,3 s |
| a `responses` kollekció eldobása | 12 | 6 | **0** | |
| visszaállítás | 12 | 6 | **6** | 0,8 s |

- **RTO** (visszaállítás ideje ennél az adatmennyiségnél): a parancs 1 másodpercen belül lefutott. Nagyobb adatbázisnál ez az adatmennyiséggel nő.
- **RPO** (elveszíthető adat): a legutóbbi mentés óta keletkezett minden. Ütemezett mentés nincs, ez a jelenlegi megoldás korlátja; éles környezetben CronJob vagy menedzselt adatbázis pillanatképei kellenek, külső tárhelyre.

Az adatbázis a podok újraindulását és a StatefulSet leskálázását a PVC-n túléli. A klaszter törlése (`make cluster-down`) a PVC-t is törli, ilyenkor csak a mentés segít.
