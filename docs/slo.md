# Szolgáltatási célok (SLI, SLO) és megfigyelhetőség

## Mit mérünk

| Forrás | Tartalom |
|---|---|
| Backend `/metrics` | HTTP-kérések száma és ideje útvonalanként; beküldött és elutasított válaszok, bejelentkezések, statisztika-számítás ideje |
| Worker `/metrics` | export jobok száma és ideje, várakozó jobok, a legrégebbi várakozó job kora |
| Kubernetes (kubelet, kube-state-metrics) | pod CPU és memória, újraindulások, elérhető replikák |
| Naplók | JSON sorok, kérésenként egy, kérésazonosítóval |

A Prometheus 15 másodpercenként gyűjt. A dashboard: Grafana → **QuickForms** (`http://localhost:8030`, felhasználó: `admin`, jelszó: `make grafana-password`), a környezet a lap tetején választható.

## SLI-k és célok

| # | Szolgáltatási szint | SLI (jó események aránya) | Cél (28 napos ablak) |
|---|---|---|---|
| 1 | Rendelkezésre állás | `/api/*` kérések, amelyekre nem 5xx a válasz | ≥ 99,5% |
| 2 | Késleltetés | `/api/*` kérések, amelyek 300 ms-on belül kiszolgálásra kerülnek | ≥ 95% |
| 3 | Kritikus folyamat: válasz beküldése | `POST /api/responses`, amelyre nem 5xx a válasz | ≥ 99,5% |
| 4 | Háttérfeldolgozás: export | az idő azon része, amikor a legrégebbi várakozó job 2 percnél fiatalabb | ≥ 95% |

A 4xx válaszok (hibás jelszó, kétszer beküldött válasz) a felhasználó hibái, nem rontják a rendelkezésre állást. Az állapot- és metrikavégpontok nem számítanak bele.

### PromQL

A backend a `route` címkében az útvonal mintáját adja (`/api/forms/:id`), a Prometheus pedig a `namespace` címkét teszi hozzá.

```promql
# 1. rendelkezésre állás
1 - (sum(rate(http_requests_total{namespace="forms-prod",route=~"/api/.*",status_code=~"5.."}[28d])) or vector(0))
  / sum(rate(http_requests_total{namespace="forms-prod",route=~"/api/.*"}[28d]))

# 2. késleltetés
sum(rate(http_request_duration_seconds_bucket{namespace="forms-prod",route=~"/api/.*",le="0.3"}[28d]))
  / sum(rate(http_request_duration_seconds_count{namespace="forms-prod",route=~"/api/.*"}[28d]))

# 3. válasz beküldése
1 - (sum(rate(http_requests_total{namespace="forms-prod",method="POST",route="/api/responses",status_code=~"5.."}[28d])) or vector(0))
  / sum(rate(http_requests_total{namespace="forms-prod",method="POST",route="/api/responses"}[28d]))

# 4. export sor
avg_over_time((max(job_oldest_pending_age_seconds{namespace="forms-prod"}) < bool 120)[28d:1m])
```

A helyi klaszter nem fut 28 napig (a Prometheus 3 napot őriz meg), ezért a dashboard a kiválasztott időtartományra számol. A képletek ugyanazok, csak az ablak rövidebb.

## Error budget

99,5%-os célnál a kérések 0,5%-a lehet hibás. Teljes leállásra vetítve ez 28 napból kb. **3 óra 22 perc**.

**Error budget policy:**

| Maradék keret | Teendő |
|---|---|
| > 50% | normál fejlesztés és kiadás |
| 0–50% | a kockázatos változtatások előtt megbízhatósági javítás |
| elfogyott | csak hibajavítás és megbízhatósági munka kerül a `main`-re, amíg a keret vissza nem áll |

## Riasztások

A szabályok a chartban vannak ([monitoring.yaml](../deploy/helm/forms-app/templates/monitoring.yaml)), környezetenként külön.

| Riasztás | Feltétel | Súlyosság |
|---|---|---|
| `ApiErrorBudgetFastBurn` | a hibaarány a keret 14,4-szeresét égeti (5 perc **és** 1 óra) | critical |
| `ApiErrorBudgetSlowBurn` | 6-szoros égés (30 perc **és** 6 óra) | warning |
| `ApiLatencyBudgetFastBurn` | a lassú kérések aránya a keret 14,4-szerese (5 perc és 1 óra) | warning |
| `BackendUnavailable` | 1 percig egyetlen backend pod sem kész | critical |
| `MongoDBUnavailable` | az adatbázis 30 másodpercig nem kész | critical |
| `WorkerUnavailable` | 2 percig egyetlen worker sem kész | warning |
| `ExportQueueStuck` | egy job 5 percnél régebben várakozik | warning |

A többablakos szabály miatt egy rövid tüske nem riaszt, a tartós hiba viszont gyorsan. Az Alertmanagerhez nincs külső értesítési csatorna kötve; a riasztások a Prometheusban, a dashboardon (**Firing alerts**) és az Alertmanagerben látszanak.

## Naplók keresése

Minden válasz `X-Request-Id` fejlécet kap (a hívó is megadhatja), a naplósor ezt tartalmazza. Fejléceket, törzset és kliens-címet nem naplózunk.

```bash
# egy kérés megkeresése az összes backend podban
kubectl -n forms-prod logs -l app.kubernetes.io/name=backend --tail=-1 \
  | jq -cR 'fromjson? | select(.req.id == "<request-id>")'

# az 5xx válaszok
kubectl -n forms-prod logs -l app.kubernetes.io/name=backend --tail=-1 \
  | jq -cR 'fromjson? | select(.res.statusCode >= 500)'
```

Központi naplógyűjtés (például Loki) nincs: a pod törlésével a naplója elveszik.

## Ismert korlátok

- Az SLI-t a **backend** méri. Ha egyetlen pod sem kész, a kérések az nginx-nél 502-t kapnak, és a hibaarányban nem jelennek meg; erre a `BackendUnavailable` riasztás szolgál. Éles rendszerben a belépési ponton (ingress, load balancer) is mérni kell.
- Forgalom nélkül az arányoknak nincs értéke, ilyenkor a panel üres.
- A Prometheus adatai nincsenek tartós tárhelyen, a pod újraindulásával elvesznek.
