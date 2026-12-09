// Examen en línia · El sistema limfàtic · MO1 Anatomia humana · AP-3L. Autor: Rubén Vallejo Sáez (ISVH).
// Pantalles: identificació → instruccions → exercicis 1–8 ⇄ repàs → enviat. Sense correcció ni nota a la pantalla.
import { CONFIG } from './config.js?v=20261209b';
import { L, pick, setLang, getLang } from './i18n.js?v=20261209b';
import { EXERCISES } from './content.js?v=20261209b';
import { call, demo } from './api.js?v=20261209b';
import { createGuard } from './guard.js?v=20261209b';
import * as A11y from './a11y.js?v=20261209b';

const KEY = 'examen-limfa-ap3l';
const NX = EXERCISES.length;
const LET = 'ABCDEFGHIJ';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const fmt = n => String(n).replace('.', ',');

/* ---------------------------------------------------------------- estat (desat en aquest navegador) */
let S = load() || fresh();
function fresh() { return { screen: 'id', lang: 'ca', name: '', surname: '', email: '', code: '', sid: rid(), token: '', startAt: 0, deadline: 0, offset: 0, maxExits: 2, warnMin: CONFIG.exam.warnMinutes, extra: 0, answers: {}, idx: 0, incidents: [], exits: 0, submitted: false, reason: '', pending: false, sentAt: 0, warned: false, savedAt: 0 }; }
function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...S, incidents: guard ? guard.incidents : S.incidents, exits: guard ? guard.exits : S.exits })); } catch { /* */ } }
function rid() { return crypto.randomUUID?.() || String(Math.random()).slice(2); }
const serverNow = () => Date.now() + (S.offset || 0);
const remaining = () => Math.max(0, S.deadline - serverNow());
const limitMs = () => Math.max(0, S.deadline - S.startAt);
setLang(S.lang || 'ca');

/* barreja estable per alumne */
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function shuffled(list, salt) {
  let x = hash(`${S.email}|${salt}`) || 1;
  const rnd = () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)) >>> 0) / 4294967296;
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const has = id => S.answers[id] !== undefined && String(S.answers[id]).trim() !== '';
const exCount = e => e.items.filter(it => has(it.id)).length;
function setAns(id, v) {
  if (S.submitted || S.pending) return;
  if (v === '' || v == null) delete S.answers[id]; else S.answers[id] = v;
  save(); markTabs(); dirty();
}

/* ---------------------------------------------------------------- capçalera i barra */
function examHead() {
  const E = CONFIG.exam, who = S.name ? `${esc(S.name)} ${esc(S.surname)}` : '';
  return `<header class="examhead">
    <div class="eh-id"><span class="eh-kicker">${esc(E.centre)}</span><h1>${pick(E.title)}</h1></div>
    <dl class="eh-grid">
      <div><dt>${L('Cicle formatiu', 'Ciclo formativo')}</dt><dd>${pick(E.cycle)}</dd></div>
      <div><dt>${L('Mòdul', 'Módulo')}</dt><dd>${pick(E.module)}</dd></div>
      <div><dt>${L('Unitat', 'Unidad')}</dt><dd>${pick(E.unit)}</dd></div>
      <div><dt>${L('Grup', 'Grupo')}</dt><dd>${E.group}</dd></div>
      <div><dt>${L('Data', 'Fecha')}</dt><dd>${E.date}</dd></div>
      <div class="wide"><dt>${L('Nom i cognoms', 'Nombre y apellidos')}</dt><dd>${who || '<span class="blank"></span>'}</dd></div>
    </dl></header>`;
}
const langSwitch = () => `<div class="langsw" role="group" aria-label="Idioma"><button type="button" class="tbtn" data-setlang="ca" aria-pressed="${getLang() === 'ca'}">Català</button><button type="button" class="tbtn" data-setlang="es" aria-pressed="${getLang() === 'es'}">Castellano</button></div>`;
function examBar() {
  const tabs = EXERCISES.map((e, i) => `<button class="tabx" data-go="${i}" aria-label="${L('Exercici', 'Ejercicio')} ${i + 1}">${i + 1}</button>`).join('');
  return `<div class="exambar" id="bar"><div class="bar-dots"><nav class="tabsx" aria-label="${L('Exercicis', 'Ejercicios')}">${tabs}<button class="tabx rev" data-review>${L('Repàs', 'Repaso')}</button></nav></div>
    <span class="saved" id="saved"></span>
    <div class="clock" id="clock" role="timer" aria-live="off"><span class="clock-l">${L('Temps', 'Tiempo')}</span><b id="clockv">00:00</b><small id="clockmax">/ ${mmss(limitMs() || CONFIG.exam.minutes * 60000)}</small></div>
    <div class="eh-tools"><button class="tbtn" data-lang-toggle title="${L('Canvia a castellà', 'Cambiar a catalán')}">${getLang() === 'es' ? 'CA' : 'ES'}</button><button class="tbtn" data-a11y aria-label="${L('Opcions NESE i accessibilitat', 'Opciones NESE y accesibilidad')}" title="NESE">Aa</button></div></div>`;
}
function markTabs() {
  $$('.tabx[data-go]').forEach(b => {
    const i = +b.dataset.go, e = EXERCISES[i], n = exCount(e);
    b.classList.toggle('cur', S.screen === 'exam' && i === S.idx);
    b.classList.toggle('done', n === e.items.length);
    b.classList.toggle('part', n > 0 && n < e.items.length);
    b.setAttribute('aria-current', S.screen === 'exam' && i === S.idx ? 'step' : 'false');
  });
  $('.tabx.rev')?.classList.toggle('cur', S.screen === 'review');
}
const authorLine = () => `<p class="author">${L('Aplicació creada per', 'Aplicación creada por')} <b>${CONFIG.author.name}</b> · ${CONFIG.author.school} · <a href="mailto:${CONFIG.author.email}">${CONFIG.author.email}</a></p>`;
const demoBanner = () => demo() ? `<p class="demo">${L('MODE DE DEMOSTRACIÓ: no hi ha servidor configurat; no es corregeix ni es desa res.', 'MODO DE DEMOSTRACIÓN: no hay servidor configurado; no se corrige ni se guarda nada.')}</p>` : '';
function mmss(ms) { const t = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }

