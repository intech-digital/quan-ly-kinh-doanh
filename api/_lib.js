// Thư viện dùng chung cho các API: lưu trữ (Upstash Redis qua REST), đăng nhập, phân quyền.
// Không cần cài thư viện ngoài: chỉ dùng fetch và crypto có sẵn của Node 18+.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const R = require('../lib/runtime');

const KV_URL = R.offline ? '' : (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '');
const KV_TOKEN = R.offline ? '' : (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '');
const SECRET = process.env.AUTH_SECRET || (R.production || KV_URL ? '' : crypto.randomBytes(32).toString('hex'));
const SESSION_HOURS = 12;

/* ---------------- Lưu trữ ---------------- */
// Khi chưa cấu hình Redis (chạy thử trên máy), dùng tệp .data/dev-db.json.
const DEV_FILE = R.databaseFile;
let mem = null;
function memLoad() {
  if (mem) return mem;
  try {
    const parsed = JSON.parse(fs.readFileSync(DEV_FILE, 'utf8'));
    if (!parsed || !['s', 'h', 'z'].every(k => parsed[k] && typeof parsed[k] === 'object' && !Array.isArray(parsed[k]))) throw new Error('Invalid local database');
    mem = parsed;
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error('Không đọc được database Local; giữ nguyên file để kiểm tra.');
    mem = { s: {}, h: {}, z: {} };
  }
  return mem;
}
function memSave() { fs.mkdirSync(path.dirname(DEV_FILE), { recursive: true }); fs.writeFileSync(DEV_FILE, JSON.stringify(mem)); }
function memCmd(c) {
  const m = memLoad(), [op, k, ...a] = c, O = op.toUpperCase();
  const H = () => (m.h[k] = m.h[k] || {}), Z = () => (m.z[k] = m.z[k] || {});
  switch (O) {
    case 'GET': return m.s[k] ?? null;
    case 'MGET': return [k, ...a].map(x => m.s[x] ?? null);
    case 'INCR': m.s[k] = String((+m.s[k] || 0) + 1); return +m.s[k];
    case 'HGET': return (m.h[k] || {})[a[0]] ?? null;
    case 'HMGET': return a.map(f => (m.h[k] || {})[f] ?? null);
    case 'HSET': { const h = H(); for (let i = 0; i < a.length; i += 2) h[a[i]] = a[i + 1]; return a.length / 2; }
    case 'HDEL': { const h = H(); a.forEach(f => delete h[f]); return a.length; }
    case 'HGETALL': return Object.entries(m.h[k] || {}).flat();
    case 'HLEN': return Object.keys(m.h[k] || {}).length;
    case 'ZADD': { const z = Z(); for (let i = 0; i < a.length; i += 2) z[a[i + 1]] = +a[i]; return a.length / 2; }
    case 'ZRANGE': { // ZRANGE key (min max BYSCORE LIMIT off cnt
      const min = String(a[0]), max = +a[1], ex = min.startsWith('('), lo = +min.replace('(', '');
      const off = +a[4] || 0, cnt = +a[5] || 1e9;
      return Object.entries(m.z[k] || {}).filter(([, s]) => (ex ? s > lo : s >= lo) && s <= max)
        .sort((x, y) => x[1] - y[1] || (x[0] < y[0] ? -1 : 1)).slice(off, off + cnt).map(x => x[0]);
    }
    case 'DEL': [k, ...a].forEach(x => { delete m.s[x]; delete m.h[x]; delete m.z[x]; }); return 1;
    default: throw new Error('Lệnh chưa hỗ trợ khi chạy thử: ' + op);
  }
}
// Tiền tố khóa: cho phép dùng chung một cơ sở dữ liệu Redis với ứng dụng khác mà không đụng dữ liệu.
const KV_PREFIX = process.env.KV_PREFIX != null ? process.env.KV_PREFIX : 'qlkd:';
const pfx = c => { const [op, ...a] = c; if (!a.length) return c; return /^(MGET|DEL)$/i.test(op) ? [op, ...a.map(k => KV_PREFIX + k)] : [op, KV_PREFIX + a[0], ...a.slice(1)]; };
async function redis(cmds) {
  if (R.production && (!KV_URL || !KV_TOKEN)) throw new Error('Thiếu cấu hình Redis Production');
  cmds = cmds.map(pfx);
  if (!KV_URL) { const out = cmds.map(memCmd); if (cmds.some(c => !/^(GET|MGET|HGET|HMGET|HGETALL|HLEN|ZRANGE)$/i.test(c[0]))) memSave(); return out; }
  const r = await fetch(KV_URL.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds.map(c => c.map(String)))
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error('Lỗi cơ sở dữ liệu (' + r.status + ')');
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

async function revEpoch() { const [[rev, epoch]] = await redis([['MGET', 'rev', 'epoch']]); return [+rev || 0, +epoch || 0]; }
async function getDocs(paths) {
  if (!paths.length) return [];
  const [vals] = await redis([['HMGET', 'docs', ...paths]]);
  return vals.map(v => (v == null ? null : JSON.parse(v)));
}
async function getDoc(p) { return (await getDocs([p]))[0]; }
// entries: [[path, doc | null], ...]
async function writeDocs(entries) {
  if (!entries.length) return revEpoch();
  const [rev] = await redis([['INCR', 'rev']]);
  const set = [], del = [], z = [];
  entries.forEach(([p, d]) => { if (d == null) del.push(p); else set.push(p, JSON.stringify(d)); z.push(rev, p); });
  const cmds = [];
  if (set.length) cmds.push(['HSET', 'docs', ...set]);
  if (del.length) cmds.push(['HDEL', 'docs', ...del]);
  cmds.push(['ZADD', 'chg', ...z]);
  await redis(cmds);
  const [, epoch] = await revEpoch();
  return [rev, epoch];
}

/* ---------------- Tài khoản & phiên ---------------- */
const ROLES = ['director', 'admin', 'manager', 'sale', 'viewer'];
const ADMINS = ['director', 'admin'];
async function staff() { const d = await getDoc('cfg/staff'); return d && Array.isArray(d.members) ? d.members : []; }
function hashPw(pw) { const salt = crypto.randomBytes(16); return 'scrypt:' + salt.toString('hex') + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex'); }
function checkPw(pw, stored) {
  const [, s, h] = String(stored || '').split(':'); if (!s || !h) return false;
  const a = crypto.scryptSync(String(pw), Buffer.from(s, 'hex'), 32), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function needSecret() { if (!SECRET) { const e = new Error('Máy chủ chưa đặt biến AUTH_SECRET.'); e.status = 500; throw e; } }
function sign(o) { needSecret(); const p = Buffer.from(JSON.stringify(o)).toString('base64url'); return p + '.' + crypto.createHmac('sha256', SECRET).update(p).digest('base64url'); }
function verify(t) {
  if (!SECRET) return null;
  const [p, s] = String(t || '').split('.'); if (!p || !s) return null;
  const e = crypto.createHmac('sha256', SECRET).update(p).digest('base64url');
  if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.exp > Date.now() ? o : null; } catch (x) { return null; }
}
async function me(req) {
  const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const o = verify(t); if (!o) return null;
  const m = (await staff()).find(x => x.key === o.k && x.active !== false);
  return m && (m.pv || 0) === (o.pv || 0) ? m : null;
}
function session(m) {
  const exp = Date.now() + SESSION_HOURS * 36e5;
  return { token: sign({ k: m.key, pv: m.pv || 0, exp }), exp, key: m.key, name: m.name, role: m.role, co: m.co, mustChange: !!m.mustChange };
}
const pub = m => ({ key: m.key, name: m.name, role: m.role, co: m.co, bu: m.bu || '', mustChange: !!m.mustChange });
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/* ---------------- Phân quyền dữ liệu ---------------- */
// Công ty: ISV chỉ thấy dữ liệu ISV, INSTI chỉ thấy INSTI; BGĐ, Giám đốc, Admin thấy tất cả.
const allCo = m => ADMINS.includes(m.role) || m.co === 'BGD';
function canSee(m, p, d) { if (!d || p.startsWith('cfg/') || allCo(m)) return true; return (!d.unit || d.unit === m.co) && (!m.bu || d.bu === m.bu); }
const PATH_RE = /^(customers|deals|cfg)\/[A-Za-z0-9_.:@+~-]{1,120}$/;
function canWrite(m, p, old, neu) {
  if (!PATH_RE.test(p)) return 'Đường dẫn không hợp lệ';
  if (m.role === 'viewer') return 'Tài khoản chỉ được xem';
  if (p.startsWith('cfg/')) {
    if (!ADMINS.includes(m.role)) return 'Chỉ Giám đốc hoặc Admin được đổi cài đặt';
    if (p === 'cfg/staff' && m.role !== 'director') {
      const dir = d => JSON.stringify(((d && d.members) || []).filter(x => x.role === 'director'));
      if (dir(old) !== dir(neu)) return 'Chỉ Giám đốc được đổi tài khoản Giám đốc';
    }
    return '';
  }
  for (const d of [old, neu]) if (d && !canSee(m, p, d)) return 'Không thuộc công ty của bạn';
  if (m.role === 'sale') {
    if (p.startsWith('deals/')) {
      if (old && old.sale && old.sale !== m.name) return 'Chỉ sửa được cơ hội mình phụ trách';
      if (!neu && !old) return '';
      if (!neu) return 'Nhân viên kinh doanh không được xóa cơ hội';
    }
    if (p.startsWith('customers/') && !neu) return 'Nhân viên kinh doanh không được xóa khách hàng';
  }
  return '';
}

/* ---------------- Tiện ích HTTP ---------------- */
function body(req) { const b = req.body; if (b && typeof b === 'object') return b; try { return JSON.parse(b || '{}'); } catch (e) { return {}; } }
function wrap(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try { await fn(req, res); }
    catch (e) {
      if (!e.status) console.error('API failure', { status: 500, code: 'server' });
      res.status(e.status || 500).json({ error: e.status ? e.message : 'Lỗi máy chủ', code: e.code || 'server' });
    }
  };
}
function fail(status, msg, code) { const e = new Error(msg); e.status = status; e.code = code || String(status); throw e; }

module.exports = { redis, revEpoch, getDocs, getDoc, writeDocs, staff, hashPw, checkPw, me, session, pub, slug, canSee, canWrite, body, wrap, fail, ROLES, ADMINS, PATH_RE };
