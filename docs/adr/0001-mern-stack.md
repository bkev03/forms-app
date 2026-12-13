# ADR-0001: MERN stack

**Állapot:** elfogadva (a DevOps-bővítés előtti döntés, utólag rögzítve)

## Kontextus

Kérdőív-szerkesztő és -kitöltő webalkalmazás készült, ahol a kérdőívek szerkezete kérdőívenként eltérő.

## Döntés

A projekt a MERN stackre épül: MongoDB, Express, React és Node.js. Ez a technológiai összeállítás több szempontból is megfelel egy ilyen jellegű alkalmazásnak:

- **MongoDB:** az alkalmazás dinamikusan változó adatokkal dolgozik (például a kérdőívek mezői), amelyeket a NoSQL adatbázis-kezelő jobban kiszolgál, mint egy szigorúbb, relációs adatbázis-kezelő.
- **Express:** egyszerűvé teszi a fejlesztést, a backend API-k kevés előzetes ismerettel is elkészíthetők.
- **React:** könnyen használható frontend-könyvtár.

## Megvizsgált alternatívák

| Lehetőség | Miért nem |
|---|---|
| Relációs adatbázis | A kérdőívek változó mezőihez szigorúbb sémát jelentene. |

## Következmények

- A backend, a worker és a frontend ugyanazt a nyelvet (JavaScript) használja.
- A kérdések a kérdőív dokumentumába ágyazhatók, egy kérdőív egy lekérdezéssel betölthető.
- Nincs idegen kulcs: a kapcsolódó rekordok törlését (kérdőív és válaszai) az alkalmazás kódja végzi.
