// POST /api/login {username, password} → phiên đăng nhập có chữ ký
'use strict';
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const { username, password } = L.body(req);
  const u = String(username || '').trim().toLowerCase();
  const m = (await L.staff()).find(x => String(x.username || '').toLowerCase() === u && x.active !== false);
  const [stored] = m ? await L.redis([['HGET', 'pw', m.key]]) : [null];
  if (!m || !stored || !L.checkPw(password, stored)) {
    await new Promise(r => setTimeout(r, 600));
    L.fail(401, 'Sai tên đăng nhập hoặc mật khẩu', 'login');
  }
  res.json(L.session(m));
});
