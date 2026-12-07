'use strict';
const express = require('express');
const crypto = require('crypto');
const { Pool } = require('pg');

const PORT = process.env.PORT || 3001;
const SECRET = process.env.TOKEN_SECRET || 'change-me';
const WHITELIST = (process.env.WHITELIST || '18621841219').split(',').map(s => s.trim()).filter(Boolean);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 });

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '256kb' }));

const now = () => Date.now();
const isWhitelisted = p => WHITELIST.includes(p);
const phoneOk = p => /^1[3-9]\d{9}$/.test(p || '');

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + mac;
}
function verifyToken(t) {
  if (!t || typeof t !== 'string' || !t.includes('.')) return null;
  const [body, mac] = t.split('.');
  const want = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (mac.length !== want.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < now()) return null;
    return p;
  } catch { return null; }
}

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const p = verifyToken(h.replace(/^Bearer\s+/i, ''));
  if (!p) return res.status(401).json({ error: 'unauthorized', code: 'TOKEN_EXPIRED' });
  req.uid = p.uid;
  next();
}

const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error('[err]', req.method, req.path, err.message);
  res.status(500).json({ error: 'server_error' });
});

app.get('/api/v1/health', wrap(async (req, res) => {
  const r = await pool.query('select now() as t');
  res.json({ ok: true, db: 'up', time: r.rows[0].t, version: 'v1' });
}));

// ---------- auth ----------
app.post('/api/v1/auth/send-code', wrap(async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const ip = req.ip || req.headers['x-forwarded-for'] || '';
  if (!phoneOk(phone)) return res.status(400).json({ error: 'bad_phone' });
  if (!isWhitelisted(phone)) {
    return res.status(403).json({ error: 'signup_closed', message: '暂未开放注册，敬请期待' });
  }
  const last = await pool.query(
    'select extract(epoch from (now() - created_at))::int as age from sms_codes where phone=$1 order by created_at desc limit 1', [phone]);
  if (last.rows[0] && last.rows[0].age < 60) {
    return res.status(429).json({ error: 'too_many', retryAfter: 60 - last.rows[0].age });
  }
  const cnt = await pool.query("select count(*)::int c from sms_codes where phone=$1 and created_at > now() - interval '1 hour'", [phone]);
  if (cnt.rows[0].c >= 5) return res.status(429).json({ error: 'too_many', retryAfter: 1800 });
  const ipCnt = await pool.query("select count(*)::int c from sms_codes where ip=$1 and created_at > now() - interval '1 hour'", [ip]);
  if (ipCnt.rows[0].c >= 20) return res.status(429).json({ error: 'too_many', retryAfter: 1800 });

  const code = String(crypto.randomInt(100000, 1000000));
  await pool.query("insert into sms_codes(phone, code, ip, expires_at) values ($1,$2,$3, now() + interval '5 minutes')", [phone, code, ip]);
  // 短信通道未接入时：白名单号码直接回传验证码，方便自测；上线前删除该分支
  if (!process.env.SMS_ACCESS_KEY) {
    return res.json({ ok: true, devCode: code, ttl: 300 });
  }
  res.json({ ok: true, ttl: 300 });
}));

app.post('/api/v1/auth/verify', wrap(async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const code = String(req.body.code || '').trim();
  if (!phoneOk(phone) || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'bad_input' });
  const r = await pool.query(
    "select id, attempts from sms_codes where phone=$1 and code=$2 and used=false and expires_at > now() order by id desc limit 1",
    [phone, code]);
  if (!r.rows.length) {
    await pool.query("update sms_codes set attempts=attempts+1 where phone=$1 and used=false and expires_at > now()", [phone]);
    return res.status(400).json({ error: 'bad_code' });
  }
  await pool.query('update sms_codes set used=true where id=$1', [r.rows[0].id]);
  const u = await pool.query(
    'insert into users(phone) values ($1) on conflict (phone) do update set updated_at=now() returning id, phone, realname, verified_at',
    [phone]);
  const user = u.rows[0];
  res.json({ ok: true, token: sign({ uid: user.id, exp: now() + 30 * 864e5 }), user });
}));

