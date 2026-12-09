/**
 * Examen en línia · El sistema limfàtic · MO1 Anatomia humana · AP-3L · servidor (Apps Script lligat a la Full).
 * - La pàgina (GitHub Pages) envia POST amb text pla: { action: 'start' | 'beat' | 'submit', ... }.
 * - La clau és a la pestanya «Clau» i no surt mai cap a l'alumne. L'alumne no veu cap nota.
 * - Correcció automàtica en enviar; el professor revisa i puntua les obertes al «Panell de correcció».
 * - Desplegament: Implementar → Aplicació web → Executar com: jo · Qui hi té accés: qualsevol usuari.
 * Autor: Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat
 */

var SH = {
  config: 'Config', roster: 'Alumnes', cardio: 'Cardiovascular', nese: 'NESE', key: 'Clau', syn: 'Sinònims', live: 'En curs',
  answers: 'Respostes', grades: 'Notes', open: 'Obertes', adj: 'Ajustos', review: 'Revisió etiquetes',
};
var LIVE_HEAD = ['token', 'correu', 'alumne', 'idioma', 'inici', 'fi prevista', 'darrer contacte', 'respostes', 'sortides', 'estat', 'equip', 'desat'];
var ANS_HEAD = ['correu', 'alumne', 'idioma', 'inici', 'enviament', 'durada (min)', 'tipus d’enviament', 'sortides', 'incidències', 'adaptacions', 'dispositiu', 'respostes (JSON)'];
var EXS = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'];
var GRADE_HEAD = ['correu', 'alumne', 'Ex1 Test', 'Ex2 V/F', 'Ex3 Relaciona', 'Ex4 Troncs', 'Ex5 Gangli', 'Ex6 Cap i coll', 'Ex7 Obertes', 'Ex8 Cas', 'NOTA', 'pendents', 'estat', 'enviament', 'publicada', 'detall (JSON)'];
var OPEN_HEAD = ['correu', 'alumne', 'pregunta', 'resposta', 'punts (0–1)', 'criteris', 'comentari'];
var ADJ_HEAD = ['correu', 'ítem', 'punts', 'comentari', 'data'];
var SYN_HEAD = ['ítem', 'resposta (normalitzada)', 'decisió', 'exemple', 'data'];
var REV_HEAD = ['ítem', 'solució', 'resposta (normalitzada)', 'exemple', 'alumnes', 'estat automàtic', 'decisió'];
var KEY_HEAD = ['id', 'exercici', 'tipus', 'correcta', 'punts', 'resta per error', 'acceptades', 'paraules clau', 'prohibides', 'solució'];
var GRACE_MS = 2 * 60 * 1000;

/* ================================================================== entrada web */
function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var lock = LockService.getScriptLock();
    lock.waitLock(28000);
    try {
      if (body.action === 'start') out = start_(body);
      else if (body.action === 'beat') out = beat_(body);
      else if (body.action === 'submit') out = submit_(body);
      else out = { ok: false, error: 'action' };
    } finally { lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, error: 'server', detail: String(err && err.message || err) };
  }
  out.now = Date.now();
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, open: config_().open, now: Date.now() })).setMimeType(ContentService.MimeType.JSON);
}

