import { json, readJson, clientIp, rateLimit } from '../../_lib/util.js';
import { cfgFromEnv, verifyEnt2 } from '../../_lib/aliyun.js';
import { usccOk, idCardOk } from '../../_lib/checksum.js';

export default async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return json({ ok: true });
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const body = await readJson(request);
  const name = String(body.name || '').trim();
  const uscc = String(body.uscc || '').trim().toUpperCase();
  const legalId = String(body.legalId || '').trim().toUpperCase();

  if (name.length < 4) return json({ ok: false, error: '请填写营业执照上的企业全称' }, 400);
  if (!usccOk(uscc)) return json({ ok: false, error: '统一社会信用代码格式或校验位不正确' }, 400);
  if (legalId && !idCardOk(legalId)) return json({ ok: false, error: '经办人身份证号不正确' }, 400);
  if (!rateLimit('vco:' + clientIp(request), 20, 3600e3)) return json({ ok: false, error: '请求太频繁' }, 429);

  const cfg = cfgFromEnv(env || {});
  if (!cfg.ready) {
    return json({ ok: true, provider: 'local', verified: false, message: '仅通过校验位校验，未接工商数据源' });
  }

  const bizId = 'CO' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const userId = String(body.userId || 'u' + Math.random().toString(36).slice(2, 10)).slice(0, 32);
  const r = await verifyEnt2(name, uscc, cfg, bizId, userId);
  if (r.error) return json({ ok: false, error: '核验服务异常：' + r.error }, 502);
  return json({ ok: r.ok, provider: 'aliyun', verified: r.ok, bizCode: r.bizCode, message: r.message, bizStatus: r.status });
}
