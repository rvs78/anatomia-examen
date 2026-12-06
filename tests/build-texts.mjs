// Genera apps-script/Textos.gs a partir de js/content.js perquè el panell docent mostri els enunciats.
// Només conté textos (cap resposta). Ús: node tests/build-texts.mjs
import { writeFileSync } from 'node:fs';
import { EXERCISES } from '../js/content.js';
const T = { ex: {}, items: {} };
for (const e of EXERCISES) {
  T.ex[e.id] = { title: e.title.ca, points: e.points, kind: e.kind, image: e.image?.src || '' };
  if (e.targets) T.ex[e.id].targets = Object.fromEntries(e.targets.map(t => [t.id, t.ca]));
  for (const it of e.items) {
    T.items[it.id] = { text: it.text ? it.text.ca : `Número ${it.n}`, options: it.options ? Object.fromEntries(it.options.map(o => [o.id, o.ca])) : undefined,
      cards: it.cards ? Object.fromEntries(it.cards.map(c => [c.id, c.ca])) : undefined };
  }
}
writeFileSync(new URL('../apps-script/Textos.gs', import.meta.url), `// Generat per tests/build-texts.mjs a partir de js/content.js. No editar a mà. No conté respostes.\nvar TEXTOS = ${JSON.stringify(T, null, 1)};\n`);
console.log('Textos.gs:', Object.keys(T.items).length, 'ítems');
