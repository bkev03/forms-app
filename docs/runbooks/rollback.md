# Runbook: visszaállás egy korábbi verzióra

A klaszter állapotát a Git írja le, ezért a visszaállás is a Gitben történik. Bekapcsolt automatikus szinkron mellett a `kubectl rollout undo` és az Argo CD rollback gombja hatástalan vagy nem használható.

## Éles környezet (`main`)

1. Keresd meg a kiadás promóciós commitját: `git log --oneline -- deploy/environments/prod/values.yaml`.
2. A `develop` ágon: `git revert <commit>`, majd push.
3. PR `develop → main`, zöld ellenőrzések után merge.
4. Ellenőrzés: `kubectl -n argocd get application forms-prod` (`Synced`, `Healthy`), és a `/api/version` a korábbi verziót adja.

Az image-ek a GHCR-ben maradnak, nem kell újraépíteni semmit. A visszaállás ugyanolyan fokozatos csere, mint a kiadás.

## Fejlesztői környezet (`develop`)

```bash
bash scripts/set-image-tag.sh dev sha-<korábbi>
git commit -am "revert(deploy): dev back to sha-<korábbi>" && git push
```

A következő sikeres CI-futás ismét a legújabb buildet írja be.

## Sürgős eset, ha a Git-út nem elérhető

Az automatikus szinkront előbb a gyökér-, majd a környezet-alkalmazáson kell kikapcsolni, különben az Argo CD visszaírja a módosítást:

```bash
kubectl -n argocd patch application root --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
kubectl -n argocd patch application forms-prod --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
kubectl -n forms-prod rollout undo deploy/backend deploy/frontend deploy/worker
```

Utána a Gitet ugyanarra az állapotra kell hozni, és a szinkront visszakapcsolni (`{"automated":{"prune":true,"selfHeal":true}}`, előbb a `forms-prod`, majd a `root`).

## Amit a visszaállás nem old meg

Az adatbázis tartalma nem áll vissza. Ha a hibás verzió adatot rontott el, lásd: [mentés és visszaállítás](backup-restore.md).

## Argo CD nélkül (tartalék)

`helm upgrade --install` után `helm rollback quickforms <revízió> -n forms-prod`. Ezt a GitOps bevezetése előtt próbáltuk ki: verzióváltás és visszaállítás közben 104-104 kérésből egy sem volt hibás.
