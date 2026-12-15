// GET  /api/backup → toàn bộ dữ liệu (Giám đốc/Admin) để sao lưu
// POST /api/backup {docs:{path:doc}, reset:boolean} → nhập dữ liệu; reset=true xóa dữ liệu cũ trước (giữ tài khoản)
'use strict';
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được sao lưu / nhập dữ liệu', 'perm');
  if (req.method === 'GET') {
    const [flat] = await L.redis([['HGETALL', 'docs']]);
    const docs = {};
    if (Array.isArray(flat)) for (let i = 0; i < flat.length; i += 2) docs[flat[i]] = JSON.parse(flat[i + 1]);
    else Object.assign(docs, Object.fromEntries(Object.entries(flat || {}).map(([k, v]) => [k, JSON.parse(v)])));
    const [rev] = await L.revEpoch();
    return res.json({ docs, more: false, upto: rev });
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const b = L.body(req), inc = b.docs || {};
  const entries = Object.keys(inc).filter(p => L.PATH_RE.test(p) && p !== 'cfg/staff' && inc[p] && typeof inc[p] === 'object').map(p => [p, inc[p]]);
  if (b.reset) {
    if (m.role !== 'director') L.fail(403, 'Chỉ Giám đốc được xóa dữ liệu cũ', 'perm');
    const staffDoc = await L.getDoc('cfg/staff');
    await L.redis([['DEL', 'docs', 'chg'], ['INCR', 'epoch']]);
    entries.push(['cfg/staff', staffDoc]);
  }
  const [rev, epoch] = await L.writeDocs(entries);
  res.json({ ok: true, count: entries.length, rev, epoch });
});
