/**
 * Dashboard de la pestanya «Alumnes» i INFORME de la prova en PDF.
 * - Nota global RA2 = 80 % examen cardiovascular + 20 % examen del sistema limfàtic.
 * - Les notes del cardiovascular són a la pestanya «Cardiovascular» (correu · nota), que s'omple amb
 *   «Importar notes de l'examen cardiovascular» des del full de seguiment d'AP-3L.
 * No conté cap resposta: els conceptes es descriuen amb la pestanya «Clau» i els enunciats (Textos.gs).
 */
var SEGUIMENT_ID = '1zVNvOZE_EYTSmTJ4DXBDnvIZethwcmnOlKyULXJSEM0';   // ANATOMIA HUMANA AP-3L — SEGUIMENT ALUMNAT
var W_CARDIO = 0.8, W_LIMFA = 0.2;
var EXNAME = { e1: '1 · Test', e2: '2 · Vertader o fals', e3: '3 · Relaciona', e4: '4 · Troncs i conductes', e5: '5 · Gangli limfàtic', e6: '6 · Ganglis de cap i coll', e7: '7 · Preguntes obertes', e8: '8 · Cas pràctic' };
var EXMAX = { e1: 1, e2: 1, e3: 0.8, e4: 1.2, e5: 1.2, e6: 1.2, e7: 2, e8: 1.6 };
var TOPICS = {
  'Formació de la limfa i capil·lars limfàtics': ['e1q1', 'e1q2', 'e2a', 'e2b', 'e2c', 'e7q1'],
  'Circulació de la limfa (flux i vàlvules)': ['e1q3', 'e5n2'],
  'Troncs, cisterna del quil i conductes terminals': ['e1q4', 'e1q5', 'e1q6', 'e2d', 'e4n1', 'e4n2', 'e4n3', 'e4n4', 'e4n5', 'e4n6', 'e4n7', 'e4n8'],
  'Anatomia del gangli limfàtic': ['e2h', 'e5n1', 'e5n3', 'e5n4', 'e5n5', 'e5n6', 'e5n7', 'e5n8'],
  'Grups ganglionars i territoris de drenatge': ['e2g', 'e3g1', 'e3g2', 'e3g3', 'e3g4', 'e3g5', 'e3g6', 'e3g7', 'e3g8'],
  'Ganglis de cap i coll': ['e6n1', 'e6n2', 'e6n3', 'e6n4', 'e6n5', 'e6n6', 'e6n7', 'e6n8'],
  'Òrgans limfoides: tim, melsa i MALT': ['e1q7', 'e1q8', 'e1q9', 'e1q10', 'e2e', 'e2f', 'e2i', 'e7q2'],
  'Metàstasi, gangli sentinella i drenatge de la mama': ['e2j', 'e8a', 'e8b', 'e8c', 'e8d'],
};

