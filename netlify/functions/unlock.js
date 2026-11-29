// RX-1978 电台 · 付费解锁接口（Netlify Function + Blobs）
// 作用：付过钱的设备，刷新页面就自动进入，不用再输任何码。
const { getStore } = require('@netlify/blobs');

const ADMIN_PW = process.env.ADMIN_PW || 'rx1978-admin-7Qm4Lk2P';
const DEFAULT_DAYS = 30;

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify(body)
  };
}

const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

exports.handler = async (event) => {
  let store;
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID || process.env.NETLIFY_BLOBS_SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN || process.env.NETLIFY_TOKEN;
  const opts = { name: 'rx1978-unlock', consistency: 'strong' };
  if (siteID && token) { opts.siteID = siteID; opts.token = token; }
  try {
    store = getStore(opts);
  } catch (e) {
    try { store = getStore('rx1978-unlock'); } catch (e2) {
      return json(500, { error: 'store_unavailable', detail: String(e2 && e2.message || e) });
    }
  }

  const q = event.queryStringParameters || {};

  try {
    if (event.httpMethod === 'GET') {
      const dev = norm(q.dev);
      if (!dev) return json(400, { error: 'missing_dev' });
      const rec = await store.get('paid:' + dev, { type: 'json' });
      const until = rec && rec.until ? rec.until : 0;
      return json(200, { dev, unlocked: until > Date.now(), until });
    }

    if (event.httpMethod !== 'POST') return json(405, { error: 'method' });

    let body = {};
    try { body = JSON.parse(event.body || '{}'); } catch (e) {}
    const action = String(body.action || 'claim');
    const dev = norm(body.dev);

    if (action === 'claim') {
      if (!dev) return json(400, { error: 'missing_dev' });
      const old = await store.get('claim:' + dev, { type: 'json' });
      const at = Date.now();
      await store.setJSON('claim:' + dev, {
        dev,
        at: (old && old.at) || at,
        last: at,
        note: String(body.note || '').slice(0, 200),
        times: ((old && old.times) || 0) + 1
      });
      return json(200, { ok: true, at });
    }

    const pw = String(body.pw || '');
    if (pw !== ADMIN_PW) return json(401, { error: 'bad_pw' });

    if (action === 'list') {
      const claims = (await store.list({ prefix: 'claim:' })).blobs.map((b) => b.key);
      const paidKeys = (await store.list({ prefix: 'paid:' })).blobs.map((b) => b.key);
      const claimRows = [];
      for (const k of claims) {
        const v = await store.get(k, { type: 'json' });
        if (v) claimRows.push(v);
      }
      const paidRows = [];
      for (const k of paidKeys) {
        const v = await store.get(k, { type: 'json' });
        if (v) paidRows.push({ dev: k.slice(5), until: v.until, grantedAt: v.grantedAt });
      }
      claimRows.sort((a, b) => (b.last || 0) - (a.last || 0));
      paidRows.sort((a, b) => (b.grantedAt || 0) - (a.grantedAt || 0));
      return json(200, { claims: claimRows, paid: paidRows, now: Date.now() });
    }

    if (action === 'grant') {
      if (!dev) return json(400, { error: 'missing_dev' });
      const days = Number(body.days) || DEFAULT_DAYS;
      const until = Date.now() + days * 86400000;
      await store.setJSON('paid:' + dev, { until, grantedAt: Date.now(), days });
      return json(200, { ok: true, dev, until });
    }

    if (action === 'revoke') {
      if (!dev) return json(400, { error: 'missing_dev' });
      await store.delete('paid:' + dev);
      await store.delete('claim:' + dev);
      return json(200, { ok: true, dev });
    }

    return json(400, { error: 'unknown_action' });
  } catch (e) {
    return json(500, { error: 'server_error', detail: String(e && e.message || e) });
  }
};