/* ---------------------------------------------------------------- pantalles */
function render() {
  setLang(S.lang);
  document.body.dataset.screen = S.screen;
  ({ id: idScreen, rules: rulesScreen, exam: examScreen, review: reviewScreen, sent: sentScreen }[S.screen] || idScreen)();
  padBar();
}
/* l'espai de dalt s'ajusta a l'alçada real de la barra (lletra gran, mòbil) */
function padBar() { const bar = $('#bar'); app.style.paddingTop = bar ? `${bar.offsetHeight + 16}px` : ''; }
window.addEventListener('resize', () => padBar());
function bindLang() {
  $$('[data-setlang]').forEach(b => b.onclick = () => { S.lang = b.dataset.setlang; save(); render(); });
  $$('[data-a11y]').forEach(b => b.onclick = () => A11y.panel(() => render()));
}

function idScreen(msg = '') {
  app.innerHTML = `<main class="paper">${langSwitch()}${examHead()}${demoBanner()}
    <form class="idform" novalidate>
      <h2>${L('Identifica’t', 'Identifícate')}</h2>
      <p class="muted">${L('Escriu el teu nom i cognoms tal com surten a la llista de classe i el correu del centre.', 'Escribe tu nombre y apellidos tal como aparecen en la lista de clase y el correo del centro.')}</p>
      <div class="fields">
        <label>${L('Nom', 'Nombre')}<input name="name" autocomplete="given-name" required value="${esc(S.name)}"></label>
        <label>${L('Cognoms', 'Apellidos')}<input name="surname" autocomplete="family-name" required value="${esc(S.surname)}"></label>
        <label class="wide">${L('Correu del centre', 'Correo del centro')}<input name="email" type="email" inputmode="email" autocomplete="email" required placeholder="nom.cognom@${CONFIG.emailDomain}" value="${esc(S.email)}"></label>
        <label class="wide">${L('Codi de l’examen (el diu el professor)', 'Código del examen (lo dice el profesor)')}<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(S.code)}"></label>
      </div>
      <p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>
      <div class="row between"><button type="button" class="btn ghost" data-a11y>${L('Opcions NESE', 'Opciones NESE')}</button><button class="btn" type="submit">${L('Continua', 'Continuar')} →</button></div>
    </form>${authorLine()}</main>`;
  bindLang();
  $('.idform').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    S.name = String(f.get('name')).trim(); S.surname = String(f.get('surname')).trim();
    S.email = String(f.get('email')).trim().toLowerCase(); S.code = String(f.get('code')).trim();
    const err = !S.name || !S.surname ? L('Escriu el nom i els cognoms.', 'Escribe el nombre y los apellidos.')
      : !new RegExp(`^[a-z0-9._%+-]+@${CONFIG.emailDomain.replace('.', '\\.')}$`).test(S.email) ? L(`Fes servir el correu del centre, acabat en @${CONFIG.emailDomain}.`, `Usa el correo del centro, terminado en @${CONFIG.emailDomain}.`)
      : !demo() && !S.code ? L('Escriu el codi de l’examen.', 'Escribe el código del examen.') : '';
    if (err) { save(); return idScreen(err); }
    S.screen = 'rules'; save(); render(); window.scrollTo(0, 0);
  };
  if (!msg) $('[name=name]').focus();
}

