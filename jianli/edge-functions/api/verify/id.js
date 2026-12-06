import { json, readJson, clientIp, rateLimit } from '../../_lib/util.js';
import { cfgFromEnv, verifyId2 } from '../../_lib/aliyun.js';
import { idCardOk } from '../../_lib/checksum.js';

export default async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return json({ ok: true });
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const body = await readJson(request);
  const name = String(body.name || '').trim();
  const idNo = String(body.idNo || '').trim().toUpperCase();

  if (name.length < 2) return json({ ok: false, error: '请填写真实姓名' }, 400);
  if (!idCardOk(idNo)) return json({ ok: false, error: '身份证号格式或校验位不正确' }, 400);
  if (!rateLimit('vid:' + clientIp(request), 20, 3600e3)) return json({ ok: false, error: '请求太频繁' }, 429);

  const cfg = cfgFromEnv(env || {});
  if (!cfg.ready) {
    // 未配置密钥：仅本地校验位通过，标记为未接权威数据源
    return json({ ok: true, provider: 'local', verified: false, message: '仅通过校验位校验，未接权威数据源' });
  }

  const bizId = 'ID' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const r = await verifyId2(name, idNo, cfg, bizId);
  if (r.error) return json({ ok: false, error: '核验服务异常：' + r.error }, 502);
  return json({ ok: r.ok, provider: 'aliyun', verified: r.ok, bizCode: r.bizCode, message: r.message });
}
