# ADR-0004: Artifactok és az ellátási lánc biztonsága

**Állapot:** elfogadva

## Kontextus

A telepítéshez verziózott, bárhonnan letölthető image-ek kellenek. A hibás vagy sebezhető változatnak még feltöltés előtt ki kell derülnie, és maga a build-folyamat sem lehet könnyen megfertőzhető.

## Döntés

- **GHCR** a tárhely; a feltöltés a CI saját `GITHUB_TOKEN`-jével történik, nincs külön titok. Az image-ek publikusak, `sha-<commit>` címkével.
- **A vizsgált image kerül fel:** a CI megépíti, átvizsgálja, majd újraépítés nélkül feltölti.
- **Trivy** végzi az image-ek és a repó vizsgálatát, valamint az SBOM készítését.
- **A Trivy digest-re rögzített konténerként fut**, nem harmadik féltől származó GitHub Actionként. Az image-et fájlként kapja meg, a Docker démonhoz nem fér hozzá.
- **A GitHub Actionök commit SHA-ra vannak rögzítve.** A Trivy 2026. márciusi ellátásilánc-incidense (GHSA-69fq-xp46-6x23) megmutatta, hogy a címkék átírhatók.
- **A kapu** minden titoknál, valamint javítható `HIGH`/`CRITICAL` sebezhetőségnél áll meg.
- **Az alapképek címkére vannak rögzítve**, a futtató réteg pedig építéskor telepíti a megjelent javításokat.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Docker Hub | Külön fiók-token kellene, és letöltési korlátai vannak. |
| Syft, Grype és gitleaks | Három eszköz ugyanarra, amit a Trivy egyben tud. |
| `aquasecurity/trivy-action` | Harmadik féltől származó kód a pipeline-ban; a konténeres futtatás helyben is ugyanúgy használható. |
| Digest-re rögzített alapképek | Reprodukálhatóbb, de a javítások csak kézi vagy automatizált frissítéssel érkeznének, ami nincs beállítva. |
| Megállás minden súlyossági szintnél | A nem javítható és alacsony kockázatú találatok folyamatosan blokkolnának. |

## Következmények

- Egy újonnan közzétett sebezhetőség kódváltozás nélkül is pirosra állíthatja a buildet.
- A build nem bitre reprodukálható: ugyanarra a commitra újrafuttatva a `sha-` címke új image-re mutathat.
- A vizsgálat az adatbázis letöltése miatt lassítja a folyamatot.
- Aláírás (cosign) és származási igazolás nincs; ez későbbi bővítés lehet.
