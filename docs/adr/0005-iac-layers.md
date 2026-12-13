# ADR-0005: Az infrastruktúra rétegei

**Állapot:** elfogadva

## Kontextus

A fejlesztői gépet, a Kubernetes-klasztert és a benne futó környezeteket kézi lépések nélkül, ismételhetően kell tudni előállítani. Ezek eltérő ritkán változnak, és eltérő eszköz illik hozzájuk.

## Döntés

| Réteg | Eszköz | Tartalom |
|---|---|---|
| Fejlesztői gép | Ansible (`infra/ansible`) | Docker és a parancssori eszközök rögzített verzióban |
| Klaszter | OpenTofu (`infra/tofu/cluster`) | egy csomópontos kind-klaszter, a `localhost`-ra kivezetett portok |
| Platform | OpenTofu (`infra/tofu/platform`) | `forms-dev` és `forms-prod` névtér, környezetenként generált titkok |
| Alkalmazás | Helm chart | a szolgáltatások telepítése környezetenkénti beállításokkal |

- A klaszter és a platform **külön modul**, mert a Kubernetes-providernek már a tervezéskor futó klaszter kell.
- A titkokat az OpenTofu generálja; a repóban nincsenek, és az alkalmazás titkai között nincs adatbázis-adminisztrátori jelszó.
- A névterek a `restricted` Pod Security szintet kényszerítik ki.
- A provider-verziók és ellenőrzőösszegeik a `.terraform.lock.hcl` fájlokban vannak rögzítve.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| `kind create cluster` és `kubectl` parancsok scriptben | Nincs terv (plan), nem látszik az eltérés, és a titkok kezelése kézi. |
| Egyetlen OpenTofu-modul | A klaszter létrehozása előtt a tervezés hibára futna. |
| Terraform | Nem nyílt (BSL) licenc. |

## Következmények

- A generált titkok a helyi state fájlban **olvashatóan** tárolódnak; a fájl a gitből ki van zárva. Éles környezetben távoli, titkosított, zárolható state kell.
- A `tehcyx/kind` provider nem aláírt, ezért csak a zárolófájlban rögzített ellenőrzőösszeg védi.
- Felhőben a klaszter modult kell lecserélni; a platform modul a kubeconfig megadásával változatlanul használható.
