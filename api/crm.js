// GET /api/crm → dữ liệu CRM Odoo ban đầu (chỉ Giám đốc/Admin), dùng cho nút "Nạp dữ liệu CRM"
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./_lib');
const R = require('../lib/runtime');
module.exports = L.wrap(async (req, res) => {
  if (req.method !== 'GET') L.fail(405, 'Phương thức không hỗ trợ');
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được nạp dữ liệu', 'perm');
  const file = path.join(process.cwd(), 'data', R.offline ? 'du-lieu-crm.example.json' : 'du-lieu-crm.json');
  if (!fs.existsSync(file)) L.fail(503, 'Chưa có file dữ liệu CRM cho môi trường này', 'crm_unavailable');
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});
