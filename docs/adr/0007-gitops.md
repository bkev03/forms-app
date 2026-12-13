# ADR-0007: GitOps Argo CD-vel és tag-alapú kiadás

**Állapot:** elfogadva

## Kontextus

A telepítés eddig kézi `helm upgrade` volt. Cél: a futó állapotot a Git írja le, a fejlesztői környezet magától frissüljön, az éles környezet csak jóváhagyás után, a visszaállítás pedig követhető legyen. A klaszter helyi, a GitHub nem éri el.

## Döntés

- **Argo CD**, OpenTofuval telepítve (`infra/tofu/platform/argocd.tf`). Egy gyökéralkalmazás a `main` ág `deploy/argocd/apps` mappáját követi („app of apps”).
- **Pull modell:** a klaszter húzza a változást, ezért a CI-nek nincs klaszter-hozzáférése és kubeconfigja.
- **Ág = környezet:** a `forms-dev` a `develop`, a `forms-prod` a `main` ágat követi.
- **Dev:** a CI a sikeresen vizsgált és publikált image tagjét beírja a `deploy/environments/dev/values.yaml` fájlba, és a `develop`-ra commitolja.
- **Kiadás:** egy `vX.Y.Z` tag futtatja a `release` workflow-t: verziózott image-ek ugyanazzal a biztonsági kapuval, GitHub Release generált jegyzettel és SBOM-mal, végül promóciós pull request a prod értékfájlra.
- **Jóváhagyás:** a promóciós PR a `develop`-ra, majd a `develop → main` PR a kötelező ellenőrzésekkel.
- **Visszaállítás:** a promóciós commit `git revert`-je ugyanezen az úton. Bekapcsolt automatikus szinkron mellett az Argo CD felületének rollback gombja nem használható, a Git az egyetlen forrás.
- **Eltérés (drift):** `selfHeal` és `prune` – a kézi módosítást az Argo CD visszaállítja.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Flux | Hasonló tudás; az Argo CD felülete jobban bemutatja a szinkron állapotát és az előzményeket. |
| Push alapú telepítés a CI-ből | A GitHub nem éri el a helyi klasztert, és a CI-nek klaszter-jogosultság kellene. |
| Argo CD Image Updater | Még egy komponens és registry-figyelés; a CI commitja egyszerűbb és a Git-előzményben látszik. |
| release-please | A commitokból verziót számol és changelogot ír; itt a kézzel kiadott tag és a GitHub generált jegyzete elég. |
| Közvetlen commit a prod értékekre | Elveszne a kiadásonkénti, átnézhető promóciós lépés. |

## Következmények

- A GitHubot nem érő webhook helyett az Argo CD kb. percenként kérdezi le a repót.
- A CI commitol a `develop`-ra, ezért a következő saját push előtt `git pull --rebase` kell.
- A workflow tokennel készült commit és pull request nem indít új futást: a `develop → main` PR-t a bot commitja után érdemes megnyitni.
- A kiadás a tagelt commit korábbi CI-futására támaszkodik; a teszteket nem futtatja újra.
- Az Argo CD HTTP-n, csak a `localhost`-on érhető el; éles környezetben TLS és egyszeri bejelentkezés kellene.
