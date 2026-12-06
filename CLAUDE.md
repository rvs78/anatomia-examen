# CLAUDE.md — Prova en línia El sistema limfàtic (MO1 · AP-3L)

1. La clau de respostes, els sinònims, les rúbriques i la llista d’alumnes NO van mai al repositori: són a `apps-script/Clau.gs` (al `.gitignore`) i a la pestanya «Clau» de la Full. Les proves amb respostes també estan excloses.
2. Tot text visible existeix en català i en castellà (`L('català', 'castellano')`, `{ ca, es }` a `js/content.js`).
3. Contingut: només el de la presentació «El sistema limfàtic – v3 (MO1 · AP-3L)», sense el Bloc 3 ni l’annex; del Bloc 4, només la metàstasi.
4. Sense nota a la pantalla de l’alumne.
5. Després de canviar `js/content.js`: `node tests/build-texts.mjs` (actualitza `apps-script/Textos.gs`). Després de qualsevol canvi: `sh tests/run.sh`.
6. Si canvia `Code.gs`, el professor ha de publicar una versió nova de la implementació (l’URL no canvia).
