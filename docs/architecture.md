# Architektúra

A QuickForms kérdőív-szerkesztő és -kitöltő webalkalmazás. Ez a dokumentum a felépítését, a telepítését, a kiadás útját és a fő döntéseket írja le. A felhasználói oldal: [felhasználói folyamatok](user-flows.md).

## Rendszerkörnyezet

```text
  Szerkesztő        Kitöltő        Fejlesztő, üzemeltető
      |                |               |             |
      | kérdőív,       | kitöltés      | Argo CD,    | commit, PR, tag
      | statisztika,   |               | Grafana     |
      | export         |               |             |
      v                v               v             v
+----------------------------------------------+   +------------------+
| QuickForms (helyi Kubernetes-klaszter)       |   | GitHub:          |
| Argo CD lekérdezi a repót                    |-->| repó és Actions  |
+----------------------------------------------+   +------------------+
          |                                                 |
          | image letöltése                                 | image feltöltése
          |              +------------------+               |
          +------------->| GHCR: image-ek   |<--------------+
                         +------------------+
```

A klaszter kifelé csak kezdeményez (repó és image-ek letöltése); a GitHub nem éri el a gépet.

## Komponensek

```text
Böngésző (React egyoldalas alkalmazás)
    |
    | HTTP
    v
+------------------------------+
| frontend (nginx)             |   statikus fájlok, /api proxy
+------------------------------+
    |
    | /api
    v
+------------------------------+          +------------------------------+
| backend (Express REST API)   |          | worker (CSV-export)          |
+------------------------------+          +------------------------------+
    |                                                  |
    |                            feladat lefoglalása,  |
    v                            eredmény              v
+------------------------------------------------------------------------+
| MongoDB: adatok és job-sor                                             |
+------------------------------------------------------------------------+
```

| Komponens | Feladat | Megjegyzés |
|---|---|---|
| frontend | a felület kiszolgálása, `/api` továbbítása | az egyetlen kívülről elérhető szolgáltatás; `/metrics` és a próbák nem jutnak ki |
| backend | hitelesítés, jogosultság, validáció, statisztika, export kérése | állapotmentes, több példányban futhat |
| worker | exportfeladatok feldolgozása | ugyanaz a kódbázis és image, más indítási paranccsal |
| MongoDB | `users`, `forms`, `responses`, `jobs` kollekciók | az alkalmazás saját, korlátozott felhasználóval kapcsolódik |

**Adatmodell.** A kérdések a kérdőívbe, a válaszok mezői a beküldésbe vannak ágyazva. A `responses` egyedi indexe (`formId`, `userId`) adatbázisszinten zárja ki a kétszeres kitöltést. A `jobs` dokumentumok 7 nap után törlődnek.

## Telepítési topológia

```text
böngésző (localhost, a lenti portok)
    |
    v
+-- WSL2 Ubuntu, Docker Engine ----------------------------------------+
| +-- kind csomópont, Kubernetes 1.37 -------------------------------+ |
| | port   névtér       tartalom                                     | |
| | 8081   forms-dev    frontend, backend, worker, MongoDB (demó)    | |
| | 8082   forms-prod   frontend x2, backend x2, worker, MongoDB     | |
| | 8090   argocd       Argo CD                                      | |
| | 8030   monitoring   Prometheus, Alertmanager, Grafana            | |
| +------------------------------------------------------------------+ |
+----------------------------------------------------------------------+
```

Az infrastruktúra rétegei ([ADR-0005](adr/0005-iac-layers.md), [ADR-0006](adr/0006-helm-and-environments.md)):

| Réteg | Eszköz | Hol |
|---|---|---|
| fejlesztői gép eszközei | Ansible | [infra/ansible](../infra/ansible) |
| Kubernetes-klaszter | OpenTofu | [infra/tofu/cluster](../infra/tofu/cluster) |
| névterek, titkok, monitoring, Argo CD | OpenTofu | [infra/tofu/platform](../infra/tofu/platform) |
| alkalmazás | Helm chart, Argo CD telepíti | [deploy/](../deploy) |