/* ================================================================== alumne */
function start_(b) {
  var cfg = config_();
  var email = String(b.email || '').trim().toLowerCase();
  var name = clean_(b.name, 80), surname = clean_(b.surname, 120), sid = String(b.sid || '').slice(0, 64);
  var re = new RegExp('^[a-z0-9._%+-]+@' + cfg.domain.replace(/\./g, '\\.') + '$', 'i');
  if (!re.test(email)) return { ok: false, error: 'email' };
  if (!name || !surname) return { ok: false, error: 'name' };
  if (cfg.code && String(b.code || '').trim().toUpperCase() !== cfg.code.toUpperCase()) return { ok: false, error: 'code' };
  if (cfg.roster && sheet_(SH.roster).getLastRow() > 1 && !findRow_(SH.roster, 1, email)) return { ok: false, error: 'roster' };
  if (findRow_(SH.answers, 1, email)) return { ok: false, error: 'done' };

  var live = sheet_(SH.live), row = findRow_(SH.live, 2, email);
  if (row) {
    var v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
    if (v[9] === 'enviat') return { ok: false, error: 'done' };
    if (v[10] && v[10] !== sid) return { ok: false, error: 'busy' }; // un altre equip: el professor buida «equip» per autoritzar-ho
    live.getRange(row, 7).setValue(new Date());
    if (!v[10]) live.getRange(row, 11).setValue(sid);
    var saved = {}; try { saved = JSON.parse(v[11] || '{}'); } catch (x) { saved = {}; }
    return { ok: true, token: v[0], startAt: new Date(v[4]).getTime(), deadline: new Date(v[5]).getTime(), resumed: true, answers: saved, maxExits: cfg.maxExits, warnMin: cfg.warnMin, extra: extraFor_(email) };
  }
  if (!cfg.open) return { ok: false, error: 'closed' };
  var extra = extraFor_(email), now = Date.now(), deadline = now + (cfg.minutes + extra) * 60000, token = Utilities.getUuid();
  live.appendRow([token, email, surname + ', ' + name, b.lang === 'es' ? 'es' : 'ca', new Date(now), new Date(deadline), new Date(now), 0, 0, 'en curs', sid, '{}']);
  return { ok: true, token: token, startAt: now, deadline: deadline, resumed: false, answers: {}, maxExits: cfg.maxExits, warnMin: cfg.warnMin, extra: extra };
}

function beat_(b) {
  var row = findRow_(SH.live, 1, String(b.token || ''));
  if (!row) return { ok: false, error: 'token' };
  var live = sheet_(SH.live), v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
  if (v[9] !== 'enviat') {
    var ans = sanitize_(b.answers);
    live.getRange(row, 7, 1, 3).setValues([[new Date(), countAnswers_(ans), exitsOf_(b.incidents)]]);
    live.getRange(row, 12).setValue(JSON.stringify(ans));
  }
  return { ok: true, deadline: new Date(v[5]).getTime(), submitted: v[9] === 'enviat', open: config_().open };
}

function submit_(b) {
  var row = findRow_(SH.live, 1, String(b.token || ''));
  if (!row) return { ok: false, error: 'token' };
  var live = sheet_(SH.live), v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
  if (v[9] === 'enviat') return { ok: true, already: true };
  var email = v[1];
  if (findRow_(SH.answers, 1, email)) { live.getRange(row, 10).setValue('enviat'); return { ok: true, already: true }; }
  var ans = sanitize_(b.answers), inc = Array.isArray(b.incidents) ? b.incidents : [];
  var now = Date.now(), start = new Date(v[4]).getTime(), late = now > new Date(v[5]).getTime() + GRACE_MS;
  var reason = reasonLabel_(b.reason) + (late ? ' (fora de termini)' : '');
  sheet_(SH.answers).appendRow([email, v[2], v[3], new Date(start), new Date(now), Math.round((now - start) / 600) / 100, reason,
    exitsOf_(inc), summarizeIncidents_(inc), String(b.a11y || '').slice(0, 300), JSON.stringify(b.device || {}).slice(0, 300), JSON.stringify(ans)]);
  live.getRange(row, 7, 1, 4).setValues([[new Date(), countAnswers_(ans), exitsOf_(inc), 'enviat']]);
  live.getRange(row, 12).setValue(JSON.stringify(ans));
  var op = sheet_(SH.open);
  keyRows_().filter(function (k) { return k.type === 'open'; }).forEach(function (k) {
    if (!findRow2_(SH.open, email, k.id)) op.appendRow([email, v[2], k.id, String(ans[k.id] || ''), '', '', '']);
  });
  recalc_(email);
  return { ok: true };
}

