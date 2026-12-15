// POST /api/setup {name, username, password, code} → tạo tài khoản Giám đốc đầu tiên (chỉ khi hệ thống chưa có ai)
'use strict';
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  if ((await L.staff()).length) L.fail(403, 'Hệ thống đã có tài khoản. Hãy đăng nhập.', 'setup_done');
  const { name, username, password, code } = L.body(req);
  if (process.env.SETUP_CODE && code !== process.env.SETUP_CODE) L.fail(403, 'Mã khởi tạo không đúng', 'setup_code');
  if (!String(name || '').trim() || !String(username || '').trim()) L.fail(400, 'Nhập họ tên và tên đăng nhập');
  if (String(password || '').length < 6) L.fail(400, 'Mật khẩu tối thiểu 6 ký tự');
  const m = { key: L.slug(username) || 'giam-doc', name: String(name).trim(), username: String(username).trim().toLowerCase(), role: 'director', co: 'BGD', active: true, pv: 0 };
  await L.redis([['HSET', 'pw', m.key, L.hashPw(password)]]);
  await L.writeDocs([['cfg/staff', { members: [m] }]]);
  res.json(L.session(m));
});
