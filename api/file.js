// POST /api/file {name, type, data(base64)} → lưu file đính kèm (báo giá…), trả {id, size, type}
// GET  /api/file?id=...&t=<token> → tải / xem file (cần đăng nhập)
'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const MAX = 3 * 1048576;
const ID_RE = /^[a-f0-9]{24}$/;
module.exports = L.wrap(async (req, res) => {
  if (req.method === 'GET') {
    const q = req.query || {};
    const fake = { headers: { authorization: 'Bearer ' + String(q.t || '') } };
    const m = await L.me(fake);
    if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn. Mở lại ứng dụng rồi bấm vào file.', 'auth');
    const id = String(q.id || '');
    if (!ID_RE.test(id)) L.fail(400, 'Mã file không hợp lệ');
    const [raw] = await L.redis([['HGET', 'files', id]]);
    if (!raw) L.fail(404, 'Không tìm thấy file');
    const f = JSON.parse(raw);
    if (f.unit && !L.ADMINS.includes(m.role) && m.co !== 'BGD' && f.unit !== m.co) L.fail(403, 'Không thuộc công ty của bạn', 'perm');
    const buf = Buffer.from(f.data, 'base64');
    const safeType = /^(application\/pdf|image\/(png|jpeg|gif|webp))$/.test(f.type) ? f.type : 'application/octet-stream';
    res.setHeader('Content-Type', safeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    res.setHeader('Content-Disposition', (safeType === 'application/octet-stream' ? 'attachment' : 'inline') + "; filename*=UTF-8''" + encodeURIComponent(f.name));
    res.setHeader('Content-Length', buf.length);
    res.statusCode = 200; return res.end(buf);
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (m.role === 'viewer') L.fail(403, 'Tài khoản chỉ được xem', 'perm');
  const b = L.body(req), data = String(b.data || '');
  if (!data) L.fail(400, 'File trống');
  const size = Math.floor(data.length * 3 / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
  if (size > MAX) L.fail(413, 'File quá lớn (tối đa 3 MB)');
  const id = crypto.randomBytes(12).toString('hex');
  const rec = { name: String(b.name || 'file').slice(0, 200), type: String(b.type || 'application/octet-stream').slice(0, 100), data, size, by: m.name, at: new Date().toISOString(), unit: ['ISV', 'INSTI'].includes(m.co) ? m.co : '' };
  await L.redis([['HSET', 'files', id, JSON.stringify(rec)]]);
  res.json({ id, size, type: rec.type });
});
