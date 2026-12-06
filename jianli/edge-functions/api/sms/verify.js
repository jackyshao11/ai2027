import { json, readJson, hmacHex, timingEqual, clientIp, rateLimit } from '../../_lib/util.js';

function unb64url(s) {
  s = s.replace(/-/g,'+').replace(/_/g,'/');
  return decodeURIComponent(escape(atob(s)));
}

export default async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return json({ ok: true });
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const body = await readJson(request);
  const phone = String(body.phone || '').replace(/\D/g, '').slice(0, 11);
  const code = String(body.code || '').replace(/\D/g, '').slice(0, 6);
  const token = String(body.token || '');

  if (!rateLimit('verify:' + clientIp(request) + ':' + phone, 10, 600e3)) {
    return json({ ok: false, error: '尝试次数过多，请稍后再试' }, 429);
  }
  const parts = token.split('.');
  if (parts.length !== 2) return json({ ok: false, error: '请先获取验证码' }, 400);

  const payload = unb64url(parts[0]);
  const secret = env.AUTH_SECRET || 'dev-secret-change-me';
  const sig = await hmacHex(secret, payload);
  if (!timingEqual(sig, parts[1])) return json({ ok: false, error: '验证码凭证无效' }, 400);

  let data;
  try { data = JSON.parse(payload); } catch (e) { return json({ ok: false, error: '验证码凭证无效' }, 400); }
  if (data.phone !== phone) return json({ ok: false, error: '手机号与验证码不匹配' }, 400);
  if (Date.now() > data.exp) return json({ ok: false, error: '验证码已过期，请重新获取' }, 400);
  if (String(data.code) !== code) return json({ ok: false, error: '验证码不正确' }, 400);

  return json({ ok: true });
}
