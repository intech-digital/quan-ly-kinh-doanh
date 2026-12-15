// Cài đặt hộp thư gửi email cảnh báo (lưu mã hóa trên máy chủ, không bao giờ trả mật khẩu về trình duyệt).
//  GET  /api/mailcfg                    → { system:{email,host,port,has}, me:{...} }
//  POST /api/mailcfg {scope:'system'|'me', email, password, host, port, clear}
//       scope 'system' (Giám đốc/Admin): hộp thư dùng chung cho lịch gửi tự động
//       scope 'me'     (mọi tài khoản): hộp thư riêng, dùng khi chính tài khoản đó bấm gửi
'use strict';
const L = require('./_lib');
const M = require('./_mail');

module.exports = L.wrap(async (req, res) => {
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (req.method === 'GET') {
    const [sys, mine] = await Promise.all([M.getCred('system'), M.getCred('u:' + m.key)]);
    return res.json({ system: M.pub(sys), me: M.pub(mine), canSystem: L.ADMINS.includes(m.role) });
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  if (m.role === 'viewer') L.fail(403, 'Tài khoản chỉ được xem', 'perm');
  const b = L.body(req), scope = b.scope === 'system' ? 'system' : 'me';
  if (scope === 'system' && !L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được đổi hộp thư dùng chung', 'perm');
  const key = scope === 'system' ? 'system' : 'u:' + m.key;
  if (b.clear) { await M.delCred(key); return res.json({ ok: true, cleared: true }); }
  const email = String(b.email || '').trim().toLowerCase();
  if (!M.EMAIL_RE.test(email)) L.fail(400, 'Email gửi đi không hợp lệ');
  const old = await M.getCred(key);
  const password = String(b.password || '').replace(/\s+/g, '');
  if (!password && !(old && old.enc && old.email === email)) L.fail(400, 'Nhập mật khẩu ứng dụng của hộp thư');
  const cred = {
    email, host: String(b.host || '').trim() || M.guessHost(email), port: +b.port || 465,
    enc: password ? M.encrypt(password) : old.enc, by: m.name, at: new Date().toISOString(),
  };
  const check = await M.verify(cred); // thử đăng nhập hộp thư trước khi lưu
  if (!check.ok) L.fail(400, 'Không đăng nhập được hộp thư: ' + check.error);
  await M.setCred(key, cred);
  res.json({ ok: true, ...M.pub(cred) });
});
