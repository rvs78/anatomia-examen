/**
 * Correcció tolerant d'etiquetes (Apps Script V8 i Node). No conté cap resposta: les respostes vàlides
 * són a la pestanya «Clau» de la Full i a la pestanya «Sinònims».
 *
 * matchLabel_(resposta, item, sinònims) → { status: 'ok' | 'pending' | 'wrong' | 'blank', norm }
 *   item.accept : respostes completes vàlides (català, castellà, sinònims), separades per «|»
 *   item.keys   : grups de paraules clau separats per «;»; dins d'un grup, alternatives separades per «|».
 *                 Si hi són tots els grups, la resposta és bona encara que sigui incompleta.
 *   item.forbid : paraules que fan la resposta incorrecta (dret/esquerre, aferent/eferent, retro/pre…), separades per «|»
 *   sinònims    : { ok: [respostes normalitzades acceptades pel professor], no: [rebutjades] }
 *
 * Passos: 1) normalitzar (minúscules, sense accents, l·l, articles, plurals, paraules genèriques);
 * 2) decisions del professor; 3) paraules prohibides; 4) resposta completa amb tolerància d'ortografia;
 * 5) paraules clau (respostes incompletes); 6) si s'assembla a una resposta vàlida → pendent de revisió.
 */

var MATCH_STOP_ = ['el', 'la', 'els', 'les', 'l', 'lo', 'los', 'las', 'de', 'del', 'dels', 'd', 'i', 'y', 'e', 'a', 'al', 'als', 'en', 'un', 'una', 'uns', 'unes', 'o', 'que', 'amb', 'con', 'per', 'por'];
var MATCH_GENERIC_ = ['gangli', 'ganglio', 'ganglion', 'nodul', 'nodulo', 'limfatic', 'limfatica', 'linfatico', 'linfatica', 'vas', 'vaso', 'vasos', 'gangli', 'ganglis', 'tronc', 'tronco', 'conducte', 'conducto', 'zona', 'regio', 'region', 'grup', 'grupo', 'estructura', 'cadena'];

function normText_(s) {
  s = String(s == null ? '' : s).toLowerCase();
  s = s.replace(/ŀl/g, 'll').replace(/l\s*[·.•‧∙\-]\s*l/g, 'll');
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/ç/g, 'c').replace(/ñ/g, 'n');
  s = s.replace(/([a-z])-([a-z])/g, '$1$2');
  s = s.replace(/[^a-z0-9]+/g, ' ').trim();
  return s;
}
function stem_(t) {
  if (t.length > 4 && /es$/.test(t) && !/(ses|ces)$/.test(t)) t = t.slice(0, -2) + (/[aeiou]$/.test(t.slice(0, -2)) ? '' : 'e');
  if (t.length > 5 && /s$/.test(t)) t = t.slice(0, -1);
  return t;
}
/** Paraules significatives de la resposta (sense articles ni paraules genèriques) */
function tokens_(s, keepGeneric) {
  return normText_(s).split(' ').filter(function (t) { return t && MATCH_STOP_.indexOf(t) < 0 && !/^\d+$/.test(t); })
    .map(stem_).filter(function (t) { return keepGeneric || MATCH_GENERIC_.indexOf(t) < 0; });
}
function normKey_(s) { return tokens_(s, false).join(' '); }

function dist_(a, b) { // Damerau-Levenshtein (transposicions)
  var m = a.length, n = b.length, d = [], i, j;
  if (!m) return n; if (!n) return m;
  for (i = 0; i <= m; i++) { d[i] = [i]; }
  for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
    var c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
function tol_(len) { return len <= 3 ? 0 : len <= 6 ? 1 : 2; }
function near_(tok, alt) { // un mot de la resposta coincideix amb una alternativa (faltes o prefix llarg)
  alt = stem_(normText_(alt).replace(/ /g, ''));
  if (!alt) return false;
  if (tok === alt) return true;
  if (alt.length >= 6 && tok.length >= alt.length && tok.indexOf(alt) === 0) return true; // broncomediast… → broncomediastinic
  return dist_(tok, alt) <= tol_(alt.length);
}
function list_(s, sep) { return String(s || '').split(sep).map(function (x) { return x.trim(); }).filter(Boolean); }

function matchLabel_(answer, item, syn) {
  var raw = String(answer == null ? '' : answer).trim();
  var norm = normKey_(raw);
  if (!raw) return { status: 'blank', norm: '' };
  var all = tokens_(raw, true);
  if (!norm) norm = all.join(' ');
  syn = syn || { ok: [], no: [] };
  if ((syn.no || []).indexOf(norm) >= 0) return { status: 'wrong', norm: norm, why: 'professor' };
  if ((syn.ok || []).indexOf(norm) >= 0) return { status: 'ok', norm: norm, why: 'professor' };

  var groups = list_(item.keys, ';').map(function (g) { return list_(g, '|'); });
  var forbid = list_(item.forbid, '|');
  var keyAlts = [].concat.apply([], groups);
  // 3) paraula prohibida: el mot s'assembla més a la prohibida que a qualsevol paraula clau
  for (var i = 0; i < all.length; i++) {
    for (var f = 0; f < forbid.length; f++) {
      var fa = stem_(normText_(forbid[f]).replace(/ /g, ''));
      var df = dist_(all[i], fa);
      if (df > Math.min(1, tol_(fa.length)) && !(fa.length >= 6 && all[i].indexOf(fa) === 0)) continue;
      var dk = keyAlts.length ? Math.min.apply(null, keyAlts.map(function (k) { return dist_(all[i], stem_(normText_(k).replace(/ /g, ''))); })) : 99;
      if (df < dk) return { status: 'wrong', norm: norm, why: 'prohibida: ' + forbid[f] };
    }
  }
  // 4) resposta completa
  var acc = list_(item.accept, '|');
  for (var a = 0; a < acc.length; a++) {
    var ka = normKey_(acc[a]) || tokens_(acc[a], true).join(' ');
    if (ka && (norm === ka || dist_(norm.replace(/ /g, ''), ka.replace(/ /g, '')) <= tol_(ka.replace(/ /g, '').length))) return { status: 'ok', norm: norm, why: 'completa' };
  }
  // 5) paraules clau
  if (groups.length) {
    var hit = groups.map(function (g) { return all.some(function (t) { return g.some(function (alt) { return near_(t, alt); }); }); });
    var n = hit.filter(Boolean).length;
    if (n === groups.length) return { status: 'ok', norm: norm, why: 'paraula clau' };
    if (n > 0) return { status: 'pending', norm: norm, why: 'incompleta' };
  }
  // 6) semblança amb alguna resposta vàlida
  var best = 0;
  acc.forEach(function (x) {
    var k = (normKey_(x) || '').replace(/ /g, ''), r = norm.replace(/ /g, '');
    if (!k || !r) return;
    var sim = 1 - dist_(r, k) / Math.max(r.length, k.length);
    if (sim > best) best = sim;
  });
  return best >= 0.6 ? { status: 'pending', norm: norm, why: 'semblant' } : { status: 'wrong', norm: norm, why: 'diferent' };
}
