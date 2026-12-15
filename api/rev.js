// GET /api/rev → số phiên bản dữ liệu hiện tại (để trình duyệt biết khi nào cần tải lại)
'use strict';
const L = require('./_lib');
module.exports = L.wrap(async (req, res) => { const [rev, epoch] = await L.revEpoch(); res.json({ rev, epoch }); });