function rulesScreen(msg = '') {
  const min = CONFIG.exam.minutes;
  const rows = EXERCISES.map((e, i) => `<tr><td><b>${i + 1}</b></td><td><b>${pick(e.title)}</b><br><span class="muted">${pick(e.how)}</span></td><td class="r hide-m">≈ ${e.minutes} min</td><td class="r">${fmt(e.points)} p</td></tr>`).join('');
  app.innerHTML = `<main class="paper">${langSwitch()}${examHead()}${demoBanner()}
    <section class="rules"><h2>${L('Instruccions', 'Instrucciones')}</h2>
    <div class="timebox"><b>00:00 → ${min}:00</b><span>${L(`Tens <b>${min} minuts</b>. El cronòmetre de la barra superior comença a 00:00 i s’atura a ${min}:00. ${CONFIG.exam.warnMinutes} minuts abans d’acabar et sortirà un avís. Quan arribi a ${min}:00, l’examen s’envia sol amb el que hagis respost.`, `Tienes <b>${min} minutos</b>. El cronómetro de la barra superior empieza en 00:00 y se para en ${min}:00. ${CONFIG.exam.warnMinutes} minutos antes de terminar te saldrá un aviso. Cuando llegue a ${min}:00, el examen se envía solo con lo que hayas respondido.`)}</span></div>
    <table class="sections"><thead><tr><th>#</th><th>${L('Exercici i com fer-lo', 'Ejercicio y cómo hacerlo')}</th><th class="r hide-m">${L('Temps orientatiu', 'Tiempo orientativo')}</th><th class="r">${L('Punts', 'Puntos')}</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td></td><td><b>${L('Total', 'Total')}</b></td><td class="r hide-m">${min} min</td><td class="r">10 p</td></tr></tfoot></table>
    <ol class="rulelist">
      <li>${L('Pots anar d’un exercici a l’altre amb els números de la barra superior i canviar qualsevol resposta fins que enviïs. Les respostes es desen soles.', 'Puedes ir de un ejercicio a otro con los números de la barra superior y cambiar cualquier respuesta hasta que envíes. Las respuestas se guardan solas.')}</li>
      <li>${L('La barra s’amaga quan baixes per la pàgina; puja una mica per tornar-la a veure. Amb el botó <b>ES</b> veus l’examen en castellà i amb <b>Aa</b> tens les opcions NESE (lletra més gran, contrast, més espai, regle i lectura en veu alta).', 'La barra se esconde cuando bajas por la página; sube un poco para volver a verla. Con el botón <b>CA</b> ves el examen en catalán y con <b>Aa</b> tienes las opciones NESE (letra más grande, contraste, más espacio, regla y lectura en voz alta).')}</li>
      <li>${L('A les etiquetes pots escriure en català o en castellà. No es tenen en compte les majúscules, els accents ni les faltes petites.', 'En las etiquetas puedes escribir en catalán o en castellano. No se tienen en cuenta las mayúsculas, los acentos ni las faltas pequeñas.')}</li>
      <li>${L('No veuràs la nota: el professor la comunicarà quan hagi corregit les preguntes obertes.', 'No verás la nota: el profesor la comunicará cuando haya corregido las preguntas abiertas.')}</li>
      <li class="warn">${L(`L’examen es fa a <b>pantalla completa</b>. Compta com a sortida: canviar de pestanya, minimitzar, anar a un altre programa o sortir de la pantalla completa. Cada sortida queda registrada amb l’hora. <b>Si surts ${S.maxExits} vegades, l’examen es bloqueja i s’envia</b>.`, `El examen se hace a <b>pantalla completa</b>. Cuenta como salida: cambiar de pestaña, minimizar, ir a otro programa o salir de la pantalla completa. Cada salida queda registrada con la hora. <b>Si sales ${S.maxExits} veces, el examen se bloquea y se envía</b>.`)}</li>
    </ol>
    <p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>
    <div class="row between"><button class="btn ghost" data-back>← ${L('Torna', 'Volver')}</button><span class="row"><button type="button" class="btn ghost" data-a11y>${L('Opcions NESE', 'Opciones NESE')}</button><button class="btn big" data-start>${L('Comença l’examen', 'Empezar el examen')}</button></span></div></section>${authorLine()}</main>`;
  bindLang();
  $('[data-back]').onclick = () => { S.screen = 'id'; save(); render(); };
  $('[data-start]').onclick = startExam;
}

async function startExam() {
  const b = $('[data-start]'); b.disabled = true; b.textContent = L('Connectant…', 'Conectando…');
  await guard.enterFullscreen();
  let r;
  for (let i = 0; i < 4; i++) { // tota la classe comença alhora: Apps Script pot rebutjar alguna petició
    try { r = await call('start', { name: S.name, surname: S.surname, email: S.email, code: S.code, lang: S.lang, sid: S.sid }); }
    catch { r = { ok: false, error: 'net' }; }
    if (r.ok || !['net', 'server'].includes(r.error)) break;
    await new Promise(res => setTimeout(res, 800 + Math.random() * 1600 * (i + 1)));
  }
  if (!r.ok) {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    const M = {
      closed: L('L’examen no està obert. Espera que el professor l’obri.', 'El examen no está abierto. Espera a que el profesor lo abra.'),
      code: L('El codi de l’examen no és correcte.', 'El código del examen no es correcto.'),
      email: L(`El correu no és vàlid: ha d’acabar en @${CONFIG.emailDomain}.`, `El correo no es válido: debe terminar en @${CONFIG.emailDomain}.`),
      roster: L('Aquest correu no és a la llista del grup. Revisa’l o avisa el professor.', 'Este correo no está en la lista del grupo. Revísalo o avisa al profesor.'),
      name: L('Falten el nom o els cognoms.', 'Faltan el nombre o los apellidos.'),
      done: L('Aquest correu ja ha enviat l’examen.', 'Este correo ya ha enviado el examen.'),
      busy: L('Ja hi ha un examen començat amb aquest correu en un altre equip. Avisa el professor.', 'Ya hay un examen empezado con este correo en otro equipo. Avisa al profesor.'),
      net: L('No hi ha connexió amb el servidor. Comprova la wifi i torna-ho a provar.', 'No hay conexión con el servidor. Comprueba la wifi y vuelve a intentarlo.'),
    };
    if (['code', 'email', 'name', 'roster'].includes(r.error)) { S.screen = 'id'; save(); return idScreen(M[r.error]); }
    return rulesScreen(M[r.error] || M.net);
  }
  S.token = r.token; S.startAt = r.startAt || (r.now || Date.now()); S.deadline = r.deadline; S.offset = (r.now || Date.now()) - Date.now();
  S.maxExits = r.maxExits || 2; S.warnMin = r.warnMin || CONFIG.exam.warnMinutes; S.extra = r.extra || 0;
  if (r.answers && Object.keys(r.answers).length && !Object.keys(S.answers).length) S.answers = r.answers; // represa en un altre equip
  guard.setMax(S.maxExits);
  S.screen = 'exam'; S.idx = S.idx || 0; save(); render(); guard.start(); beatLoop();
}