/* ================================================================== correcció */
/** Corregeix les respostes d'un alumne. Funció pura: rep la clau, els sinònims, els ajustos i les obertes. */
function grade_(ans, key, syn, adj, open) {
  var items = [], ex = {};
  EXS.forEach(function (e) { ex[e] = 0; });
  var pending = 0;
  key.forEach(function (k) {
    var a = ans[k.id], st = 'blank', pts = 0, norm = '';
    var has = a !== undefined && a !== null && String(a).trim() !== '';
    if (k.type === 'choice' || k.type === 'match') {
      if (has) { st = String(a).toLowerCase() === k.answer.toLowerCase() ? 'ok' : 'wrong'; pts = st === 'ok' ? k.points : 0; }
    } else if (k.type === 'vf') {
      if (has) { st = String(a).toUpperCase() === k.answer.toUpperCase() ? 'ok' : 'wrong'; pts = st === 'ok' ? k.points : -k.penalty; }
    } else if (k.type === 'label') {
      var m = matchLabel_(a, k, synFor_(syn, k.id));
      st = m.status; norm = m.norm; pts = st === 'ok' ? k.points : 0;
      if (st === 'pending') pending++;
    } else if (k.type === 'order') {
      var want = k.answer.split(','), got = has ? String(a).split(',') : [];
      var good = want.filter(function (w, i) { return got[i] === w; }).length;
      pts = has ? round2_(good * k.points / want.length) : 0;
      st = !has ? 'blank' : good === want.length ? 'ok' : good ? 'partial' : 'wrong';
    } else if (k.type === 'open') {
      var o = open[k.id];
      if (o && o.pts !== '' && o.pts !== null && o.pts !== undefined && !isNaN(Number(o.pts))) { pts = Math.max(0, Math.min(k.points, Number(o.pts))); st = 'graded'; }
      else { st = has ? 'pending' : 'blank'; pts = 0; if (has) pending++; }
    }
    var auto = pts;
    if (adj[k.id] !== undefined && adj[k.id] !== '' && !isNaN(Number(adj[k.id].pts))) {
      pts = Number(adj[k.id].pts);
      if (st === 'pending') pending--;
      st = 'ajust';
    }
    ex[k.ex] = (ex[k.ex] || 0) + pts;
    items.push({ id: k.id, ex: k.ex, a: has ? a : '', st: st, pts: round2_(pts), auto: round2_(auto), norm: norm, max: k.points });
  });
  EXS.forEach(function (e) { ex[e] = Math.max(0, round2_(ex[e])); });
  var total = Math.min(10, round2_(EXS.reduce(function (s, e) { return s + ex[e]; }, 0)));
  return { ex: ex, total: total, pending: pending, items: items };
}

function recalc_(email) {
  var row = findRow_(SH.answers, 1, email);
  if (!row) return null;
  var rec = sheet_(SH.answers).getRange(row, 1, 1, ANS_HEAD.length).getValues()[0];
  var ans = {}; try { ans = JSON.parse(rec[11] || '{}'); } catch (x) { ans = {}; }
  var g = grade_(ans, keyRows_(), synonyms_(), adjFor_(email), openFor_(email));
  var sh = sheet_(SH.grades), r = findRow_(SH.grades, 1, email) || (sh.appendRow([email]), sh.getLastRow());
  var pub = sh.getRange(r, 15).getValue();
  sh.getRange(r, 1, 1, GRADE_HEAD.length).setValues([[email, rec[1]].concat(EXS.map(function (e) { return g.ex[e]; }))
    .concat([g.total, g.pending, g.pending ? 'pendent de revisar' : 'corregit', rec[6], pub || '', JSON.stringify(g.items)])]);
  return g;   // la NOTA s'escriu com a valor (una fórmula amb comes dona #ERROR! a les Fulls en català/castellà)
}
function recalcAll_() {
  var sh = sheet_(SH.answers), last = sh.getLastRow(), n = 0;
  if (last < 2) return 0;
  sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { if (r[0]) { recalc_(r[0]); n++; } });
  return n;
}

