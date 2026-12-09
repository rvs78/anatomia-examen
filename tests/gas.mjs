// Simulador mínim de Google Apps Script per provar el servidor amb Node (Full de càlcul en memòria).
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

class Range {
  constructor(sh, r, c, nr = 1, nc = 1) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.sh.cell(this.r + i, this.c + j))); }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) { v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x))); return this; }
  setValue(x) { return this.setValues([[x]]); }
  setFormula(f) { this.sh.set(this.r, this.c, f); this.sh.formulas[`${this.r},${this.c}`] = f; return this; }
  setDataValidation() { return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) { const row = this.sh.rows[this.r - 1 + i]; if (row && row.length >= this.c + j) row[this.c - 1 + j] = ''; } return this; }
  getRow() { return this.r; } getColumn() { return this.c; } getSheet() { return this.sh; }
}
const fmtProxy = r => new Proxy(r, { get: (t, k) => (k in t ? t[k] : () => fmtProxy(t)) });
class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.formulas = {}; }
  getName() { return this.name; }
  cell(r, c) { const v = this.rows[r - 1]?.[c - 1]; return v === undefined || v === null ? '' : v; }
  set(r, c, x) { while (this.rows.length < r) this.rows.push([]); this.rows[r - 1][c - 1] = x; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => r.length)); }
  appendRow(a) { this.rows.push([...a]); }
  deleteRow(r) { this.rows.splice(r - 1, 1); }
  clear() { this.rows = []; this.formulas = {}; }
  getRange(r, c, nr, nc) { return fmtProxy(new Range(this, r, c, nr, nc)); }
  setFrozenRows() {} setRowHeight() {} setColumnWidth() {}
  getImages() { return this.images || []; }
  insertImage(url) { const im = { url, alt: '', assignScript(f) { this.fn = f; return this; }, setAltTextTitle(a) { this.alt = a; return this; }, getAltTextTitle() { return this.alt; } }; (this.images ||= []).push(im); return im; }
  getDataRange() { return new Range(this, 1, 1, this.rows.length, Math.max(1, this.getLastColumn())); }
}

export function makeGas({ root = new URL('..', import.meta.url) } = {}) {
  const real = existsSync(new URL('apps-script/Clau.gs', root));
  const files = ['apps-script/Match.gs', 'apps-script/Textos.gs', 'apps-script/Code.gs', 'apps-script/Informe.gs', ...(real ? ['apps-script/Clau.gs'] : [])];
  const sheets = new Map(), mails = [], reports = [];
  const ss = {
    getId: () => 'full-proves',
    getSheetByName: n => sheets.get(n) || null,
    insertSheet: n => { const s = new Sheet(n); sheets.set(n, s); return s; },
    toast: () => {},
  };
  const ctx = {
    SpreadsheetApp: { openById: () => { throw new Error('sense accés en proves'); }, getActiveSpreadsheet: () => ss, getActive: () => ss, getUi: () => ({ alert: () => {} }), newDataValidation: () => ({ requireValueInList() { return this; }, build() { return {}; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => randomUUID(), formatDate: d => new Date(d).toISOString(),
      newBlob: (html) => ({ html, getAs() { return { html, setName(n) { this.name = n; return this; } }; } }) },
    Session: { getScriptTimeZone: () => 'Europe/Madrid' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    DriveApp: { createFile: f => { reports.push(f); return { getUrl: () => 'drive://fake' }; },
      getFileById: () => ({ getParents: () => ({ hasNext: () => true, next: () => ({ createFile: f => { reports.push(f); return { getUrl: () => 'drive://folder/informe' }; } }) }) }) },
    MailApp: { sendEmail: m => mails.push(m) },
    console, Date, JSON, Math, String, Number, Array, Object, RegExp, isNaN,
  };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
  ctx.configurar();
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  const setCfg = (k, v) => { const sh = sheets.get('Config'); const r = sh.rows.find(x => x[0] === k); if (r) r[1] = v; else sh.rows.push([k, v]); };
  const key = () => Object.fromEntries(ctx.keyRows_().map(k => [k.id, k]));
  const grades = email => { const sh = sheets.get('Notes'); const r = sh.rows.find(x => String(x[0]).toLowerCase() === email); if (!r) return null; const ex = r.slice(2, 10).map(Number); return { ex, total: Math.min(10, Math.round(ex.reduce((a, b) => a + b, 0) * 100) / 100), pending: r[11], state: r[12], items: JSON.parse(r[15] || '[]') }; };
  return { ctx, sheets, post, setCfg, key, grades, mails, reports, real };
}
