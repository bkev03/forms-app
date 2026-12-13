# Megbízhatósági kísérletek

A kísérletek 2026-12-13-án futottak a helyi kind klaszteren. A `forms-prod` környezetben két backend és két frontend pod, valamint egypéldányos MongoDB fut.

## 1. Kiadás folyamatos forgalom mellett

- **Hipotézis:** a `RollingUpdate` (`maxUnavailable: 0`, readiness probe, `preStop`) miatt a verzióváltás nem okoz hibát.
- **Módszer:** a `v1.0.0` kiadás GitOps útján (PR a `main`-re, Argo CD), közben a `/`, `/api/version` és `/api/forms` folyamatos lekérdezése.
- **Eredmény:** **2307 kérés, 0 hibás.** A PR merge-től az első új verziójú válaszig 96 másodperc telt el, az összes pod cseréje további 9 másodperc.

## 2. Backend pod törlése terhelés alatt

- **Hipotézis:** két replikával egy pod elvesztése nem sérti az SLO-t.
- **Módszer:** `make load ENV=prod` (20 virtuális felhasználó), 40 másodperc után `kubectl delete pod` az egyik backend podra.
- **Eredmény:** **7551 kérés, 0 hibás**, p95 = 6,7 ms (küszöb: 300 ms), kb. 98 kérés/s. A Deployment új podot indított a törölt helyett.
- **Megjegyzés:** az első próbálkozás nem jutott el a terhelésig: közvetlenül a 4. kísérlet (a frontend podok cseréje) után az első regisztrációs kérés 60 másodperc után időtúllépett. Az okát nem derítettük ki; a megismételt futás hibátlan volt.

## 3. Adatbázis-kiesés

- **Hipotézis:** adatbázis nélkül a backend nem jelent készenlétet, riasztás tüzel, visszaállás után az adat megmarad és a rendszer magától helyreáll.
- **Módszer:** `kubectl scale statefulset mongodb --replicas=0`, majd a riasztás után vissza 1-re. Az Argo CD automatikus szinkronja a kísérlet idejére ki volt kapcsolva (különben azonnal visszaállította volna).
- **Eredmény:** a `BackendUnavailable` riasztás 87 másodperc múlva tüzelt; a kiesés kb. 100 másodperc volt; a visszaskálázás után 12 másodperccel már nem volt hibás kérés; a rekordok száma nem változott.
- **Részletek:** [postmortem](../postmortems/2026-12-13-database-outage.md).

## 4. Kézi módosítás (drift)

- **Hipotézis:** az Argo CD `selfHeal` visszaállítja a Gittől eltérő állapotot.
- **Módszer:** `kubectl scale deploy/frontend --replicas=0` a `forms-prod` névtérben.
- **Eredmény:** a kívánt replikaszám **kb. 1 másodperc** alatt visszaállt 2-re, a podok 5 másodperc után ismét készek voltak.

## 5. Mentés és visszaállítás

- **Módszer és eredmény:** lásd a [runbookot](../runbooks/backup-restore.md#kipróbált-gyakorlat).

## Nem vizsgált esetek

- Hibás konfigurációjú kiadás (CrashLoopBackOff) és visszaállítása `git revert`-tel.
- A worker leállása export feldolgozása közben (a job zárjának lejárata és újrafoglalása integrációs tesztben le van fedve, klaszterben nincs kipróbálva).
- Csomópont kiesése: a helyi klaszter egyetlen csomópontból áll.
