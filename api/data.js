// GET  /api/data?since=&epoch=&upto=&offset=  → các bản ghi thay đổi (theo trang)
// POST /api/data {ops:[{op:set|update|delete, path, data}]}  → ghi dữ liệu
'use strict';
const L = require('./_lib');
const PAGE = 500, MAX_DOC = 256 * 1024;

function merge(a, b) {
  const o = Object.assign({}, a || {});
  Object.keys(b || {}).forEach(k => {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) o[k] = merge(o[k], v);
    else o[k] = v;
  });
  return o;
}

module.exports = L.wrap(async (req, res) => {
  const m = await L.me(req);
  if (req.method === 'GET') {
    const [rev, epoch] = await L.revEpoch();
    const st = await L.staff();
    const meta = { authed: !!m, setupAllowed: !st.length, setupNeedsCode: !!process.env.SETUP_CODE, me: m ? L.pub(m) : null };
    if (!m) return res.json({ rev, epoch, meta, docs: {}, full: true, more: false });
    const q = req.query || {};
    let since = +q.since || 0;
    const full = +q.epoch !== epoch;
    if (full) since = 0;
    const upto = +q.upto || rev, offset = +q.offset || 0;
    const [paths] = await L.redis([['ZRANGE', 'chg', '(' + since, upto, 'BYSCORE', 'LIMIT', offset, PAGE]]);
    const vals = await L.getDocs(paths);
    const docs = {};
    paths.forEach((p, i) => { const d = vals[i]; if (d && L.canSee(m, p, d)) docs[p] = d; else if (since) docs[p] = null; });
    return res.json({ rev: upto, epoch, meta, docs, full, more: paths.length === PAGE, offset: offset + PAGE });
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  const ops = (L.body(req).ops || []).slice(0, 200);
  if (!ops.length) L.fail(400, 'Không có dữ liệu ghi');
  const olds = await L.getDocs(ops.map(o => String(o.path)));
  const cur = {}, out = [];
  ops.forEach((o, i) => {
    const p = String(o.path); const old = p in cur ? cur[p] : olds[i];
    let neu;
    if (o.op === 'delete') neu = null;
    else if (o.op === 'set') neu = o.data;
    else if (o.op === 'update') { if (!old) L.fail(400, 'Bản ghi không tồn tại: ' + p, 'invalid_argument'); neu = merge(old, o.data); }
    else L.fail(400, 'Lệnh ghi không hợp lệ', 'invalid_argument');
    if (neu != null && (typeof neu !== 'object' || Array.isArray(neu))) L.fail(400, 'Dữ liệu phải là đối tượng JSON', 'invalid_argument');
    if (neu && JSON.stringify(neu).length > MAX_DOC) L.fail(400, 'Bản ghi quá lớn', 'invalid_argument');
    if (p === 'cfg/staff' && neu) neu.members = (neu.members || []).map(x => ({ ...x, pv: (((old && old.members) || []).find(y => y.key === x.key) || {}).pv || 0 }));
    const why = L.canWrite(m, p, old, neu);
    if (why) L.fail(403, why, 'invalid_argument');
    cur[p] = neu; out.push([p, neu]);
  });
  const [rev, epoch] = await L.writeDocs(out);
  res.json({ ok: true, rev, epoch });
});
