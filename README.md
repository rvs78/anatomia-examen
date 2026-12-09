# anatomia-examen

Aplicaciones interactivas y simuladores para la asignatura de ciclos de formación de grado de medio de Farmacia, especialmente Anatomofisiologia y Patología.

## Prova en línia · El sistema limfàtic · MO1 Anatomia humana · AP-3L

Prova de 8 exercicis, 50 minuts i 10 punts: test, vertader o fals, relacionar, tres exercicis d’etiquetes (troncs, gangli limfàtic i ganglis de cap i coll), dues preguntes obertes i un cas pràctic. Data: 09/12/2026.

**Autor:** Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat

### Com funciona

- **Pàgina** (GitHub Pages, aquesta carpeta): identificació (nom, cognoms, correu del centre i codi del dia) → instruccions → exercicis → repàs → enviat. Català o castellà (botó ES/CA), opcions NESE (lletra, contrast, espai, regle de lectura, lectura en veu alta), cronòmetre 00:00 → 50:00 amb avís 5 minuts abans i barra que s’amaga en baixar. **No conté cap resposta** i l’alumne no veu la nota.
- **Servidor** (`apps-script/`, en un Apps Script lligat a una Full de Google): dona l’hora d’inici i de final, desa les respostes cada pocs segons, corregeix en rebre l’examen i escriu la nota a la pestanya **Notes**.
- **Clau privada:** `apps-script/Clau.gs` (respostes, sinònims acceptats, rúbriques i llista d’alumnes) **no és al repositori**; el professor el té al seu Drive.
- **Mode examen:** pantalla completa; a la 2a sortida (canvi de pestanya, minimitzar, un altre programa, sortir de pantalla completa) l’examen es bloqueja i s’envia.

### Correcció

| Exercici | Correcció |
|---|---|
| 1 Test, 3 Relaciona, 8a i 8c | automàtica |
| 2 Vertader o fals | automàtica (+0,1 / −0,05; mai per sota de 0) |
| 4–6 Etiquetes i 8b | automàtica tolerant: majúscules, accents, l·l, català o castellà, plurals, faltes d’ortografia i respostes incompletes amb la paraula clau. Els mots que canvien el sentit (dret/esquerre, aferent/eferent, retro/pre, profund/posterior…) han de coincidir. Les respostes dubtoses queden **pendents** |
| 8d Ordenar | automàtica (0,1 per targeta ben col·locada) |
| 7 Preguntes obertes | el professor, amb rúbrica de 4 criteris × 0,25 |

**Panell de correcció** (menú *Examen* de la Full): l’examen de cada alumne amb les seves respostes, puntuació de les obertes, canvi manual de qualsevol ítem i botó **Acceptar per a tothom** a les etiquetes (s’afegeix a *Sinònims* i es recalculen totes les notes). La nota final es recalcula sola. *Enviar notes per correu* envia la nota i el desglossament als alumnes que ja no tenen res pendent.

### Dashboard i informe

- **Pestanya Alumnes** (s’actualitza sola en puntuar o canviar notes, o amb *Examen → Actualitzar el dashboard*): nota de l’examen limfàtic, nota de l’examen cardiovascular (pestanya **Cardiovascular**, que s’omple amb *Importar notes de l’examen cardiovascular*), **nota global RA2 = 80 % cardiovascular + 20 % limfàtic**, encerts, errors, en blanc, exercici més fluix i conceptes fallats de cada alumne, i un requadre amb l’estadística de la classe.
- **INFORME** (botó de la pestanya Alumnes, menú *Examen* o Panell de correcció): crea un PDF a la carpeta de la Full amb el resum, la distribució de notes, els resultats per exercici i per tema, els conceptes més fallats, el més après, les dificultats, què convé repassar i el llistat general.

### Posada en marxa (una vegada)

1. Obre la Full «Examen Sistema limfàtic · AP-3L · resultats» del teu Drive. Menú **Extensions → Apps Script**.
2. Crea aquests fitxers i enganxa-hi el contingut de la carpeta del Drive: `Code.gs`, `Match.gs`, `Textos.gs`, `Informe.gs`, `Clau.gs` (privat) i el fitxer HTML `Panell`.
3. A **Configuració del projecte**, marca «Mostra el fitxer de manifest» i substitueix `appsscript.json`.
4. Tria la funció `configurar` i prem **Executa**. Accepta els permisos. Es creen les pestanyes i s’omplen **Clau** i **Alumnes**.
5. **Implementa → Implementació nova → Aplicació web.** Executa com: *jo*. Qui hi té accés: *Qualsevol usuari*. Copia l’URL acabada en `/exec`.
6. Enganxa l’URL a `js/config.js` (`api: '…/exec'`) i publica. Sense URL, la pàgina funciona en **mode de demostració**.

Si canvies `Code.gs`: **Implementa → Gestiona les implementacions → edita → Versió nova**. L’URL no canvia.

### El dia de l’examen

1. Pestanya **Config**: canvia el `codi`; revisa `minuts` (50), `sortides màximes` (2) i `avís (minuts abans)` (5).
2. Pestanya **NESE**: correu i minuts extra de cada alumne amb temps ampliat.
3. Menú **Examen → Obrir l’examen** just abans de començar; **Qui falta per enviar** durant la prova.
4. En acabar, **Tancar l’examen**, revisar al **Panell de correcció** i **Enviar les notes per correu**.

Si un alumne canvia d’ordinador a mitja prova, a **En curs** buida la cel·la «equip» de la seva fila: podrà continuar en un altre equip amb les respostes desades.

### Proves

`sh tests/run.sh`: correcció d’etiquetes (211 variants), lògica del servidor amb una Full simulada i recorregut complet en ordinador i mòbil (Playwright). Les proves que contenen respostes no són al repositori públic.