/* ================================================================== dades de la Full */
function sheet_(name) { var ss = SpreadsheetApp.getActiveSpreadsheet(); return ss.getSheetByName(name) || ss.insertSheet(name); }
function rows_(name, width) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, width || sh.getLastColumn() || 1).getValues();
}
function findRow_(name, col, value) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last < 2) return 0;
  var vals = sh.getRange(2, col, last - 1, 1).getValues(), want = String(value).trim().toLowerCase();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]).trim().toLowerCase() === want) return i + 2;
  return 0;
}
function findRow2_(name, email, id) {
  var r = rows_(name, 3);
  for (var i = 0; i < r.length; i++) if (String(r[i][0]).toLowerCase() === email && String(r[i][OPEN_HEAD.indexOf('pregunta')]) === id) return i + 2;
  return 0;
}
function config_() {
  var vals = sheet_(SH.config).getDataRange().getValues(), c = {};
  vals.forEach(function (r) { c[String(r[0]).trim()] = r[1]; });
  var yes = function (x) { return x === true || String(x).toUpperCase() === 'SI' || String(x).toUpperCase() === 'SÍ'; };
  return {
    open: yes(c['obert']), code: String(c['codi'] || '').trim(), minutes: Number(c['minuts']) || 50,
    maxExits: Number(c['sortides màximes']) || 2, warnMin: Number(c['avís (minuts abans)']) || 5,
    domain: String(c['domini'] || 'isvh.cat').trim(), roster: c['només alumnes de la llista'] === undefined ? true : yes(c['només alumnes de la llista']),
  };
}
function keyRows_() {
  return rows_(SH.key, KEY_HEAD.length).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]).trim(), ex: String(r[1]).trim(), type: String(r[2]).trim(), answer: String(r[3]).trim(), points: Number(r[4]) || 0,
      penalty: Number(r[5]) || 0, accept: String(r[6] || ''), keys: String(r[7] || ''), forbid: String(r[8] || ''), solution: String(r[9] || '') };
  });
}
function synonyms_() {
  var out = {};
  rows_(SH.syn, 3).forEach(function (r) {
    var id = String(r[0]).trim(); if (!id) return;
    out[id] = out[id] || { ok: [], no: [] };
    var d = String(r[2]).toUpperCase();
    if (d.indexOf('ACCEPT') === 0) out[id].ok.push(String(r[1]).trim()); else if (d.indexOf('REBUTJ') === 0) out[id].no.push(String(r[1]).trim());
  });
  return out;
}
function synFor_(syn, id) { return syn[id] || { ok: [], no: [] }; }
function adjFor_(email) {
  var out = {};
  rows_(SH.adj, 4).forEach(function (r) { if (String(r[0]).toLowerCase() === email && r[1] && r[2] !== '') out[String(r[1]).trim()] = { pts: r[2], note: r[3] }; });
  return out;
}
function openFor_(email) {
  var out = {};
  rows_(SH.open, OPEN_HEAD.length).forEach(function (r) { if (String(r[0]).toLowerCase() === email) out[String(r[2])] = { pts: r[4], crit: r[5], note: r[6], text: r[3] }; });
  return out;
}
function extraFor_(email) {
  var row = findRow_(SH.nese, 1, email);
  return row ? Number(sheet_(SH.nese).getRange(row, 2).getValue()) || 0 : 0;
}