A teljes klaszter (két környezet, Argo CD, monitoring) nyugalmi állapotban mérve kb. 3,7 GiB memóriát használt.

A környezet meglévő klaszter és OpenTofu state nélkül, kézi beavatkozás nélkül felépült: a `make cluster` 5 és fél percig tartott, és az indításától számított kb. 8 percen belül mindhárom Argo CD alkalmazás `Synced`/`Healthy` volt.

Kubernetes nélkül ugyanez a négy szolgáltatás Docker Compose-zal is elindítható ([ADR-0003](adr/0003-containerization.md)).

## Kiadás útja

```text
Fejlesztői környezet (develop ág)

  push a develop ágra
    -> CI: backend, frontend, smoke, security, chart
    -> images: build, Trivy, SBOM, feltöltés sha-XXXXXXX taggel
    -> deploy-dev: a bot beírja a taget a dev értékfájlba
    -> Argo CD frissíti a forms-dev környezetet

Éles környezet (main ág)

  vX.Y.Z git tag
    -> release: verziózott image-ek, GitHub Release SBOM-mal
    -> promóciós PR a develop ágra (prod image tag)
    -> PR: develop -> main, kötelező ellenőrzésekkel
    -> Argo CD frissíti a forms-prod környezetet
```

- A dev környezet a `develop`, az éles a `main` ágat követi ([ADR-0007](adr/0007-gitops.md)).
- Az éles környezet csak emberi jóváhagyással (merge) változik.
- Visszaállás: `git revert` ([runbook](runbooks/rollback.md)).
- Az ellátási lánc biztonsága: [ADR-0004](adr/0004-supply-chain-security.md), [security.md](security.md).

## Megfigyelhetőség

```text
backend /metrics --+
                   +--> Prometheus --+--> SLI-k, riasztások --> Alertmanager
worker  /metrics --+                 |
                                     +--> Grafana dashboard

JSON-napló request-ID-val --> kubectl logs és jq
```

Célértékek, error budget és riasztások: [slo.md](slo.md). Döntés: [ADR-0008](adr/0008-observability.md).

## Fő tervezési döntések

**Moduláris monolit, két folyamatban.** Egy kis, egyetlen ember által fejlesztett alkalmazásnál a mikroszolgáltatások csak hálózati hívásokat, külön telepítéseket és elosztott hibákat hoznának. A kód rétegezett (route, controller, service, model). Egyetlen rész fut külön folyamatban, mert más a terhelése: a worker.

**Szinkron statisztika, aszinkron export.** A statisztika indexelt aggregáció, a kérés idején lefut. Az export az összes választ végigolvassa és fájlt állít elő, ezért háttérfeladat: a kérés azonnal visszatér, a munka túléli az újraindítást, és nem terheli az API-t ([ADR-0002](adr/0002-background-worker.md)).

**A Kubernetes ennél a méretnél több a szükségesnél.** Egyetlen gépen, Docker Compose-zal is kiszolgálható lenne. A klaszter a projekt DevOps-céljai miatt van: deklaratív telepítés, GitOps, fokozatos verziócsere, önjavítás, megfigyelhetőség. Valós üzemben ez a méret egy egyszerűbb, menedzselt szolgáltatást indokolna.

**Környezet = névtér.** Két környezet egy klaszteren, külön adatbázissal és titkokkal. Helyi gépen elég, éles rendszerben külön klaszter vagy fiók járna.

## Technológiai választások

