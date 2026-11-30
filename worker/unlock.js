// RX-1978 电台 · 付费解锁后端（Cloudflare Worker + D1）
// 跟原来的 netlify/functions/unlock.js 完全同一套契约：
//   GET  /api/unlock?dev=XXXXXX            -> { dev, unlocked, until }
//   POST /api/unlock  {action:'claim',dev}  -> { ok:true, at }
//   POST /api/unlock  {action:'list',pw}    -> { claims:[], paid:[], now }
//   POST /api/unlock  {action:'grant',pw,dev,days}
//   POST /api/unlock  {action:'revoke',pw,dev}

const ALLOW = [
  'https://aigroup2027.com',
  'https://www.aigroup2027.com',
  'https://jackyshao11.github.io',
  'https://aigroup2027.netlify.app',
];

function cors(origin) {
  const ok = ALLOW.indexOf(origin) >= 0;
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOW[0],
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (status, body, origin) =>
  new Response(JSON.stringify(body), {
    status,
    headers: Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      cors(origin)
    ),
  });

const norm = (s) => String(s === undefined || s === null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });

    const url = new URL(req.url);
    const DB = env.DB;
    const ADMIN_PW = env.ADMIN_PW || 'rx1978-admin-7Qm4Lk2P';
    const DEFAULT_DAYS = 30;

    try {
      if (req.method === 'GET') {
        const dev = norm(url.searchParams.get('dev'));
        if (!dev) return json(400, { error: 'missing_dev' }, origin);
        const row = await DB.prepare('SELECT until FROM devices WHERE dev=?1').bind(dev).first();
        const until = row && row.until ? row.until : 0;
        return json(200, { dev, unlocked: until > Date.now(), until }, origin);
      }

      if (req.method !== 'POST') return json(405, { error: 'method' }, origin);

      let body = {};
      try { body = await req.json(); } catch (e) {}
      const action = String(body.action || 'claim');
      const dev = norm(body.dev);

      if (action === 'claim') {
        if (!dev) return json(400, { error: 'missing_dev' }, origin);
        const now = Date.now();
        await DB.prepare(
          'INSERT INTO claims (dev, at, last, note, times) VALUES (?1, ?2, ?3, ?4, 1) ' +
          'ON CONFLICT(dev) DO UPDATE SET last=?3, note=?4, times=claims.times+1'
        ).bind(dev, now, now, String(body.note || '').slice(0, 200)).run();
        return json(200, { ok: true, at: now }, origin);
      }

      if (String(body.pw || '') !== ADMIN_PW) return json(401, { error: 'bad_pw' }, origin);

      if (action === 'list') {
        const claims = (await DB.prepare('SELECT * FROM claims ORDER BY last DESC LIMIT 500').all()).results || [];
        const paid = (await DB.prepare('SELECT * FROM devices ORDER BY granted_at DESC LIMIT 500').all()).results || [];
        return json(200, { claims, paid, now: Date.now() }, origin);
      }

      if (action === 'grant') {
        if (!dev) return json(400, { error: 'missing_dev' }, origin);
        const days = Number(body.days) || DEFAULT_DAYS;
        const until = Date.now() + days * 86400000;
        await DB.prepare(
          'INSERT INTO devices (dev, until, days, granted_at) VALUES (?1, ?2, ?3, ?4) ' +
          'ON CONFLICT(dev) DO UPDATE SET until=?2, days=?3, granted_at=?4'
        ).bind(dev, until, days, Date.now()).run();
        return json(200, { ok: true, dev, until }, origin);
      }

      if (action === 'revoke') {
        if (!dev) return json(400, { error: 'missing_dev' }, origin);
        await DB.prepare('DELETE FROM devices WHERE dev=?1').bind(dev).run();
        await DB.prepare('DELETE FROM claims WHERE dev=?1').bind(dev).run();
        return json(200, { ok: true, dev }, origin);
      }

      return json(400, { error: 'unknown_action' }, origin);
    } catch (e) {
      return json(500, { error: 'server_error', detail: String((e && e.message) || e) }, origin);
    }
  },
};
