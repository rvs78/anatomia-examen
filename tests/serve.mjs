// Servidor de proves: fitxers estàtics + /exec amb la lògica real de Code.gs (simulador). Ús: node tests/serve.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGas } from './gas.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = +process.argv[2] || 8791;
const g = makeGas();
g.setCfg('obert', 'SI');
for (const e of ['alumne.d@isvh.cat', 'alumne.m@isvh.cat', 'sortides.d@isvh.cat', 'sortides.m@isvh.cat', 'temps.d@isvh.cat', 'temps.m@isvh.cat', 'nese.d@isvh.cat', 'nese.m@isvh.cat']) g.sheets.get('Alumnes').appendRow([e, 'Prova', 'Alumne']);
g.sheets.get('NESE').appendRow(['nese.d@isvh.cat', 10]); g.sheets.get('NESE').appendRow(['nese.m@isvh.cat', 10]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
let offline = false;
const json = (res, o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__offline') { offline = url.searchParams.get('on') === '1'; return res.end('ok'); }
  if (url.pathname === '/__sheet') return json(res, Object.fromEntries([...g.sheets].map(([k, v]) => [k, v.rows])));
  if (url.pathname === '/__key') return json(res, g.key());
  if (url.pathname === '/__grades') return json(res, g.grades(url.searchParams.get('e')));
  if (url.pathname === '/__cfg') { g.setCfg(url.searchParams.get('k'), url.searchParams.get('v')); return res.end('ok'); }
  if (url.pathname === '/__deadline') { // escurça el temps d'un alumne (proves de l'avís i del temps esgotat)
    const live = g.sheets.get('En curs'), row = live.rows.find(r => r[1] === url.searchParams.get('e'));
    if (row) row[5] = new Date(Date.now() + Number(url.searchParams.get('ms')));
    return res.end('ok');
  }
  if (url.pathname === '/exec') {
    if (offline) { req.socket.destroy(); return; }
    let body = ''; req.on('data', c => body += c);
    req.on('end', () => json(res, g.post(JSON.parse(body || '{}'))));
    return;
  }
  const p = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try { const b = await readFile(p); res.setHeader('content-type', types[extname(p)] || 'application/octet-stream'); res.end(b); }
  catch { res.statusCode = 404; res.end('404'); }
}).listen(port, () => console.log(`http://localhost:${port}/?api=/exec`));