| Terület | Választás | Indoklás | Elvetett alternatíva |
|---|---|---|---|
| alkalmazás | MongoDB, Express, React, Node.js | a meglévő alkalmazás alapja ([ADR-0001](adr/0001-mern-stack.md)) | relációs adatbázis |
| munkakörnyezet | WSL2 + Ubuntu | Linux-natív eszközök, közel áll a CI futtatójához | natív Windows (az Ansible nem fut rajta vezérlőként) |
| konténerek | Docker + Compose | gyors helyi indítás, ugyanez a CI füstteszt környezete | Podman |
| tesztelés | `node:test` + supertest, valódi MongoDB | nincs külön futtató, ESM-barát; a valódi adatbázis az indexeket is teszteli | Jest, Vitest, memóriabeli MongoDB |
| CI | GitHub Actions | a repó a GitHubon van | GitLab CI |
| registry | GHCR | a feltöltéshez elég a beépített `GITHUB_TOKEN` | Docker Hub (külön token, letöltési korlát) |
| biztonsági vizsgálat, SBOM | Trivy + `npm audit` | egy eszköz fedi a sebezhetőségeket, titkokat, beállítási hibákat és az SBOM-ot | Syft + Grype + gitleaks |
| helyi klaszter | kind | könnyű, van OpenTofu providere | minikube, k3d |
| elérés | NodePort, `localhost`-ra kivezetve | a frontend nginx már reverse proxy | Ingress controller |
| csomagolás | Helm | környezetenkénti értékek, natív Argo CD-támogatás | Kustomize |
| GitOps | Argo CD | felület, szinkron-előzmény, önjavítás | Flux |
| kiadás | git tag + GitHub Actions | átlátható, nem kell külön konfiguráció | release-please, semantic-release |
| infrastruktúra | OpenTofu | nyílt licenc | Terraform (BSL) |
| gép beállítása | Ansible | idempotens | shell script |
| adatbázis a klaszterben | hivatalos `mongo` image, saját StatefulSet | egy példányhoz elég, átlátható | külső chart, operátor |
| metrikák | prom-client + kube-prometheus-stack | egy kiadás hozza a szabály- és dashboard-kezelést | külön Prometheus és Grafana telepítés |
| naplózás | pino (JSON) | gyors, strukturált | winston, Loki |
| terheléses teszt | k6 | JavaScript forgatókönyv, küszöbértékek az SLO-k szerint | autocannon, JMeter |
| háttérsor | MongoDB kollekció | nincs új komponens | Redis + BullMQ |

## Kihagyott vagy kiváltott elemek

| Elem | Hogyan teljesül a képesség |
|---|---|
| Ingress controller, TLS | NodePort és port-kivezetés; helyben nincs TLS. Éles környezetben Ingress és cert-manager kellene. |
| Dependabot | `npm audit` és Trivy minden CI-futásban; a függőségek frissítése kézi. |
| image-aláírás (cosign) | nincs; ismert korlát ([security.md](security.md)). |
| böngészős E2E teszt (Playwright) | API-szintű folyamatteszt és füstteszt a futó konténereken. |
| frontend egységtesztek | lint, build és a füstteszt. |
| kubeconform | `helm lint --strict`, `helm template` és Trivy konfiguráció-vizsgálat. |
| központi naplógyűjtés | strukturált napló, `kubectl logs` és `jq`, request-ID. |
| NetworkPolicy, HPA, PodDisruptionBudget | nincs; erőforrás-korlátok és az éles környezetben két példány. |
| hibainjektáló eszköz | kísérletek a klaszteren: adatbázis leállítása, pod törlése, kézi módosítás ([leírás](reliability/experiments.md)). |

## Ismert korlátok

- A MongoDB egyetlen példány: a kiesése a teljes API kiesése.
- Egy csomópontos klaszter, mindkét környezet ugyanazon.
- Nincs TLS és külső riasztási csatorna.
- A generált titkok a helyi OpenTofu state fájlban olvashatóak.
- A Prometheus adatai és a naplók nem tartósak.

## Döntési jegyzőkönyvek (ADR)

| ADR | Tárgy |
|---|---|
| [0001](adr/0001-mern-stack.md) | MERN stack |
| [0002](adr/0002-background-worker.md) | háttérfeldolgozás MongoDB-alapú job-sorral |
| [0003](adr/0003-containerization.md) | konténerizáció és helyi környezet |
| [0004](adr/0004-supply-chain-security.md) | artifactok és az ellátási lánc biztonsága |
| [0005](adr/0005-iac-layers.md) | az infrastruktúra rétegei |
| [0006](adr/0006-helm-and-environments.md) | Helm chart, két környezet |
| [0007](adr/0007-gitops.md) | GitOps és tag-alapú kiadás |
| [0008](adr/0008-observability.md) | megfigyelhetőség |