/* ================================================================== dades */
function cardioMap_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.cardio), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
    if (r[0]) out[String(r[0]).trim().toLowerCase()] = r[1] === '' || r[1] === null ? '' : Number(String(r[1]).replace(',', '.'));
  });
  return out;
}
/** Copia les notes de l'examen cardiovascular des del full de seguiment (pestanya «Notes exàmens»). */
function importarCardio(silent) {
  var src = SpreadsheetApp.openById(SEGUIMENT_ID).getSheetByName('Notes exàmens');
  var vals = src.getDataRange().getValues(), head = vals.shift().map(function (h) { return String(h).toLowerCase(); });
  var ce = head.indexOf('correu electrònic'), cx = head.indexOf('examen'), cn = head.indexOf('nota');
  var rows = vals.filter(function (r) { return r[ce] && /cardio/i.test(String(r[cx])); }).map(function (r) { return [String(r[ce]).trim().toLowerCase(), r[cn] === '' ? '' : Number(String(r[cn]).replace(',', '.'))]; });
  var sh = sheet_(SH.cardio);
  sh.clear(); sh.getRange(1, 1, 1, 3).setValues([['correu', 'nota examen cardiovascular (0–10)', 'origen']]);
  if (rows.length) sh.getRange(2, 1, rows.length, 2).setValues(rows);
  sh.getRange(2, 3).setValue('Full de seguiment AP-3L · Notes exàmens · importat ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'));
  dashboardSafe_();
  if (silent !== true) SpreadsheetApp.getActive().toast(rows.length + ' notes del cardiovascular importades');
  return rows.length;
}
function conceptOf_(k) {
  var t = (typeof TEXTOS !== 'undefined' && TEXTOS.items[k.id]) || {}, n = k.ex.slice(1);
  if (k.type === 'label') return 'Ex. ' + n + ' · núm. ' + k.id.replace(/^e\dn/, '') + ': ' + k.solution;
  if (k.id === 'e8b') return 'Ex. 8b · ' + k.solution;
  if (k.type === 'match') return 'Ex. 3 · ' + (t.text || k.id) + ' → ' + k.solution;
  if (k.type === 'order') return 'Ex. 8d · recorregut de les cèl·lules tumorals fins a la sang';
  if (k.type === 'open') return 'Ex. 7.' + k.id.slice(-1) + ' · ' + (k.id === 'e7q1' ? 'com es forma la limfa' : 'òrgans limfoides primaris i secundaris');
  var txt = String(t.text || k.id); if (txt.length > 95) txt = txt.slice(0, 92) + '…';
  return 'Ex. ' + n + (k.type === 'vf' ? ' (V/F)' : '') + ' · ' + txt;
}
function answerText_(k, a) {
  var t = (typeof TEXTOS !== 'undefined' && TEXTOS.items[k.id]) || {};
  if (a === '' || a === undefined || a === null) return '';
  if (k.type === 'choice') return ((t.options || {})[a] || a);
  if (k.type === 'match') return (((TEXTOS.ex.e3 || {}).targets || {})[a] || a);
  if (k.type === 'vf') return a;
  return String(a).slice(0, 60);
}
function ratio_(it) { return it.max ? Math.max(0, Math.min(1, it.pts / it.max)) : 0; }
function median_(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function mean_(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
function sd_(a) { if (a.length < 2) return 0; var m = mean_(a); return Math.sqrt(mean_(a.map(function (x) { return (x - m) * (x - m); }))); }

/** Recull totes les dades de la prova: alumnes, notes, cardiovascular, estadística per ítem, exercici i tema. */
function collect_() {
  var key = keyRows_(), K = {}; key.forEach(function (k) { K[k.id] = k; });
  var cardio = cardioMap_(), grades = {};
  rows_(SH.grades, GRADE_HEAD.length).forEach(function (r) {
    if (!r[0]) return;
    var items = []; try { items = JSON.parse(r[15] || '[]'); } catch (x) { items = []; }
    grades[String(r[0]).toLowerCase()] = { total: Number(r[10]) || 0, ex: r.slice(2, 10).map(Number), pending: Number(r[11]) || 0, items: items };
  });
  var roster = rows_(SH.roster, 3).filter(function (r) { return r[0]; });
  var known = roster.map(function (r) { return String(r[0]).toLowerCase(); });
  Object.keys(grades).forEach(function (e) { if (known.indexOf(e) < 0) { roster.push([e, '(fora de la llista)', '']); known.push(e); } });
  var students = roster.map(function (r) {
    var email = String(r[0]).trim().toLowerCase(), g = grades[email], c = cardio[email];
    var s = { email: email, surname: r[1], name: r[2], g: g || null, cardio: c === undefined ? '' : c };
    s.limfa = g ? g.total : '';
    s.ra2 = (g && c !== '' && c !== undefined && !isNaN(c)) ? round2_(W_CARDIO * c + W_LIMFA * g.total) : '';
    s.state = !g ? 'No presentat' : g.pending ? 'Pendent de revisar (' + g.pending + ')' : 'Corregit';
    if (g && s.ra2 === '') s.state += c === '' || c === undefined ? ' · sense nota cardiovascular' : '';
    if (g) {
      var ok = 0, bad = 0, blank = 0, failed = [], worst = null;
      g.items.forEach(function (it) {
        if (it.st === 'blank') { blank++; failed.push(it.id); }
        else if (ratio_(it) >= 0.999) ok++;
        else if (it.st !== 'pending') { bad++; failed.push(it.id); }
      });
      EXS.forEach(function (e, i) { var p = (g.ex[i] || 0) / EXMAX[e]; if (worst === null || p < worst.p) worst = { e: e, p: p }; });
      s.ok = ok; s.bad = bad; s.blank = blank; s.failed = failed; s.worst = worst;
    }
    return s;
  });
  var done = students.filter(function (s) { return s.g; });
  // per ítem
  var items = key.map(function (k) {
    var rs = [], wrong = {}, blanks = 0;
    done.forEach(function (s) {
      var it = s.g.items.filter(function (x) { return x.id === k.id; })[0]; if (!it) return;
      if (it.st === 'pending' && k.type === 'open') return;   // obertes sense puntuar: no compten
      rs.push(ratio_(it));
      if (it.st === 'blank') blanks++;
      else if (ratio_(it) < 0.999 && k.type !== 'open') { var w = k.type === 'order' ? 'ordre incorrecte' : k.type === 'label' ? (it.norm || String(it.a).toLowerCase()) : answerText_(k, it.a); if (w) wrong[w] = (wrong[w] || 0) + 1; }
    });
    var top = Object.keys(wrong).sort(function (a, b) { return wrong[b] - wrong[a]; })[0];
    return { id: k.id, ex: k.ex, type: k.type, concept: conceptOf_(k), n: rs.length, rate: rs.length ? mean_(rs) : null, blanks: blanks, topWrong: top ? top + ' (' + wrong[top] + ')' : '' };
  });
  var byEx = EXS.map(function (e, i) {
    var v = done.map(function (s) { return s.g.ex[i] || 0; });
    return { e: e, name: EXNAME[e], max: EXMAX[e], avg: mean_(v), pct: v.length ? mean_(v) / EXMAX[e] : 0 };
  });
  var IT = {}; items.forEach(function (it) { IT[it.id] = it; });
  var topics = Object.keys(TOPICS).map(function (t) {
    var r = TOPICS[t].map(function (id) { return IT[id]; }).filter(function (x) { return x && x.rate !== null; });
    return { name: t, rate: r.length ? mean_(r.map(function (x) { return x.rate; })) : null, n: r.length };
  }).filter(function (t) { return t.rate !== null; });
  var L = done.map(function (s) { return s.limfa; }), C = students.filter(function (s) { return s.cardio !== '' && !isNaN(s.cardio); }).map(function (s) { return s.cardio; });
  var R = students.filter(function (s) { return s.ra2 !== ''; }).map(function (s) { return s.ra2; });
  return {
    students: students, done: done, items: items, byEx: byEx, topics: topics, K: K,
    stats: {
      enrolled: students.length, presented: done.length, pending: done.filter(function (s) { return s.g.pending; }).length,
      mean: mean_(L), median: median_(L), sd: sd_(L), max: L.length ? Math.max.apply(null, L) : 0, min: L.length ? Math.min.apply(null, L) : 0,
      pass: L.filter(function (x) { return x >= 5; }).length, cardioMean: mean_(C), ra2Mean: mean_(R), ra2Pass: R.filter(function (x) { return x >= 5; }).length, ra2N: R.length,
      bands: [[0, 5], [5, 7], [7, 9], [9, 10.01]].map(function (b) { return L.filter(function (x) { return x >= b[0] && x < b[1]; }).length; }),
    },
  };
}

/* ================================================================== dashboard a la pestanya Alumnes */
var DASH_HEAD = ['Nota examen limfàtic (20 %)', 'Nota examen cardiovascular (80 %)', 'NOTA GLOBAL RA2', 'Estat', 'Encerts', 'Errors', 'En blanc', 'Exercici més fluix', 'Conceptes fallats'];
function dashboard_() {
  var D = collect_(), sh = sheet_(SH.roster), n = D.students.length;
  var rows = D.students.map(function (s) {
    var failed = (s.failed || []).map(function (id) { return D.K[id] ? conceptOf_(D.K[id]).replace(/^Ex\. /, '') : id; });
    return [s.limfa === '' ? 'NP' : s.limfa, s.cardio === '' ? 'NP' : s.cardio, s.ra2 === '' ? '—' : s.ra2, s.state,
      s.g ? s.ok : '', s.g ? s.bad : '', s.g ? s.blank : '', s.g && s.worst ? EXNAME[s.worst.e] + ' (' + Math.round(s.worst.p * 100) + ' %)' : '',
      failed.length ? failed.slice(0, 8).join(' · ') + (failed.length > 8 ? ' · (+' + (failed.length - 8) + ')' : '') : (s.g ? 'Cap' : '')];
  });
  // les tres primeres columnes (correu · cognoms · nom) són la llista que fa servir el servidor: no es toquen
  var existing = rows_(SH.roster, 3).filter(function (r) { return r[0]; }).length;
  for (var i = existing; i < n; i++) { var s = D.students[i]; sh.getRange(i + 2, 1, 1, 3).setValues([[s.email, s.surname, s.name]]); }
  sh.getRange(1, 4, n + 40, 9).clearContent();
  sh.getRange(1, 1, 1, 3 + DASH_HEAD.length).setValues([['correu', 'cognoms', 'nom'].concat(DASH_HEAD)]);
  if (n) sh.getRange(2, 4, n, DASH_HEAD.length).setValues(rows);
  try {
    var hdr = sh.getRange(1, 1, 1, 12);
    hdr.setFontWeight('bold').setBackground('#1d6b57').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
    sh.setFrozenRows(1); sh.setRowHeight(1, 46);
    if (n) {
      sh.getRange(2, 4, n, 3).setNumberFormat('0.00').setHorizontalAlignment('center');
      sh.getRange(2, 6, n, 1).setFontWeight('bold');
      sh.getRange(2, 12, n, 1).setWrap(true).setFontSize(9);
      var bg = D.students.map(function (s) { var f = s.ra2 !== '' && s.ra2 < 5, l = s.limfa !== '' && s.limfa < 5; return Array(12).fill(!s.g ? '#f1f3f6' : f || l ? '#fde7e5' : '#ffffff'); });
      sh.getRange(2, 1, n, 12).setBackgrounds(bg);
    }
    [230, 150, 120, 110, 120, 110, 170, 70, 70, 70, 190, 420].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  } catch (x) { console.error(x); }
  writeStatsBox_(sh, D);
  ensureButton_(sh, D);
  return D;
}
function pct_(x) { return Math.round(x * 100) + ' %'; }
function writeStatsBox_(sh, D) {
  var S = D.stats, col = 14, box = [
    ['ESTADÍSTICA DE LA CLASSE', ''],
    ['Alumnes de la llista', S.enrolled],
    ['Han fet l’examen', S.presented],
    ['No presentats', S.enrolled - S.presented],
    ['Pendents de revisar', S.pending],
    ['Mitjana examen limfàtic', round2_(S.mean)],
    ['Mediana', round2_(S.median)],
    ['Desviació típica', round2_(S.sd)],
    ['Nota màxima · mínima', S.presented ? fmt_(S.max) + ' · ' + fmt_(S.min) : '—'],
    ['Aprovats examen limfàtic', S.presented ? S.pass + ' de ' + S.presented + ' (' + pct_(S.pass / S.presented) + ')' : '—'],
    ['Mitjana examen cardiovascular', round2_(S.cardioMean)],
    ['Mitjana NOTA GLOBAL RA2', round2_(S.ra2Mean)],
    ['Aprovats RA2', S.ra2N ? S.ra2Pass + ' de ' + S.ra2N + ' (' + pct_(S.ra2Pass / S.ra2N) + ')' : '—'],
    ['', ''],
    ['MITJANA PER EXERCICI', '% d’encert'],
  ].concat(D.byEx.map(function (b) { return [b.name + ' (' + fmt_(round2_(b.avg)) + ' / ' + fmt_(b.max) + ')', S.presented ? pct_(b.pct) : '—']; }))
    .concat([['', ''], ['CONCEPTES MÉS FALLATS', '% d’encert']])
    .concat(D.items.filter(function (i) { return i.rate !== null; }).sort(function (a, b) { return a.rate - b.rate; }).slice(0, 6).map(function (i) { return [i.concept, pct_(i.rate)]; }));
  sh.getRange(1, col, 60, 2).clearContent();
  sh.getRange(1, col, box.length, 2).setValues(box);
  try {
    sh.setColumnWidth(col - 1, 24); sh.setColumnWidth(col, 330); sh.setColumnWidth(col + 1, 130);
    sh.getRange(1, col, box.length, 2).setBackground('#eef7f2').setWrap(true).setVerticalAlignment('middle');
    [1, 15, 25].forEach(function (r) { sh.getRange(r, col, 1, 2).setFontWeight('bold').setBackground('#1d6b57').setFontColor('#ffffff'); });
    sh.getRange(2, col + 1, box.length - 1, 1).setHorizontalAlignment('center').setFontWeight('bold');
  } catch (x) { console.error(x); }
}
function ensureButton_(sh, D) {
  try {
    var imgs = sh.getImages ? sh.getImages() : [];
    var has = imgs.some(function (im) { return im.getAltTextTitle && im.getAltTextTitle() === 'INFORME'; });
    if (has) return;
    var img = sh.insertImage('https://rvs78.github.io/anatomia-examen/img/boto-informe.png', 14, 33);
    img.assignScript('informe'); img.setAltTextTitle('INFORME');
  } catch (x) { console.error('botó: ' + x); }
}
function actualitzarDashboard() {
  var D = dashboard_();
  SpreadsheetApp.getActive().toast('Dashboard actualitzat: ' + D.stats.presented + ' exàmens, ' + D.stats.pending + ' pendents de revisar');
}

/* ================================================================== INFORME en PDF */
function informe() {
  var D = dashboard_();
  var ui = null; try { ui = SpreadsheetApp.getUi(); } catch (x) { ui = null; }
  if (D.stats.pending && ui) {
    var r = ui.alert('Informe', D.stats.pending + ' alumnes tenen ítems pendents de revisar. Si generes ara l’informe, aquests ítems no compten.\n\nVols generar-lo igualment?', ui.ButtonSet.YES_NO);
    if (r !== ui.Button.YES) return '';
  }
  var res = makeReport_(D);
  if (ui) ui.showModelessDialog(HtmlService.createHtmlOutput('<div style="font:15px Arial;padding:8px"><p><b>Informe creat</b> a la mateixa carpeta que aquesta Full:</p><p><a href="' + res.url + '" target="_blank">' + esc_(res.name) + '</a></p><p style="color:#555">També el pots tornar a generar quan canviïs alguna nota.</p></div>').setWidth(460).setHeight(190), 'Informe de la prova');
  return JSON.stringify(res);
}
function panelReport() { return JSON.stringify(makeReport_(dashboard_())); }

function makeReport_(D) {
  var html = reportHtml_(D);
  var tz = Session.getScriptTimeZone(), name = 'Informe · Prova El sistema limfàtic · AP-3L · ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH.mm') + '.pdf';
  var pdf = Utilities.newBlob(html, 'text/html', 'informe.html').getAs('application/pdf').setName(name);
  var folder = null;
  try { var p = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId()).getParents(); if (p.hasNext()) folder = p.next(); } catch (x) { folder = null; }
  var file = folder ? folder.createFile(pdf) : DriveApp.createFile(pdf);
  return { name: name, url: file.getUrl() };
}
function bar_(p, color) {
  var w = Math.max(0, Math.min(100, Math.round(p * 100)));
  return '<table class="bar"><tr><td style="width:' + w + '%;background:' + (color || '#1d6b57') + '"></td><td style="width:' + (100 - w) + '%"></td></tr></table>';
}
function lvl_(p) { return p >= 0.85 ? '#1d6b57' : p >= 0.6 ? '#b48628' : '#c72f68'; }
function reportHtml_(D) {
  var S = D.stats, tz = Session.getScriptTimeZone(), now = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
  var rated = D.items.filter(function (i) { return i.rate !== null; });
  var worst = rated.slice().sort(function (a, b) { return a.rate - b.rate; }).slice(0, 10);
  var best = rated.filter(function (i) { return i.rate >= 0.85; }).sort(function (a, b) { return b.rate - a.rate; });
  var hardEx = D.byEx.slice().sort(function (a, b) { return a.pct - b.pct; });
  var weakTopics = D.topics.slice().sort(function (a, b) { return a.rate - b.rate; });
  var labelConf = rated.filter(function (i) { return (i.type === 'label' || i.type === 'vf' || i.type === 'choice') && i.topWrong && i.rate < 0.7; }).sort(function (a, b) { return a.rate - b.rate; }).slice(0, 8);
  var blanksTop = rated.filter(function (i) { return i.blanks >= Math.max(2, Math.ceil(S.presented * 0.25)); }).sort(function (a, b) { return b.blanks - a.blanks; }).slice(0, 6);
  var h = [];
  h.push('<html><head><meta charset="utf-8"><style>' +
    '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Arial,Helvetica,sans-serif;color:#161b2e;font-size:10pt;margin:0}' +
    'h1{font-size:19pt;margin:0 0 2pt;color:#1b4d3e}h2{font-size:13pt;color:#1b4d3e;border-bottom:2px solid #1b4d3e;padding-bottom:2pt;margin:16pt 0 6pt}' +
    '.sub{color:#4a5068;font-size:9.5pt}table{border-collapse:collapse;width:100%}th,td{padding:3pt 5pt;border-bottom:1px solid #d5dbe6;text-align:left;vertical-align:top;font-size:10pt}th.r,td.r{white-space:nowrap}' +
    'th{background:#eef7f2;font-size:9pt}td.r,th.r{text-align:right}.kpi td{border:1px solid #cfe6d9;text-align:center;padding:6pt}.kpi b{font-size:15pt;color:#1b4d3e;display:block}' +
    'table.bar{width:100%;height:9pt;border:1px solid #d5dbe6}table.bar td{padding:0;border:0;height:9pt}.small,.small td,td.small{font-size:8.5pt}.bad{color:#b3261e;font-weight:bold}.note{background:#fff8e6;border-left:4px solid #b48628;padding:6pt 8pt}' +
    '</style></head><body>');
  h.push('<h1>Informe de la prova · El sistema limfàtic</h1><div class="sub">MO1 Anatomia humana · CFGS Anatomia Patològica i Citodiagnòstic · Grup AP-3L · Prova del 09/12/2026 · Informe generat el ' + now + '</div>');
  if (S.pending) h.push('<p class="note">Hi ha ' + S.pending + ' alumnes amb ítems pendents de revisar: aquests ítems no compten en les estadístiques fins que es puntuïn.</p>');
  h.push('<h2>1. Resum general</h2><table class="kpi"><tr>' +
    '<td><b>' + S.presented + ' / ' + S.enrolled + '</b>presentats</td><td><b>' + fmt_(round2_(S.mean)) + '</b>mitjana (limfàtic)</td><td><b>' + fmt_(round2_(S.median)) + '</b>mediana</td>' +
    '<td><b>' + (S.presented ? pct_(S.pass / S.presented) : '—') + '</b>aprovats (' + S.pass + ')</td><td><b>' + fmt_(round2_(S.ra2Mean)) + '</b>mitjana global RA2</td></tr></table>');
  h.push('<p class="small">Desviació típica ' + fmt_(round2_(S.sd)) + ' · nota màxima ' + fmt_(S.max) + ' · mínima ' + fmt_(S.min) + ' · mitjana de l’examen cardiovascular ' + fmt_(round2_(S.cardioMean)) +
    ' · aprovats RA2: ' + S.ra2Pass + ' de ' + S.ra2N + '. La nota global RA2 és el 80 % de l’examen cardiovascular i el 20 % d’aquesta prova.</p>');
  var bandNames = ['Suspès (0–4,99)', 'Aprovat (5–6,99)', 'Notable (7–8,99)', 'Excel·lent (9–10)'];
  h.push('<table><tr><th>Distribució de notes (examen limfàtic)</th><th class="r">Alumnes</th><th style="width:45%"></th></tr>' + S.bands.map(function (b, i) {
    return '<tr><td>' + bandNames[i] + '</td><td class="r">' + b + '</td><td>' + bar_(S.presented ? b / S.presented : 0, ['#c72f68', '#b48628', '#2e8587', '#1d6b57'][i]) + '</td></tr>';
  }).join('') + '</table>');
  h.push('<h2>2. Resultats per exercici</h2><table><tr><th>Exercici</th><th class="r">Mitjana</th><th class="r">% encert</th><th style="width:40%"></th></tr>' + D.byEx.map(function (b) {
    return '<tr><td>' + b.name + '</td><td class="r">' + fmt_(round2_(b.avg)) + ' / ' + fmt_(b.max) + '</td><td class="r">' + pct_(b.pct) + '</td><td>' + bar_(b.pct, lvl_(b.pct)) + '</td></tr>';
  }).join('') + '</table>');
  h.push('<h2>3. Resultats per tema de la presentació</h2><table><tr><th>Tema</th><th class="r">% encert</th><th style="width:40%"></th></tr>' + D.topics.map(function (t) {
    return '<tr><td>' + t.name + '</td><td class="r">' + pct_(t.rate) + '</td><td>' + bar_(t.rate, lvl_(t.rate)) + '</td></tr>';
  }).join('') + '</table>');
  h.push('<h2>4. Conceptes més fallats</h2><table><tr><th>Concepte</th><th class="r">% encert</th><th>Resposta errònia més repetida</th></tr>' + worst.map(function (i) {
    return '<tr><td>' + esc_(i.concept) + '</td><td class="r ' + (i.rate < 0.5 ? 'bad' : '') + '">' + pct_(i.rate) + '</td><td class="small">' + esc_(i.topWrong || '—') + (i.blanks ? ' · en blanc: ' + i.blanks : '') + '</td></tr>';
  }).join('') + '</table>');
  h.push('<h2>5. El més après</h2>' + (best.length ? '<table><tr><th>Concepte</th><th class="r">% encert</th></tr>' + best.slice(0, 14).map(function (i) {
    return '<tr><td>' + esc_(i.concept) + '</td><td class="r">' + pct_(i.rate) + '</td></tr>';
  }).join('') + '</table>' : '<p>Cap concepte arriba al 85 % d’encert.</p>'));
  h.push('<h2>6. Dificultats detectades</h2><ul>');
  hardEx.slice(0, 3).forEach(function (b) { if (b.pct < 0.7) h.push('<li><b>' + b.name + '</b>: ' + pct_(b.pct) + ' d’encert de mitjana.</li>'); });
  labelConf.forEach(function (i) { h.push('<li>' + esc_(i.concept) + ': resposta errònia més freqüent «' + esc_(i.topWrong) + '».</li>'); });
  blanksTop.forEach(function (i) { h.push('<li>' + esc_(i.concept) + ': ' + i.blanks + ' alumnes l’han deixat en blanc.</li>'); });
  if (h[h.length - 1] === '<h2>6. Dificultats detectades</h2><ul>') h.push('<li>No s’ha detectat cap dificultat destacada.</li>');
  h.push('</ul>');
  h.push('<h2>7. Què convé repassar</h2><ol>' + weakTopics.filter(function (t) { return t.rate < 0.75; }).map(function (t) {
    var its = TOPICS[t.name].map(function (id) { return D.items.filter(function (x) { return x.id === id; })[0]; }).filter(function (x) { return x && x.rate !== null && x.rate < 0.6; });
    return '<li><b>' + t.name + '</b> (' + pct_(t.rate) + ' d’encert)' + (its.length ? '<br><span class="small">' + its.slice(0, 5).map(function (x) { return esc_(x.concept); }).join(' · ') + '</span>' : '') + '</li>';
  }).join('') + '</ol>');
  if (!weakTopics.some(function (t) { return t.rate < 0.75; })) h.push('<p>Tots els temes superen el 75 % d’encert.</p>');
  h.push('<h2>8. Llistat general</h2><table class="small"><tr><th>Alumne</th>' + EXS.map(function (e, i) { return '<th class="r">E' + (i + 1) + '</th>'; }).join('') +
    '<th class="r">Limfàtic</th><th class="r">Cardio</th><th class="r">RA2</th><th>Estat</th></tr>' + D.students.map(function (s) {
      var g = s.g;
      return '<tr><td>' + esc_(s.surname + (s.name ? ', ' + s.name : '')) + '</td>' + EXS.map(function (e, i) { return '<td class="r">' + (g ? fmt_(g.ex[i]) : '') + '</td>'; }).join('') +
        '<td class="r ' + (g && s.limfa < 5 ? 'bad' : '') + '"><b>' + (g ? fmt_(s.limfa) : 'NP') + '</b></td><td class="r">' + (s.cardio === '' ? 'NP' : fmt_(s.cardio)) + '</td>' +
        '<td class="r ' + (s.ra2 !== '' && s.ra2 < 5 ? 'bad' : '') + '"><b>' + (s.ra2 === '' ? '—' : fmt_(s.ra2)) + '</b></td><td>' + esc_(s.state) + '</td></tr>';
    }).join('') + '</table>');
  h.push('<p class="small" style="margin-top:12pt;color:#4a5068">E1 Test (1) · E2 V/F (1) · E3 Relaciona (0,8) · E4 Troncs (1,2) · E5 Gangli (1,2) · E6 Cap i coll (1,2) · E7 Obertes (2) · E8 Cas pràctic (1,6). Rubén Vallejo Sáez · ISVH.</p>');
  h.push('</body></html>');
  return h.join('');
}
