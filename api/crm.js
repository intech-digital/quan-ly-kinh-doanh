// GET /api/crm → dữ liệu CRM Odoo ban đầu (chỉ Giám đốc/Admin), dùng cho nút "Nạp dữ liệu CRM"
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => {
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được nạp dữ liệu', 'perm');
  res.json(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'du-lieu-crm.json'), 'utf8')));
});
