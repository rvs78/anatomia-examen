// Comunicació amb el servidor (Apps Script). POST amb text pla: no cal preflight CORS.
import { CONFIG } from './config.js?v=20261209b';

export const demo = () => !CONFIG.api;

export async function call(action, body, { timeout = 15000 } = {}) {
  if (demo()) return fakeServer(action, body);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(CONFIG.api, { method: 'POST', body: JSON.stringify({ action, ...body }), signal: ctl.signal, redirect: 'follow', cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Mode de demostració (sense servidor configurat): no corregeix ni desa res fora d'aquest navegador.
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: k => { try { localStorage.removeItem(k); } catch { /* */ } } };
function fakeServer(action, body) {
  const now = Date.now(), min = CONFIG.exam.minutes;
  if (action === 'start') {
    if (!new RegExp(`@${CONFIG.emailDomain.replace('.', '\\.')}$`, 'i').test(body.email || '')) return { ok: false, error: 'email', now };
    const prev = JSON.parse(ls.get('examen-limfa-demo') || 'null');
    if (prev && prev.email === body.email) return { ok: true, ...prev, resumed: true, answers: {}, maxExits: 2, warnMin: CONFIG.exam.warnMinutes, extra: 0, now };
    const d = { email: body.email, token: 'demo-' + now, startAt: now, deadline: now + min * 60000 };
    ls.set('examen-limfa-demo', JSON.stringify(d));
    return { ok: true, ...d, resumed: false, answers: {}, maxExits: 2, warnMin: CONFIG.exam.warnMinutes, extra: 0, now };
  }
  if (action === 'beat') return { ok: true, now, open: true };
  if (action === 'submit') { ls.del('examen-limfa-demo'); return { ok: true, now }; }
  return { ok: false, error: 'action', now };
}