app.get('/api/v1/me', auth, wrap(async (req, res) => {
  const u = await pool.query('select id, phone, realname, verified_at from users where id=$1', [req.uid]);
  if (!u.rows.length) return res.status(401).json({ error: 'unauthorized' });
  const v = await pool.query("select id, status, consent, expires_at from videos where user_id=$1 and deleted_at is null order by id desc limit 1", [req.uid]);
  res.json({ user: u.rows[0], video: v.rows[0] || null });
}));

// ---------- resume ----------
const FIELDS = ['name','phone','expect_job','city','birth_year','expect_salary','onboard_time','education','major','last_company','last_title','last_from','last_to','last_desc'];

app.get('/api/v1/resume', auth, wrap(async (req, res) => {
  const r = await pool.query('select * from resumes where user_id=$1', [req.uid]);
  res.json({ resume: r.rows[0] || null });
}));

app.put('/api/v1/resume', auth, wrap(async (req, res) => {
  const b = req.body || {};
  const vals = FIELDS.map(f => f === 'birth_year' ? (parseInt(b[f], 10) || null) : (b[f] == null ? null : String(b[f]).slice(0, 2000)));
  const skills = Array.isArray(b.skills) ? b.skills.slice(0, 3) : [];
  const cols = FIELDS.join(',');
  const ph = FIELDS.map((_, i) => '$' + (i + 2)).join(',');
  const upd = FIELDS.map((f, i) => f + '=$' + (i + 2)).join(',');
  const q = "insert into resumes(user_id," + cols + ",skills) values ($1," + ph + ",$" + (FIELDS.length + 2) + ") " +
    "on conflict (user_id) do update set " + upd + ", skills=$" + (FIELDS.length + 2) + ", updated_at=now() returning *";
  const r = await pool.query(q, [req.uid, ...vals, JSON.stringify(skills)]);
  res.json({ ok: true, resume: r.rows[0] });
}));

// ---------- share ----------
app.post('/api/v1/share', auth, wrap(async (req, res) => {
  const old = await pool.query('select token from share_tokens where user_id=$1 and revoked=false order by id desc limit 1', [req.uid]);
  if (old.rows.length) return res.json({ ok: true, token: old.rows[0].token });
  const token = crypto.randomBytes(8).toString('hex');
  await pool.query('insert into share_tokens(token, user_id) values ($1,$2)', [token, req.uid]);
  res.json({ ok: true, token });
}));

app.delete('/api/v1/share', auth, wrap(async (req, res) => {
  await pool.query('update share_tokens set revoked=true, updated_at=now() where user_id=$1 and revoked=false', [req.uid]);
  res.json({ ok: true });
}));

app.get('/api/v1/r/:token', wrap(async (req, res) => {
  const t = String(req.params.token || '');
  if (!/^[a-f0-9]{16}$/.test(t)) return res.status(404).json({ error: 'not_found' });
  const r = await pool.query(
    'select r.name, r.expect_job, r.city, r.education, r.major, r.expect_salary, r.last_company, r.last_title, r.last_desc, r.skills, r.updated_at ' +
    'from share_tokens s join resumes r on r.user_id = s.user_id where s.token=$1 and s.revoked=false', [t]);
  if (!r.rows.length) return res.status(404).json({ error: 'not_found' });
  const v = await pool.query("select id, status, expires_at from videos where user_id=(select user_id from share_tokens where token=$1) and deleted_at is null and consent=true order by id desc limit 1", [t]);
  res.json({ resume: r.rows[0], video: v.rows[0] || null });
}));

// ---------- video consent ----------
app.post('/api/v1/video/consent', auth, wrap(async (req, res) => {
  const on = !!req.body.consent;
  const r = await pool.query('update videos set consent=$1, consent_at=case when $1 then now() else null end, updated_at=now() where user_id=$2 and deleted_at is null returning id', [on, req.uid]);
  res.json({ ok: true, updated: r.rowCount });
}));

app.post('/api/v1/video/delete', auth, wrap(async (req, res) => {
  const r = await pool.query('update videos set deleted_at=now(), consent=false, updated_at=now() where user_id=$1 and deleted_at is null returning id, object_key', [req.uid]);
  res.json({ ok: true, deleted: r.rows });
}));

app.use((req, res) => res.status(404).json({ error: 'not_found' }));

app.listen(PORT, '127.0.0.1', () => console.log('jianli-core listening on ' + PORT));
