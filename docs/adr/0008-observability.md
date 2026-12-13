# ADR-0008: Megfigyelhetőség Prometheusszal és Grafanával

**Állapot:** elfogadva

## Kontextus

Látni kell, hogy a rendszer teljesíti-e a szolgáltatási céljait, és észre kell venni, ha nem. Az alkalmazás Prometheus-formátumú metrikákat és JSON naplót ad.

## Döntés

- **kube-prometheus-stack**, OpenTofuval telepítve: Prometheus operator, Prometheus, Alertmanager, Grafana, kube-state-metrics.
- A platform csak a gyűjtő komponenseket telepíti; a **ServiceMonitor, a riasztási szabályok és a dashboard az alkalmazás chartjában** vannak, így a kóddal együtt verziózódnak, és az Argo CD telepíti őket.
- A klaszter alapértelmezett szabályai és dashboardjai, valamint a node-exporter ki vannak kapcsolva: a kind-ben zajt adnának, és nem az alkalmazásról szólnak.
- Riasztás a célokból: többablakos burn-rate, kiegészítve a rendelkezésre álló replikákat figyelő szabályokkal.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Kézzel írt Prometheus és Grafana manifestek | Több karbantartandó konfiguráció, a ServiceMonitor kényelme nélkül. |
| OpenTelemetry collector és tracing | Egy API és egy worker mellett a metrika és a kérésazonosítós napló elég. |
| Loki központi naplógyűjtéshez | További erőforrás; a `kubectl logs` és a `jq` a helyi klaszteren elég. |
| Felhős megfigyelési szolgáltatás | A rendszer teljesen helyben, előfizetés nélkül reprodukálható. |

## Következmények

- A monitorozás a klaszter legnagyobb erőforrás-fogyasztója.
- Az adatok nem tartósak; éles környezetben perzisztens tárhely, hosszabb megőrzés és külső értesítési csatorna kell.