/* ================================================================== utilitats */
function clean_(s, n) { return String(s || '').trim().replace(/\s+/g, ' ').slice(0, n); }
function round2_(x) { return Math.round(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100; }
function sanitize_(a) {
  var out = {};
  if (!a || typeof a !== 'object') return out;
  Object.keys(a).slice(0, 200).forEach(function (k) { if (/^e\d[a-z0-9]{1,6}$/.test(k)) out[k] = String(a[k] == null ? '' : a[k]).slice(0, 1500); });
  return out;
}
function countAnswers_(a) { return Object.keys(a).filter(function (k) { return String(a[k]).trim() !== ''; }).length; }
function exitsOf_(inc) { return (Array.isArray(inc) ? inc : []).filter(function (i) { return i && i.exit; }).length; }
function summarizeIncidents_(inc) {
  return (Array.isArray(inc) ? inc : []).slice(0, 40).map(function (i) {
    var t = new Date(i.t || 0), p = function (x) { return ('0' + x).slice(-2); };
    return p(t.getHours()) + ':' + p(t.getMinutes()) + ':' + p(t.getSeconds()) + ' ' + i.type + (i.ms ? ' ' + Math.round(i.ms / 1000) + ' s' : '');
  }).join(' · ').slice(0, 45000);
}
function reasonLabel_(r) {
  return r === 'time' ? 'temps esgotat' : r === 'exits' ? 'bloquejat per sortides de pantalla' : r === 'closed' ? 'tancat pel professor' : 'manual';
}

/* ================================================================== menú i panell del professor */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Examen')
    .addItem('Obrir l’examen', 'obrirExamen')
    .addItem('Tancar l’examen', 'tancarExamen')
    .addItem('Qui falta per enviar', 'quiFalta')
    .addSeparator()
    .addItem('Panell de correcció', 'panell')
    .addItem('Actualitzar «Revisió etiquetes»', 'actualitzarRevisio')
    .addItem('Recalcular totes les notes', 'recalcularTot')
    .addSeparator()
    .addItem('Actualitzar el dashboard (pestanya Alumnes)', 'actualitzarDashboard')
    .addItem('Importar notes de l’examen cardiovascular', 'importarCardio')
    .addItem('INFORME de la prova (PDF)', 'informe')
    .addSeparator()
    .addItem('Enviar les notes per correu', 'publicarNotes')
    .addItem('Exportar resultats (JSON a Drive)', 'exportarJSON')
    .addSeparator()
    .addItem('Preparar la Full (primera vegada)', 'configurar')
    .addToUi();
}
function setConfig_(k, v) {
  var sh = sheet_(SH.config), vals = sh.getDataRange().getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]).trim() === k) { sh.getRange(i + 1, 2).setValue(v); return; }
  sh.appendRow([k, v]);
}
function obrirExamen() { setConfig_('obert', 'SI'); SpreadsheetApp.getActive().toast('Examen OBERT'); }
function tancarExamen() { setConfig_('obert', 'NO'); SpreadsheetApp.getActive().toast('Examen TANCAT: ningú més pot començar'); }
function quiFalta() {
  var live = rows_(SH.live, LIVE_HEAD.length).filter(function (r) { return r[9] !== 'enviat'; });
  var started = rows_(SH.live, 2).map(function (r) { return String(r[1]).toLowerCase(); });
  var never = rows_(SH.roster, 3).filter(function (r) { return r[0] && started.indexOf(String(r[0]).toLowerCase()) < 0; });
  var tz = Session.getScriptTimeZone();
  var txt = (live.length ? 'Han començat i no han enviat (' + live.length + '):\n' + live.map(function (r) {
    return '· ' + r[2] + ' · respostes ' + r[7] + ' · sortides ' + r[8] + ' · darrer contacte ' + Utilities.formatDate(new Date(r[6]), tz, 'HH:mm:ss');
  }).join('\n') : 'Tots els que han començat ja han enviat.') +
    (never.length ? '\n\nNo han començat (' + never.length + '):\n' + never.map(function (r) { return '· ' + r[1] + ', ' + r[2]; }).join('\n') : '');
  SpreadsheetApp.getUi().alert(txt);
}
function recalcularTot() { var n = recalcAll_(); actualitzarRevisio(true); dashboardSafe_(); SpreadsheetApp.getActive().toast(n + ' notes recalculades'); }

