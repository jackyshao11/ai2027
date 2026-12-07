// 极简 Node 适配器：把 edge-functions 原样跑在普通服务器上（Node 18+，无需任何依赖）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FN_ROOT = process.env.FN_ROOT || path.join(__dirname, '..', 'jianli', 'edge-functions');
const PORT = Number(process.env.PORT || 8781);

const ROUTES = {
  '/api/health': 'api/health.js',
  '/api/verify/id': 'api/verify/id.js',
  '/api/verify/company': 'api/verify/company.js',
  '/api/sms/send': 'api/sms/send.js',
  '/api/sms/verify': 'api/sms/verify.js',
};

const cache = new Map();
async function load(rel) {
  if (!cache.has(rel)) cache.set(rel, await import(pathToFileURL(path.join(FN_ROOT, rel)).href));
  return cache.get(rel);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const key = url.pathname.replace(/\/+$/, '') || url.pathname;
  const rel = ROUTES[key];
  if (!rel) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"ok":false,"error":"not_found"}'); }

  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;

    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: (req.method === 'GET' || req.method === 'HEAD') ? undefined : body,
    });

    const mod = await load(rel);
    const out = await mod.default({ request, env: process.env });
    const buf = Buffer.from(await out.arrayBuffer());
    const headers = {};
    out.headers.forEach((v, k) => { headers[k] = v; });
    res.writeHead(out.status, headers);
    res.end(buf);
  } catch (e) {
    console.error('[api]', url.pathname, e);
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'server_error' }));
  }
});

server.listen(PORT, '127.0.0.1', () => console.log('api on 127.0.0.1:' + PORT));