/* ---------------------------------------------------------------- exercicis */
function examScreen() {
  const e = EXERCISES[S.idx], i = S.idx;
  app.innerHTML = `${examBar()}<div class="paper exam">
    <div class="exhead"><h2><span class="exnum">${i + 1}</span>${pick(e.title)}<span class="expts">${fmt(e.points)} ${e.points === 1 ? L('punt', 'punto') : L('punts', 'puntos')}</span></h2>
    <p class="how">${pick(e.how)} <b>${L('Temps orientatiu', 'Tiempo orientativo')}: ≈ ${e.minutes} min.</b></p></div>
    <main id="ex" tabindex="-1">${body(e)}</main>
    <footer class="exnav"><button class="btn ghost" data-prev ${i === 0 ? 'disabled' : ''}>← ${L('Anterior', 'Anterior')}</button>
      ${i < NX - 1 ? `<button class="btn" data-next>${L('Següent exercici', 'Siguiente ejercicio')} →</button>` : `<button class="btn" data-review>${L('Repàs i enviament', 'Repaso y envío')} →</button>`}</footer>
    ${netBanner()}</div>`;
  bindBar();
  bindBody(e);
  $('[data-prev]').onclick = () => go(i - 1);
  $('[data-next]')?.addEventListener('click', () => go(i + 1));
  tick(); markTabs(); showSaved();
}
const speakBtn = text => A11y.reading() ? `<button type="button" class="tbtn" data-say="${esc(text)}" aria-label="${L('Escolta', 'Escucha')}">🔊</button>` : '';