/** Agrupa les etiquetes pendents (i les incorrectes repetides) perquè el professor decideixi un cop per a tothom. */
function actualitzarRevisio(silent) {
  var key = {}; keyRows_().forEach(function (k) { key[k.id] = k; });
  var syn = synonyms_(), groups = {};
  rows_(SH.grades, GRADE_HEAD.length).forEach(function (r) {
    var items = []; try { items = JSON.parse(r[15] || '[]'); } catch (x) { items = []; }
    items.forEach(function (it) {
      if (!key[it.id] || key[it.id].type !== 'label' || !it.norm || it.st === 'ok' || it.st === 'blank' || it.st === 'ajust') return;
      var s = synFor_(syn, it.id); if (s.ok.indexOf(it.norm) >= 0 || s.no.indexOf(it.norm) >= 0) return;
      var g = groups[it.id + '|' + it.norm] = groups[it.id + '|' + it.norm] || { id: it.id, norm: it.norm, ex: it.a, n: 0, st: it.st };
      g.n++; if (it.st === 'pending') g.st = 'pending';
    });
  });
  var list = Object.keys(groups).map(function (k) { return groups[k]; })
    .sort(function (a, b) { return (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || a.id.localeCompare(b.id) || b.n - a.n; });
  var sh = sheet_(SH.review);
  sh.clear(); sh.appendRow(REV_HEAD);
  if (list.length) sh.getRange(2, 1, list.length, REV_HEAD.length).setValues(list.map(function (g) {
    return [g.id, key[g.id].solution, g.norm, g.ex, g.n, g.st === 'pending' ? 'pendent' : 'incorrecta', ''];
  }));
  if (list.length && SpreadsheetApp.newDataValidation) {
    sh.getRange(2, 7, list.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['ACCEPTAR', 'REBUTJAR'], true).build());
  }
  if (silent !== true) SpreadsheetApp.getActive().toast(list.length + ' respostes per revisar');
  return list;
}
/** Decisió del professor sobre una resposta d'etiqueta: s'aplica a tots els alumnes. */
function decideLabel_(id, norm, decision, example) {
  var sh = sheet_(SH.syn), r = rows_(SH.syn, 3);
  for (var i = 0; i < r.length; i++) if (String(r[i][0]) === id && String(r[i][1]) === norm) { sh.getRange(i + 2, 3, 1, 3).setValues([[decision, example || '', new Date()]]); return; }
  sh.appendRow([id, norm, decision, example || '', new Date()]);
}

/** Edicions directes a la Full: la nota es recalcula sola. */
function onEdit(e) {
  try {
    var sh = e.range.getSheet(), name = sh.getName(), row = e.range.getRow(), col = e.range.getColumn();
    if (row < 2) return;
    if (name === SH.open || name === SH.adj) {
      var email = String(sh.getRange(row, 1).getValue()).toLowerCase();
      if (email) { recalc_(email); dashboardSafe_(); }
    } else if (name === SH.review && col === 7) {
      var v = sh.getRange(row, 1, 1, REV_HEAD.length).getValues()[0];
      if (v[6] === 'ACCEPTAR' || v[6] === 'REBUTJAR') { decideLabel_(String(v[0]), String(v[2]), v[6], String(v[3])); recalcAll_(); dashboardSafe_(); }
    } else if (name === SH.syn || name === SH.key) {
      recalcAll_(); dashboardSafe_();
    } else if (name === SH.grades && col >= 3 && col <= 10) {   // canvi a mà d'un exercici: es refà la NOTA de la fila
      var ex = sh.getRange(row, 3, 1, 8).getValues()[0];
      sh.getRange(row, 11).setValue(Math.min(10, round2_(ex.reduce(function (a, x) { return a + (Number(x) || 0); }, 0))));
      dashboardSafe_();
    } else if (name === SH.cardio) {
      dashboardSafe_();
    }
  } catch (err) { console.error(err); }
}
function dashboardSafe_() { try { dashboard_(); } catch (err) { console.error(err); } }

