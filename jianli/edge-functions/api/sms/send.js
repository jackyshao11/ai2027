import { json, readJson, hmacHex, clientIp, rateLimit } from '../../_lib/util.js';
import { cfgFromEnv, sendSms } from '../../_lib/aliyun.js';

function b64url(s) {
  return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export default async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return json({ ok: true });
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const body = await readJson(request);
  const phone = String(body.phone || '').replace(/\D/g, '').slice(0, 11);
  if (!/^1[3-9]\d{9}$/.test(phone)) return json({ ok: false, error: '手机号格式不正确' }, 400);

  const ip = clientIp(request);
  if (!rateLimit('sms:' + ip, 10, 3600e3) || !rateLimit('sms:' + phone, 5, 3600e3)) {
    return json({ ok: false, error: '发送太频繁，请稍后再试' }, 429);
  }

  const cfg = cfgFromEnv(env || {});
  const secret = env.AUTH_SECRET || 'dev-secret-change-me';
  const real = cfg.ready && cfg.signName && cfg.templateCode;
  const code = real ? String(Math.floor(100000 + Math.random() * 900000)) : '888888';

  if (real) {
    const r = await sendSms(phone, code, cfg);
    if (!r.ok) return json({ ok: false, error: '短信发送失败：' + (r.message || r.code) }, 502);
  }

  const payload = JSON.stringify({ phone, code, exp: Date.now() + 10 * 60 * 1000 });
  const sig = await hmacHex(secret, payload);
  return json({ ok: true, token: b64url(payload) + '.' + sig, mock: !real, ttl: 600, ...(real ? {} : { devCode: '888888' }) });
}
