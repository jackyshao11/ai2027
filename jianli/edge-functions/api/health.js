import { json } from '../_lib/util.js';
import { cfgFromEnv } from '../_lib/aliyun.js';

export default function onRequest(context) {
  const cfg = cfgFromEnv(context.env || {});
  return json({
    ok: true,
    service: 'jianlikuaibao-auth',
    realNameApi: cfg.ready ? 'aliyun' : 'mock',
    sms: cfg.ready && cfg.signName && cfg.templateCode ? 'aliyun' : 'mock',
    ts: new Date().toISOString()
  });
}