function body(e) {
  if (e.kind === 'choice') return `<div class="items">${e.items.map((q, k) => choiceItem(q, k + 1)).join('')}</div>`;
  if (e.kind === 'vf') return `<div class="items">${e.items.map((q, k) => {
    const v = S.answers[q.id] || '';
    return `<div class="item vfrow${v ? ' answered' : ''}" data-item="${q.id}"><div class="itq"><span class="n">${'abcdefghij'[k]}</span><span>${esc(pick(q.text))}</span></div>
      <div class="vfbtns" role="group" aria-label="${L('Resposta', 'Respuesta')}">${speakBtn(pick(q.text))}<button type="button" class="vfb" data-vf="V" aria-pressed="${v === 'V'}">V</button><button type="button" class="vfb" data-vf="F" aria-pressed="${v === 'F'}">F</button><button type="button" class="vfb clear" data-vf="" title="${L('Deixa-la en blanc', 'Dejarla en blanco')}" aria-label="${L('Deixa-la en blanc', 'Dejarla en blanco')}">✕</button></div></div>`;
  }).join('')}</div>`;
  if (e.kind === 'match') return `<div class="match" id="matchbox">${matchInner(e)}</div>`;
  if (e.kind === 'label') {
    return `<div class="labelx"><figure class="figure"><img src="${e.image.src}" width="${e.image.w}" height="${e.image.h}" alt="${esc(pick(e.image.alt))}" data-zoom draggable="false"><figcaption>${L('Toca la imatge per ampliar-la.', 'Toca la imagen para ampliarla.')}</figcaption></figure>
      <div class="lfields">${e.items.map(it => `<label class="lf"><span class="num c${((it.n - 1) % 4) + 1}" aria-hidden="true">${it.n}</span><input data-text="${it.id}" value="${esc(S.answers[it.id] || '')}" placeholder="${L('Estructura', 'Estructura')} ${it.n}" aria-label="${L('Número', 'Número')} ${it.n}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="80"></label>`).join('')}</div></div>`;
  }
  if (e.kind === 'open') return `<div class="items">${e.items.map((q, k) => `<div class="item${has(q.id) ? ' answered' : ''}" data-item="${q.id}"><div class="itq"><span class="n">7.${k + 1}</span><span>${esc(pick(q.text))} <span class="muted">(${fmt(q.pts)} ${L('punt', 'punto')})</span></span>${speakBtn(pick(q.text))}</div>
    <textarea data-text="${q.id}" maxlength="${e.maxChars}" spellcheck="false" autocorrect="off" aria-label="${L('Resposta', 'Respuesta')} 7.${k + 1}">${esc(S.answers[q.id] || '')}</textarea><p class="counter" data-count="${q.id}"></p></div>`).join('')}</div>`;
  if (e.kind === 'case') {
    return `<p class="story">${esc(pick(e.story))} ${speakBtn(pick(e.story))}</p><div class="items">${e.items.map(it => {
      if (it.type === 'choice') return choiceItem(it, it.letter);
      if (it.type === 'short') return `<div class="item${has(it.id) ? ' answered' : ''}" data-item="${it.id}"><div class="itq"><span class="n">${it.letter}</span><span>${esc(pick(it.text))}</span>${speakBtn(pick(it.text))}</div>
        <div class="short"><input data-text="${it.id}" value="${esc(S.answers[it.id] || '')}" placeholder="${L('Escriu la resposta', 'Escribe la respuesta')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="80" aria-label="${L('Apartat', 'Apartado')} ${it.letter}"></div></div>`;
      return `<div class="item${has(it.id) ? ' answered' : ''}" data-item="${it.id}"><div class="itq"><span class="n">${it.letter}</span><span>${esc(pick(it.text))}</span>${speakBtn(pick(it.text))}</div>${orderList(it)}</div>`;
    }).join('')}</div>`;
  }
  return '';
}
/* ---------------------------------------------------------------- 3 · relacionar arrossegant (sense indicar si és correcte) */
let pickCard = '';                       // targeta triada amb un toc (alternativa a arrossegar)
const placedIn = (e, tid) => e.items.find(g => S.answers[g.id] === tid);
function matchInner(e) {
  const T = shuffled(e.targets, e.id), free = T.filter(t => !placedIn(e, t.id));
  const card = (t, where) => `<button type="button" class="mcard${pickCard === t.id ? ' picked' : ''}" data-card="${t.id}" data-from="${where}" aria-pressed="${pickCard === t.id}">${esc(pick(t))}${where !== 'bank' ? `<span class="mx" data-unplace="${where}" role="button" aria-label="${L('Treu-la', 'Quítala')}" title="${L('Torna-la a la llista', 'Devuélvela a la lista')}">✕</span>` : ''}</button>`;
  return `<div class="mslots">${e.items.map((g, k) => { const tid = S.answers[g.id], t = tid && e.targets.find(x => x.id === tid);
      return `<div class="mrow${t ? ' answered' : ''}" data-item="${g.id}"><span class="mg">${k + 1}. ${esc(pick(g.text))}</span><div class="slot${t ? ' full' : ''}" data-slot="${g.id}" tabindex="0" role="button" aria-label="${esc(pick(g.text))}: ${t ? esc(pick(t)) : L('buit', 'vacío')}">${t ? card(t, g.id) : `<span class="ph">${L('Arrossega aquí el territori', 'Arrastra aquí el territorio')}</span>`}</div></div>`; }).join('')}</div>
    <div class="mbank" data-slot="bank" aria-label="${L('Territoris', 'Territorios')}"><p class="mhint">${L('Arrossega cada territori fins al seu grup ganglionar, o toca’l i després toca el grup. En sobren dos.', 'Arrastra cada territorio hasta su grupo ganglionar, o tócalo y después toca el grupo. Sobran dos.')}</p>
      <div class="mcards">${free.map(t => card(t, 'bank')).join('') || `<p class="muted">${L('Tots els territoris col·locats (en sobren dos: torna’n algun a la llista si cal).', 'Todos los territorios colocados (sobran dos: devuelve alguno a la lista si hace falta).')}</p>`}</div></div>`;
}
function placeCard(e, tid, slot) {
  const prev = placedIn(e, tid);
  if (slot === 'bank') { if (prev) setAns(prev.id, ''); }
  else {
    if (prev && prev.id !== slot) setAns(prev.id, '');
    setAns(slot, tid);                   // si el grup ja en tenia una, aquella torna a la llista
  }
  pickCard = ''; redrawMatch(e);
}
function redrawMatch(e) { const box = $('#matchbox'); if (!box) return; box.innerHTML = matchInner(e); bindMatch(e); }
function bindMatch(e) {
  const box = $('#matchbox');
  $$('[data-unplace]', box).forEach(x => x.onclick = ev => { ev.stopPropagation(); setAns(x.dataset.unplace, ''); pickCard = ''; redrawMatch(e); });
  $$('.mcard', box).forEach(c => {
    c.onclick = () => { if (dragMoved) return; pickCard = pickCard === c.dataset.card ? '' : c.dataset.card; redrawMatch(e); if (pickCard) $(`.mcard[data-card="${pickCard}"]`)?.focus(); };
    c.onpointerdown = ev => startDrag(ev, c, e);
  });
  $$('[data-slot]', box).forEach(sl => {
    const go = () => { if (pickCard) placeCard(e, pickCard, sl.dataset.slot); };
    sl.addEventListener('click', ev => { if (!ev.target.closest('.mcard')) go(); });
    sl.onkeydown = ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === sl) { ev.preventDefault(); go(); } };
  });
}
let dragMoved = false;
function startDrag(ev, card, e) {
  if (ev.button > 0) return;
  const x0 = ev.clientX, y0 = ev.clientY; let ghost = null, over = null; dragMoved = false;
  const r = card.getBoundingClientRect();
  const move = m => {
    if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
    if (!ghost) { dragMoved = true; ghost = card.cloneNode(true); ghost.classList.add('ghost'); ghost.style.width = `${r.width}px`; document.body.append(ghost); card.classList.add('dragging'); }
    ghost.style.transform = `translate(${m.clientX - (x0 - r.left)}px, ${m.clientY - (y0 - r.top)}px)`;
    const t = document.elementFromPoint(m.clientX, m.clientY)?.closest('[data-slot]');
    if (t !== over) { over?.classList.remove('over'); over = t; over?.classList.add('over'); }
    if (m.clientY < 60) window.scrollBy(0, -12); else if (m.clientY > innerHeight - 40) window.scrollBy(0, 12);
    m.preventDefault();
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (ghost) { ghost.remove(); card.classList.remove('dragging'); over?.classList.remove('over'); if (over) placeCard(e, card.dataset.card, over.dataset.slot); setTimeout(() => { dragMoved = false; }, 0); }
  };
  addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

function choiceItem(q, n) {
  const opts = shuffled(q.options, q.id), sel = S.answers[q.id];
  return `<div class="item${sel ? ' answered' : ''}" data-item="${q.id}"><div class="itq"><span class="n">${n}</span><span id="t-${q.id}">${esc(pick(q.text))}</span>${speakBtn(`${pick(q.text)}. ${opts.map((o, i) => `${LET[i]}: ${pick(o)}`).join('. ')}`)}</div>
    <div class="opts" role="radiogroup" aria-labelledby="t-${q.id}">${opts.map((o, i) => `<button type="button" class="opt" role="radio" aria-checked="${sel === o.id}" data-q="${q.id}" data-o="${o.id}"><span class="letter">${LET[i]}</span><span class="otext">${esc(pick(o))}</span></button>`).join('')}</div></div>`;
}
function orderIds(it) { return has(it.id) ? String(S.answers[it.id]).split(',') : shuffled(it.cards, it.id).map(c => c.id); }
function orderList(it) {
  const ids = orderIds(it), set = has(it.id);
  return `<ol class="order${set ? ' set' : ''}" data-order="${it.id}">${ids.map((id, k) => { const c = it.cards.find(x => x.id === id);
    return `<li data-card="${id}"><span class="pos">${k + 1}</span><span>${esc(pick(c))}</span><span class="mv"><button type="button" data-up aria-label="${L('Puja', 'Sube')}" ${k === 0 ? 'disabled' : ''}>↑</button><button type="button" data-down aria-label="${L('Baixa', 'Baja')}" ${k === ids.length - 1 ? 'disabled' : ''}>↓</button></span></li>`; }).join('')}</ol>
    <p class="ordernote">${set ? `✓ ${L('Ordre desat. Pots continuar movent les targetes.', 'Orden guardado. Puedes seguir moviendo las tarjetas.')}` : `${L('Mou les targetes amb les fletxes. Si ja estan bé, prem el botó.', 'Mueve las tarjetas con las flechas. Si ya están bien, pulsa el botón.')} <button type="button" class="btn ghost" data-keep="${it.id}">${L('Desa aquest ordre', 'Guardar este orden')}</button>`}</p>`;
}

function bindBody(e) {
  const mark = id => { const el = $(`[data-item="${id}"]`); el?.classList.toggle('answered', has(id)); };
  $$('.opt').forEach(b => b.onclick = () => {
    setAns(b.dataset.q, b.dataset.o);
    $$(`.opt[data-q="${b.dataset.q}"]`).forEach(x => x.setAttribute('aria-checked', x === b)); mark(b.dataset.q);
  });
  $$('[data-vf]').forEach(b => b.onclick = () => {
    const row = b.closest('[data-item]'), id = row.dataset.item;
    setAns(id, b.dataset.vf);
    $$('.vfb[data-vf="V"], .vfb[data-vf="F"]', row).forEach(x => x.setAttribute('aria-pressed', x.dataset.vf === b.dataset.vf && b.dataset.vf !== ''));
    mark(id);
  });
  if (e.kind === 'match') bindMatch(e);
  $$('[data-text]').forEach(inp => {
    const id = inp.dataset.text, cnt = $(`[data-count="${id}"]`);
    const upd = () => { if (cnt) { const n = inp.value.length, max = +inp.maxLength; cnt.textContent = `${n} / ${max}`; cnt.classList.toggle('near', n > max * 0.9); } };
    inp.oninput = () => { setAns(id, inp.value); mark(id); upd(); };
    upd();
  });
  $$('[data-order]').forEach(ol => {
    const id = ol.dataset.order, it = e.items.find(x => x.id === id);
    const commit = ids => { setAns(id, ids.join(',')); rerenderOrder(it); };
    ol.onclick = ev => {
      const li = ev.target.closest('li'); if (!li) return;
      const ids = orderIds(it), k = ids.indexOf(li.dataset.card);
      if (ev.target.closest('[data-up]') && k > 0) [ids[k - 1], ids[k]] = [ids[k], ids[k - 1]];
      else if (ev.target.closest('[data-down]') && k < ids.length - 1) [ids[k + 1], ids[k]] = [ids[k], ids[k + 1]];
      else return;
      commit(ids);
      $(`[data-order="${id}"] li[data-card="${li.dataset.card}"] ${ev.target.closest('[data-up]') ? '[data-up]' : '[data-down]'}`)?.focus();
    };
  });
  $$('[data-keep]').forEach(b => b.onclick = () => { const it = e.items.find(x => x.id === b.dataset.keep); setAns(it.id, orderIds(it).join(',')); rerenderOrder(it); });
  $$('[data-zoom]').forEach(img => img.onclick = () => zoom(img));
  $$('[data-say]').forEach(b => b.onclick = () => A11y.speak(b.dataset.say));
}
function rerenderOrder(it) {
  const box = $(`[data-item="${it.id}"]`); if (!box) return;
  box.querySelector('.order').remove(); box.querySelector('.ordernote').remove();
  box.insertAdjacentHTML('beforeend', orderList(it));
  box.classList.toggle('answered', has(it.id));
  bindBody(EXERCISES.find(x => x.items.includes(it)));
}
function zoom(img) {
  const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}">`;
  z.onclick = () => z.remove(); document.body.append(z);
  const k = ev => { if (ev.key === 'Escape') { z.remove(); document.removeEventListener('keydown', k, true); } }; document.addEventListener('keydown', k, true);
}
function go(i) { if (i < 0 || i >= NX) return; A11y.stop(); S.idx = i; S.screen = 'exam'; save(); render(); window.scrollTo(0, 0); showBar(); beat(); }
function bindBar() {
  $$('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  $$('[data-review]').forEach(b => b.onclick = () => { A11y.stop(); S.screen = 'review'; save(); render(); window.scrollTo(0, 0); beat(); });
  $('[data-a11y]')?.addEventListener('click', () => A11y.panel(() => render()));
  $('[data-lang-toggle]')?.addEventListener('click', () => { S.lang = getLang() === 'es' ? 'ca' : 'es'; save(); render(); });
}

/* ---------------------------------------------------------------- repàs */
function reviewScreen() {
  const total = EXERCISES.reduce((s, e) => s + e.items.length, 0), done = EXERCISES.reduce((s, e) => s + exCount(e), 0);
  app.innerHTML = `${examBar()}<div class="paper exam"><main class="review"><h2>${L('Repàs abans d’enviar', 'Repaso antes de enviar')}</h2>
    <p class="muted">${done < total ? L(`Has respost <b>${done} de ${total}</b> apartats. En groc, els exercicis amb apartats en blanc: toca’n un per tornar-hi.`, `Has respondido <b>${done} de ${total}</b> apartados. En amarillo, los ejercicios con apartados en blanco: toca uno para volver a él.`) : L('Has respost tots els apartats. Toca un exercici si en vols canviar alguna resposta.', 'Has respondido todos los apartados. Toca un ejercicio si quieres cambiar alguna respuesta.')}</p>
    <ol class="rex">${EXERCISES.map((e, i) => { const n = exCount(e), m = e.items.length;
      return `<li><button class="${n < m ? 'blank' : ''}" data-go="${i}"><span class="rn">${i + 1}</span><b>${pick(e.title)}</b><small>${n}/${m} ${L('respostes', 'respuestas')} · ${fmt(e.points)} p</small></button></li>`; }).join('')}</ol>
    <div class="row between"><button class="btn ghost" data-back>← ${L('Torna als exercicis', 'Volver a los ejercicios')}</button><button class="btn big send" data-send>${L('Envia l’examen definitivament', 'Enviar el examen definitivamente')}</button></div></main>
    ${netBanner()}</div>`;
  bindBar();
  $$('.rex [data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  $('[data-back]').onclick = () => go(S.idx);
  $('[data-send]').onclick = () => confirmSend(total - done);
  tick(); markTabs(); showSaved();
}
function confirmSend(blank) {
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="ct"><h2 id="ct">${L('Enviar l’examen?', '¿Enviar el examen?')}</h2>
    <p>${blank ? L(`Queden <b>${blank}</b> apartats sense resposta.`, `Quedan <b>${blank}</b> apartados sin respuesta.`) + ' ' : ''}${L('Un cop enviat no el podràs modificar.', 'Una vez enviado no podrás modificarlo.')}</p>
    <div class="row end"><button class="btn ghost" data-no>${L('Encara no', 'Todavía no')}</button><button class="btn send" data-yes>${L('Sí, envia’l', 'Sí, envíalo')}</button></div></div>`;
  document.body.append(d);
  $('[data-no]', d).onclick = () => d.remove();
  $('[data-yes]', d).onclick = () => { d.remove(); submit('manual'); };
  $('[data-no]', d).focus();
}

/* ---------------------------------------------------------------- enviament */
let sending = false;
async function submit(reason) {
  if (S.submitted) return;
  if (!S.pending) { S.pending = true; S.reason = reason; }
  save();
  if (sending) return; sending = true;
  A11y.stop(); $('.toast')?.remove();
  showSending();
  const body = { token: S.token, answers: S.answers, incidents: guard.incidents, reason: S.reason, a11y: A11y.labels(), device: { w: screen.width, h: screen.height, ext: !!screen.isExtended, ua: navigator.userAgent.slice(0, 160) } };
  if (S.reason === 'time') await new Promise(res => setTimeout(res, Math.random() * 5000)); // reparteix els enviaments de tota la classe
  for (let i = 0; ; i++) {
    try { const r = await call('submit', body, { timeout: 30000 }); if (r.ok || r.error === 'token') break; }
    catch { /* xarxa: es torna a provar */ }
    await new Promise(res => setTimeout(res, Math.min(15000, 2000 * (i + 1)) + Math.random() * 1500));
  }
  sending = false;
  S.submitted = true; S.pending = false; S.sentAt = Date.now(); S.screen = 'sent';
  guard.stop(); clearInterval(beatT); clearInterval(clockT);
  save(); render();
}
function showSending() {
  document.body.dataset.screen = 'sending';
  const reason = { time: L('S’ha acabat el temps.', 'Se ha acabado el tiempo.'), exits: L('Has sortit de l’examen massa vegades: s’ha bloquejat.', 'Has salido del examen demasiadas veces: se ha bloqueado.'), closed: L('El professor ha tancat l’examen.', 'El profesor ha cerrado el examen.') }[S.reason] || '';
  app.innerHTML = `<main class="paper narrow center sending"><div class="spinner" aria-hidden="true"></div><h1>${L('Enviant l’examen…', 'Enviando el examen…')}</h1>
    ${reason ? `<p><b>${reason}</b></p>` : ''}<p class="muted">${L('No tanquis aquesta finestra. Si no hi ha connexió, es torna a provar sol.', 'No cierres esta ventana. Si no hay conexión, se vuelve a intentar solo.')}</p></main>`;
}
function sentScreen() {
  const t = new Date(S.sentAt || Date.now()).toLocaleTimeString(getLang() === 'es' ? 'es-ES' : 'ca-ES', { hour: '2-digit', minute: '2-digit' });
  const why = { time: L('El temps s’ha acabat i s’ha enviat sol.', 'El tiempo se ha acabado y se ha enviado solo.'), exits: L('L’examen s’ha bloquejat i s’ha enviat perquè n’has sortit massa vegades.', 'El examen se ha bloqueado y se ha enviado porque has salido demasiadas veces.'), closed: L('El professor ha tancat l’examen.', 'El profesor ha cerrado el examen.') }[S.reason] || '';
  app.innerHTML = `<main class="paper center sent">${examHead()}<div class="okmark" aria-hidden="true">✓</div>
    <h1>${L('Examen enviat', 'Examen enviado')}</h1><p>${L(`Rebut a les ${t}.`, `Recibido a las ${t}.`)} ${why}</p>
    <p class="muted">${L('El professor et comunicarà la nota per correu quan hagi corregit les preguntes obertes. Ja pots tancar aquesta finestra.', 'El profesor te comunicará la nota por correo cuando haya corregido las preguntas abiertas. Ya puedes cerrar esta ventana.')}</p>${demoBanner()}${authorLine()}</main>`;
}

/* ---------------------------------------------------------------- temps, avís i desament */
let clockT = 0, beatT = 0, warned1 = false;
function tick() {
  const el = $('#clockv'); const rem = remaining(), lim = limitMs();
  if (el) {
    el.textContent = mmss(lim - rem); $('#clockmax').textContent = `/ ${mmss(lim)}`;
    const c = $('#clock'); c.classList.toggle('amber', rem <= S.warnMin * 60000 && rem > 60000); c.classList.toggle('red', rem <= 60000);
  }
  if (S.token && !S.submitted && rem <= S.warnMin * 60000 && rem > 0 && !S.warned) { S.warned = true; save(); warnToast(); }
  if (rem <= 60000 && rem > 0 && !warned1) { warned1 = true; announce(L('Queda 1 minut.', 'Queda 1 minuto.')); }
  if (S.token && rem <= 0 && !S.submitted) submit('time');
}
function warnToast() {
  showBar(); beep();
  announce(L(`Queden ${S.warnMin} minuts.`, `Quedan ${S.warnMin} minutos.`));
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'alert');
  t.innerHTML = `<b>⏰ ${L(`Queden ${S.warnMin} minuts`, `Quedan ${S.warnMin} minutos`)}</b><span>${L(`Revisa les respostes i envia l’examen. A les ${mmss(limitMs())} s’enviarà sol.`, `Revisa las respuestas y envía el examen. A los ${mmss(limitMs())} se enviará solo.`)}</span><div class="row end"><button class="btn" data-ok>${L('D’acord', 'De acuerdo')}</button></div>`;
  document.body.append(t);
  $('[data-ok]', t).onclick = () => t.remove();
  setTimeout(() => t.remove(), 20000);
}
function beep() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.15, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.65);
  } catch { /* sense so */ }
}
function announce(t) { const a = $('#sr'); if (a) { a.textContent = ''; setTimeout(() => { a.textContent = t; }, 50); } }
function beatLoop() {
  clearInterval(clockT); clockT = setInterval(tick, 500);
  clearInterval(beatT); setTimeout(() => { beatT = setInterval(beat, CONFIG.beatSeconds * 1000); }, Math.random() * 8000); beat();
}
let online = true, dirtyT = 0, beating = false;
function dirty() { clearTimeout(dirtyT); dirtyT = setTimeout(beat, 4000); }
async function beat() {
  if (S.submitted || !S.token || beating) return;
  beating = true;
  try {
    const r = await call('beat', { token: S.token, answers: S.answers, incidents: guard.incidents }, { timeout: 12000 });
    online = true;
    if (r.ok) {
      if (r.deadline) S.deadline = r.deadline; if (r.now) S.offset = r.now - Date.now();
      S.savedAt = Date.now();
      if (r.submitted) { S.submitted = true; S.screen = 'sent'; guard.stop(); save(); render(); return; }
      save();
    }
  } catch { online = false; } finally { beating = false; }
  const nb = $('.net'); if (nb) nb.hidden = online;
  showSaved();
}
function showSaved() {
  const el = $('#saved'); if (!el) return;
  el.textContent = !online ? L('Sense connexió', 'Sin conexión') : S.savedAt ? `${L('Desat', 'Guardado')} ${new Date(S.savedAt).toLocaleTimeString(getLang() === 'es' ? 'es-ES' : 'ca-ES', { hour: '2-digit', minute: '2-digit' })}` : '';
}
const netBanner = () => `<p class="net" role="status" ${online ? 'hidden' : ''}>${L('Sense connexió: les respostes es guarden en aquest equip i s’enviaran quan torni la connexió.', 'Sin conexión: las respuestas se guardan en este equipo y se enviarán cuando vuelva la conexión.')}</p>`;

/* ---------------------------------------------------------------- barra que s'amaga en baixar */
let lastY = 0;
function showBar() { $('#bar')?.classList.remove('hide'); }
window.addEventListener('scroll', () => {
  const y = window.scrollY, bar = $('#bar'); if (!bar) return;
  if (y < 60 || y < lastY - 8) bar.classList.remove('hide');
  else if (y > lastY + 8 && !$('.toast')) bar.classList.add('hide');
  if (Math.abs(y - lastY) > 8) lastY = y;
}, { passive: true });

/* ---------------------------------------------------------------- vigilància (mode examen) */
const guard = createGuard({
  maxExits: S.maxExits,
  onAway: ({ exits, maxExits, initial }) => showShield(exits, maxExits, initial),
  onBack: () => hideShield(),
  onLimit: () => submit('exits'),
  onIncident: () => save(),
});
guard.restore({ exits: S.exits, incidents: S.incidents });
function showShield(exits, max, initial) {
  let sh = $('#shield');
  if (!sh) { sh = document.createElement('div'); sh.id = 'shield'; document.body.append(sh); }
  const left = Math.max(0, max - exits);
  sh.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="sht">
    <h2 id="sht">${initial ? L('Torna a la pantalla completa', 'Vuelve a la pantalla completa') : L('Has sortit de l’examen', 'Has salido del examen')}</h2>
    ${initial ? `<p>${L('L’examen només es pot fer a pantalla completa.', 'El examen solo se puede hacer a pantalla completa.')}</p>`
      : `<p>${L(`Sortida <b>${exits} de ${max}</b> registrada amb l’hora.`, `Salida <b>${exits} de ${max}</b> registrada con la hora.`)} ${left ? `<b>${left === 1 ? L('Avís: si tornes a sortir, l’examen es bloquejarà i s’enviarà.', 'Aviso: si vuelves a salir, el examen se bloqueará y se enviará.') : L(`Si surts ${left} vegades més, l’examen es bloquejarà i s’enviarà.`, `Si sales ${left} veces más, el examen se bloqueará y se enviará.`)}</b>` : ''}</p>`}
    <p class="muted">${L('El temps continua corrent.', 'El tiempo sigue corriendo.')}</p>
    <button class="btn big" data-back-exam>${L('Torna a l’examen', 'Volver al examen')}</button></div>`;
  sh.hidden = false; document.body.classList.add('shielded');
  $('[data-back-exam]', sh).onclick = async () => { await guard.enterFullscreen(); window.focus(); setTimeout(() => guard.check(), 150); };
}
function hideShield() { const sh = $('#shield'); if (sh) sh.hidden = true; document.body.classList.remove('shielded'); }

/* ---------------------------------------------------------------- arrencada */
if (!$('#ruler') && document.body) { const r = document.createElement('div'); r.id = 'ruler'; r.setAttribute('aria-hidden', 'true'); document.body.append(r); }
if (S.submitted) S.screen = 'sent';
render();
if ((S.screen === 'exam' || S.screen === 'review') && S.token && !S.submitted) {
  guard.setMax(S.maxExits);
  guard.start();
  beatLoop();
  if (S.pending || remaining() <= 0) submit(S.pending ? S.reason : 'time');
}
window.__exam = { get state() { return S; }, guard, submit };
