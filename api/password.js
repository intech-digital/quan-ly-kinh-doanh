// POST /api/password
//   tự đổi:      {self:true, oldPassword, password}
//   quản trị đặt: {key, password, mustChange}  (Giám đốc/Admin; chỉ Giám đốc đặt cho Giám đốc)
'use strict';
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  const b = L.body(req);
  if (String(b.password || '').length < 6) L.fail(400, 'Mật khẩu tối thiểu 6 ký tự');
  const doc = await L.getDoc('cfg/staff');
  const list = (doc && doc.members) || [];
  let key = m.key, must = false;
  if (b.self) {
    const [stored] = await L.redis([['HGET', 'pw', m.key]]);
    if (!L.checkPw(b.oldPassword, stored)) L.fail(400, 'Mật khẩu hiện tại không đúng', 'password');
  } else {
    if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được đặt mật khẩu', 'perm');
    const t = list.find(x => x.key === b.key);
    if (!t) L.fail(404, 'Không tìm thấy tài khoản');
    if (t.role === 'director' && m.role !== 'director') L.fail(403, 'Chỉ Giám đốc được đặt mật khẩu cho Giám đốc', 'perm');
    key = t.key; must = !!b.mustChange && t.key !== m.key;
  }
  await L.redis([['HSET', 'pw', key, L.hashPw(b.password)]]);
  const members = list.map(x => x.key === key ? { ...x, mustChange: must, pv: (x.pv || 0) + 1 } : x);
  await L.writeDocs([['cfg/staff', { ...doc, members }]]);
  const self = members.find(x => x.key === m.key);
  res.json(key === m.key ? { ok: true, session: L.session(self) } : { ok: true });
});
