// 阿里云 RPC 签名（信息核验 / 短信），Web Crypto 实现，无需 SDK
const enc = new TextEncoder();

function pct(s) {
  return encodeURIComponent(String(s))
    .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function b64(bytes) {
  let bin = '';
  new Uint8Array(bytes).forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

export async function rpc(endpoint, action, version, params, cfg) {
  const p = Object.assign({}, params, {
    Action: action,
    Version: version,
    Format: 'JSON',
    AccessKeyId: cfg.keyId,
    SignatureMethod: 'HMAC-SHA1',
    SignatureVersion: '1.0',
    SignatureNonce: crypto.randomUUID(),
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  });
  const canon = Object.keys(p).sort().map(k => pct(k) + '=' + pct(p[k])).join('&');
  const sts = 'POST&' + pct('/') + '&' + pct(canon);
  const key = await crypto.subtle.importKey('raw', enc.encode(cfg.secret + '&'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(sts));
  const url = 'https://' + endpoint + '/?Signature=' + pct(b64(sig)) + '&' + canon;
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  return { ok: res.ok, status: res.status, data };
}

export function cfgFromEnv(env) {
  const keyId = env.ALIYUN_AK_ID || '';
  const secret = env.ALIYUN_AK_SECRET || '';
  return {
    ready: !!(keyId && secret),
    keyId, secret,
    authEndpoint: env.ALIYUN_AUTH_ENDPOINT || 'cloudauth.aliyuncs.com',
    smsEndpoint: env.ALIYUN_SMS_ENDPOINT || 'dysmsapi.aliyuncs.com',
    authVersion: env.ALIYUN_AUTH_VERSION || '2019-03-07',
    smsVersion: env.ALIYUN_SMS_VERSION || '2017-05-25',
    signName: env.SMS_SIGN_NAME || '',
    templateCode: env.SMS_TEMPLATE_CODE || '',
    sceneCode: env.AUTH_SCENE_CODE || 'JOB_REALNAME'
  };
}

// 身份二要素：姓名 + 身份证号
export async function verifyId2(name, idNo, cfg, bizId) {
  const r = await rpc(cfg.authEndpoint, 'Id2MetaVerify', cfg.authVersion, {
    UserName: name,
    IdentifyNum: idNo,
    ParamType: 'normal',
    SceneCode: cfg.sceneCode,
    MerchantBizId: bizId
  }, cfg);
  if (!r.ok) return { ok: false, error: (r.data && (r.data.Message || r.data.Code)) || ('HTTP ' + r.status), raw: r.data };
  const b = r.data && r.data.Result && r.data.Result.BizCode;
  return { ok: b === '1', bizCode: b, message: b === '1' ? '一致' : b === '2' ? '姓名与身份证号不一致' : '未查得该身份信息', raw: r.data };
}

// 企业二要素：企业名称 + 统一社会信用代码
export async function verifyEnt2(name, uscc, cfg, bizId, userId) {
  const r = await rpc(cfg.authEndpoint, 'EntElementVerify', cfg.authVersion, {
    SceneCode: cfg.sceneCode,
    MerchantBizId: bizId,
    MerchantUserId: userId,
    UserAuthorization: '1',
    InfoVerifyType: 'ENT_2META',
    EntName: name,
    LicenseNo: uscc
  }, cfg);
  if (!r.ok) return { ok: false, error: (r.data && (r.data.Message || r.data.Code)) || ('HTTP ' + r.status), raw: r.data };
  const res = (r.data && r.data.Result) || {};
  return { ok: res.BizCode === '1', bizCode: res.BizCode, message: res.BizCode === '1' ? '一致' : res.BizCode === '2' ? '企业名称与信用代码不一致' : '未查得该企业', status: res.Status, raw: r.data };
}

// 短信验证码
export async function sendSms(phone, code, cfg) {
  const r = await rpc(cfg.smsEndpoint, 'SendSms', cfg.smsVersion, {
    PhoneNumbers: phone,
    SignName: cfg.signName,
    TemplateCode: cfg.templateCode,
    TemplateParam: JSON.stringify({ code })
  }, cfg);
  const d = r.data || {};
  return { ok: d.Code === 'OK', code: d.Code, message: d.Message || ('HTTP ' + r.status), raw: d };
}