function panell() {
  var html = HtmlService.createHtmlOutputFromFile('Panell').setWidth(1280).setHeight(860);
  SpreadsheetApp.getUi().showModelessDialog(html, 'Panell de correcció · Sistema limfàtic');
}
/** Dades per al panell (només s'hi arriba des de la Full: cal ser-ne editor). */
function panelData() {
  var key = keyRows_(), grades = {};
  rows_(SH.grades, GRADE_HEAD.length).forEach(function (r) {
    if (!r[0]) return;
    var items = []; try { items = JSON.parse(r[15] || '[]'); } catch (x) { items = []; }
    grades[String(r[0]).toLowerCase()] = { name: r[1], ex: r.slice(2, 10), total: r[10], pending: r[11], state: r[12], how: r[13], published: r[14] ? String(r[14]) : '', items: items };
  });
  var students = rows_(SH.answers, ANS_HEAD.length).filter(function (r) { return r[0]; }).map(function (r) {
    var email = String(r[0]).toLowerCase();
    return { email: email, name: r[1], lang: r[2], minutes: r[5], how: r[6], exits: r[7], incidents: r[8], a11y: r[9], g: grades[email] || null, open: openFor_(email), adj: adjFor_(email) };
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
  return JSON.stringify({ key: key, texts: typeof TEXTOS !== 'undefined' ? TEXTOS : {}, rubrics: typeof RUBRIQUES !== 'undefined' ? RUBRIQUES : {}, students: students, review: actualitzarRevisio(true) });
}
function panelSetOpen(email, id, pts, crit, note) {
  email = String(email).toLowerCase();
  var r = findRow2_(SH.open, email, id), sh = sheet_(SH.open);
  if (!r) { sh.appendRow([email, '', id, '', '', '', '']); r = sh.getLastRow(); }
  sh.getRange(r, 5, 1, 3).setValues([[pts === null || pts === '' ? '' : Number(pts), String(crit || ''), String(note || '')]]);
  recalc_(email); dashboardSafe_();
  return panelData();
}
function panelSetAdjust(email, id, pts, note) {
  email = String(email).toLowerCase();
  var sh = sheet_(SH.adj), r = rows_(SH.adj, 2), found = 0;
  for (var i = 0; i < r.length; i++) if (String(r[i][0]).toLowerCase() === email && String(r[i][1]) === id) { found = i + 2; break; }
  if (pts === null || pts === '') { if (found) sh.deleteRow(found); }
  else if (found) sh.getRange(found, 3, 1, 3).setValues([[Number(pts), String(note || ''), new Date()]]);
  else sh.appendRow([email, id, Number(pts), String(note || ''), new Date()]);
  recalc_(email); dashboardSafe_();
  return panelData();
}
function panelDecide(id, norm, decision, example) {
  decideLabel_(id, norm, decision, example);
  recalcAll_(); dashboardSafe_();
  return panelData();
}
function panelPublish(onlyNew) { var n = publish_(onlyNew !== false); return JSON.stringify({ sent: n }); }
function panelExport() { return exportarJSON(true); }

/* ================================================================== notes per correu i exportació */
function publish_(onlyNew) {
  var sh = sheet_(SH.grades), vals = rows_(SH.grades, GRADE_HEAD.length), n = 0;
  var names = ['Test', 'Vertader o fals', 'Relaciona', 'Etiquetes: troncs', 'Etiquetes: gangli', 'Etiquetes: cap i coll', 'Preguntes obertes', 'Cas pràctic'];
  var max = [1, 1, 0.8, 1.2, 1.2, 1.2, 2, 1.6];
  vals.forEach(function (r, i) {
    if (!r[0] || Number(r[11]) > 0) return;          // amb ítems pendents no s'envia
    if (onlyNew && r[14]) return;
    var email = String(r[0]).toLowerCase(), op = openFor_(email);
    var total = Math.min(10, round2_(r.slice(2, 10).reduce(function (s, x) { return s + Number(x || 0); }, 0)));
    var rowsHtml = names.map(function (nm, j) { return '<tr><td>' + (j + 1) + '. ' + nm + '</td><td style="text-align:right">' + fmt_(r[2 + j]) + ' / ' + fmt_(max[j]) + '</td></tr>'; }).join('');
    var notes = ['e7q1', 'e7q2'].filter(function (q) { return op[q] && op[q].note; }).map(function (q, j) { return '<p><b>Pregunta 7.' + (q === 'e7q1' ? 1 : 2) + ':</b> ' + esc_(op[q].note) + '</p>'; }).join('');
    var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#161b2e"><p>Hola,</p><p>Aquesta és la teva nota de la prova <b>El sistema limfàtic</b> (MO1 Anatomia humana · AP-3L):</p>' +
      '<p style="font-size:22px"><b>' + fmt_(total) + ' / 10</b></p><table cellpadding="6" style="border-collapse:collapse;border:1px solid #d5dbe6">' + rowsHtml + '</table>' + notes +
      '<p>Si vols revisar l’examen, parla amb el professor.</p><p>Rubén Vallejo · ISVH</p></div>';
    MailApp.sendEmail({ to: email, subject: 'Nota · Prova El sistema limfàtic (MO1 · AP-3L)', htmlBody: html, name: 'Rubén Vallejo · ISVH' });
    sh.getRange(i + 2, 15).setValue(new Date()); n++;
  });
  return n;
}
function publicarNotes() {
  var ui = SpreadsheetApp.getUi();
  var pend = rows_(SH.grades, 12).filter(function (r) { return r[0] && Number(r[11]) > 0; }).length;
  var ok = ui.alert('Enviar les notes', 'S’enviarà un correu a cada alumne corregit que encara no l’ha rebut.' + (pend ? '\n\n' + pend + ' alumnes tenen ítems pendents i no rebran res fins que els revisis.' : '') + '\n\nVols continuar?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  ui.alert(publish_(true) + ' correus enviats.');
}
function exportarJSON(quiet) {
  var head = GRADE_HEAD, vals = rows_(SH.grades, head.length).map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; }); return o; });
  var data = { exam: 'El sistema limfàtic · MO1 · AP-3L', exported: new Date().toISOString(), grades: vals, open: rows_(SH.open, OPEN_HEAD.length), adjustments: rows_(SH.adj, ADJ_HEAD.length), synonyms: rows_(SH.syn, SYN_HEAD.length) };
  var name = 'examen-limfatic-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd-HHmm') + '.json';
  var file = DriveApp.createFile(name, JSON.stringify(data, null, 2), 'application/json');
  if (quiet === true) return JSON.stringify({ name: name, url: file.getUrl() });
  SpreadsheetApp.getUi().alert('Creat al teu Drive: ' + name + '\n' + file.getUrl());
}
function fmt_(x) { return (Math.round(Number(x || 0) * 100) / 100).toString().replace('.', ','); }
function esc_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/** Crea les pestanyes amb capçaleres i copia la clau des de Clau.gs (fitxer privat, no és al repositori). */
function configurar() {
  var cfg = sheet_(SH.config);
  if (cfg.getLastRow() === 0) cfg.getRange(1, 1, 9, 2).setValues([
    ['obert', 'NO'], ['codi', 'LIMFA'], ['minuts', 50], ['sortides màximes', 2], ['avís (minuts abans)', 5],
    ['domini', 'isvh.cat'], ['només alumnes de la llista', 'SI'], ['data', '09/12/2026'], ['nota', 'Canvia el codi abans de l’examen'],
  ]);
  var heads = [[SH.roster, ['correu', 'cognoms', 'nom']], [SH.nese, ['correu', 'minuts extra']], [SH.live, LIVE_HEAD], [SH.answers, ANS_HEAD],
    [SH.grades, GRADE_HEAD], [SH.open, OPEN_HEAD], [SH.adj, ADJ_HEAD], [SH.syn, SYN_HEAD], [SH.review, REV_HEAD]];
  heads.forEach(function (h) { var s = sheet_(h[0]); if (s.getLastRow() === 0) s.appendRow(h[1]); });
  var ro = sheet_(SH.roster);
  if (ro.getLastRow() === 1 && typeof ALUMNES_INICIAL !== 'undefined' && ALUMNES_INICIAL.length) ro.getRange(2, 1, ALUMNES_INICIAL.length, 3).setValues(ALUMNES_INICIAL);
  var key = sheet_(SH.key);
  if (key.getLastRow() === 0) {
    key.appendRow(KEY_HEAD);
    if (typeof CLAU_INICIAL !== 'undefined') key.getRange(2, 1, CLAU_INICIAL.length, KEY_HEAD.length).setValues(CLAU_INICIAL);
  }
  SpreadsheetApp.getActive().toast('Full preparada');
}
