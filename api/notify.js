// Gửi email cảnh báo dự án chậm / quá hạn cho từng nhân sự.
//  GET  /api/notify?key=...   → do dịch vụ hẹn giờ gọi (cron-job.org mỗi giờ, hoặc Vercel Cron). Chỉ gửi đúng ngày/giờ đã đặt.
//  POST /api/notify {mode}    → người đăng nhập (Giám đốc/Admin): 'info' | 'test' (gửi thử cho chính mình) | 'now' (gửi ngay cho mọi người)
// Hộp thư gửi: biến môi trường SMTP_USER, SMTP_PASS (mật khẩu ứng dụng Google), tùy chọn SMTP_HOST, SMTP_PORT, MAIL_FROM, APP_URL.
'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const M = require('./_mail');
const R = require('../lib/runtime');
const TP = require('../public/mailtpl.js');

const OPEN = ['moi', 'khao_sat', 'bao_gia', 'cham_soc', 'thuong_thao', 'ket_thuc'];
const SN = { moi: 'Tiếp nhận', khao_sat: 'Khảo sát', bao_gia: 'Báo giá', cham_soc: 'Chăm sóc', thuong_thao: 'Thương thảo', ket_thuc: 'Chờ xác nhận' };
const DEF = { enabled: false, days: [1, 2, 3, 4, 5], hours: [8], types: ['over', 'due'], toSale: true, toManager: true, toDirector: true, cc: '' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = () => { const d = new Date(Date.now() + 7 * 36e5); return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), dow: d.getUTCDay() || 7 }; };
const days = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const dvn = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
const cronKey = () => crypto.createHmac('sha256', process.env.AUTH_SECRET || 'x').update('cron-mail-v1').digest('hex').slice(0, 32);
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

function lastAct(d) {
  let m = 0; const up = v => { const x = Date.parse(v); if (x > m) m = x; };
  (d.log || []).forEach(l => { if (!String(l.txt || '').startsWith('Chuyển từ CRM')) up(l.ts || (l.at + 'T00:00:00+07:00')); });
  if (d.stageAt) up(d.stageAt + 'T00:00:00+07:00'); if (d.createdAt && !d.crmId) up(d.createdAt); return m;
}
// Cùng quy tắc với màn hình Cảnh báo trong ứng dụng.
function alerts(d, CFG, t) {
  if (!OPEN.includes(d.stage)) return [];
  const a = [], dueDays = +CFG.dueDays || 3, staleDays = +CFG.staleDays || 30, lim = +CFG.slowHours || 24;
  { const la = lastAct(d), hrs = la ? (Date.now() - la) / 36e5 : 1e9;
    if (hrs > lim && !(d.nextDate && d.nextDate >= t)) a.push(['over', 'Chậm: ' + (hrs >= 1e8 ? 'chưa có hành động nào' : (hrs < 48 ? Math.round(hrs) + ' giờ' : Math.floor(hrs / 24) + ' ngày') + ' không có hành động')]); }
  if (d.stage === 'cham_soc' || d.stage === 'moi') {
    if (d.nextDate && d.nextDate < t) a.push(['over', (d.stage === 'moi' ? 'Kế hoạch tiếp nhận' : 'Việc chăm sóc') + ' quá hạn ' + days(d.nextDate, t) + ' ngày']);
    else if (d.nextDate && days(t, d.nextDate) <= dueDays) a.push(['due', d.nextDate === t ? 'Đến hạn hôm nay' : 'Đến hạn sau ' + days(t, d.nextDate) + ' ngày']);
  }
  if (d.close && d.close < t) a.push(['over', 'Quá ngày chốt dự kiến ' + dvn(d.close)]);
  const sd = d.stageAt || (d.createdAt || '').slice(0, 10);
  if (sd && days(sd, t) > staleDays) a.push(['stale', 'Đứng giai đoạn ' + days(sd, t) + ' ngày']);
  return a;
}

async function loadAll() {
  const [rev] = await L.revEpoch();
  const [paths] = await L.redis([['ZRANGE', 'chg', 0, rev, 'BYSCORE']]);
  const want = (paths || []).filter(p => /^(deals|customers)\//.test(p));
  const vals = want.length ? await L.getDocs(want) : [];
  const deals = [], cust = {};
  want.forEach((p, i) => { const d = vals[i]; if (!d) return; const id = p.split('/')[1]; if (p.startsWith('deals/')) deals.push({ ...d, id }); else cust[id] = d; });
  return { deals, cust, targets: (await L.getDoc('cfg/targets')) || {}, cfg: (await L.getDoc('cfg/app')) || {}, mail: { ...DEF, ...((await L.getDoc('cfg/mail')) || {}) }, staff: await L.staff() };
}

function sees(m, d) { // phạm vi dữ liệu của một nhân sự
  if (L.ADMINS.includes(m.role) || m.co === 'BGD') return true;
  return (!d.unit || d.unit === m.co) && (!m.bu || d.bu === m.bu);
}

function buildMessages(all, opt) {
  const t = TP.vnDate(), { deals, cust, cfg, mail, staff, targets } = all, types = mail.types && mail.types.length ? mail.types : DEF.types;
  const rows = deals.map(d => ({ d, a: TP.issues(d, cfg, t).filter(x => types.includes(x[0])) })).filter(r => r.a.length);
  const salesNames = [...new Set([...staff.filter(m => m.active !== false && ['sale', 'manager'].includes(m.role)).map(m => m.name), ...deals.map(d => d.sale).filter(Boolean)])];
  const team = TP.teamStats(deals, targets, salesNames, cfg, t);
  const custName = id => (cust[id] || {}).name || '';
  const msgs = [];
  for (const m of staff) {
    if (m.active === false || !EMAIL_RE.test(m.email || '')) continue;
    if (opt.only && m.key !== opt.only) continue;
    if (opt.keys && !opt.keys.includes(m.key)) continue;
    if (!opt.only && !opt.keys && Array.isArray(mail.recips) && !mail.recips.includes(m.key)) continue;
    const pick = !!(opt.only || opt.keys);
    let mine, scope, label, tm;
    if ((L.ADMINS.includes(m.role) || m.co === 'BGD') && (mail.toDirector || pick)) { mine = rows; scope = 'all'; label = 'toàn công ty'; tm = team; }
    else if (m.role === 'manager' && (mail.toManager || pick)) {
      mine = rows.filter(r => sees(m, r.d)); scope = 'company'; label = 'công ty ' + m.co;
      const nm = new Set([...deals.filter(d => sees(m, d)).map(d => d.sale), ...staff.filter(x => x.co === m.co).map(x => x.name)]);
      tm = team.filter(r => nm.has(r.name));
    }
    else if ((mail.toSale || pick) && m.role !== 'viewer') { mine = rows.filter(r => r.d.sale === m.name && sees(m, r.d)); scope = 'self'; label = 'của bạn'; tm = team.filter(r => r.name === m.name); }
    else continue;
    if (!mine.length && !pick) continue;
    const r = TP.render({ name: m.name, scope, scopeLabel: label, rows: mine, custName, tpl: mail.tpl, team: scope === 'self' ? tm : TP.shownTeam(tm, mail), blocks: scope === 'self' ? [] : TP.blockStats(tm, mail), app: opt.app, t });
    msgs.push({ to: m.email, name: m.name, subject: r.subject, html: r.html, count: r.count });
  }
  const cc = String(mail.cc || '').split(/[,;\s]+/).filter(x => EMAIL_RE.test(x));
  if (cc.length && !opt.only && !opt.keys && rows.length) {
    const r = TP.render({ name: 'Ban giám đốc', scope: 'all', scopeLabel: 'toàn công ty', rows, custName, tpl: mail.tpl, team: TP.shownTeam(team, mail), blocks: TP.blockStats(team, mail), app: opt.app, t });
    cc.forEach(e => msgs.push({ to: e, name: e, subject: r.subject, html: r.html, count: r.count }));
  }
  return msgs;
}

async function send(msgs, sender) {
  if (R.offline) {
    const fs = require('fs'), path = require('path');
    fs.mkdirSync(path.dirname(R.outboxFile), { recursive: true });
    fs.writeFileSync(R.outboxFile, JSON.stringify(msgs, null, 2));
    return { sent: 0, failed: [], dry: true, preview: msgs.map(m => ({ to: m.to, subject: m.subject })) };
  }
  if (!msgs.length) return { sent: 0, failed: [], dry: !sender };
  if (!sender) { // chưa cài hộp thư gửi: không gửi, chỉ báo lại
    if (!process.env.VERCEL) { try { const fs = require('fs'), path = require('path'), f = path.join(process.cwd(), '.data', 'outbox.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(msgs, null, 1)); } catch (e) { } }
    return { sent: 0, failed: [], dry: true, preview: msgs.map(m => ({ to: m.to, subject: m.subject })) };
  }
  if (!process.env.VERCEL && !process.env.MAIL_VERIFY) { // chạy thử trên máy: ghi ra file thay vì gửi
    try { const fs = require('fs'), path = require('path'), f = path.join(process.cwd(), '.data', 'outbox.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(msgs.map(x => ({ ...x, from: sender.email })), null, 1)); } catch (e) { }
    return { sent: msgs.length, failed: [], dry: false, from: sender.email };
  }
  const tr = M.transport(sender);
  const from = `"Cảnh báo kinh doanh INTECH" <${sender.email}>`;
  let sent = 0; const failed = [];
  for (const m of msgs) { try { await tr.sendMail({ from, to: m.to, subject: m.subject, html: m.html }); sent++; } catch (e) { failed.push({ to: m.to, error: String(e.message || e).slice(0, 200) }); } }
  return { sent, failed, dry: false, from: sender.email };
}

module.exports = L.wrap(async (req, res) => {
  const appUrl = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || '');
  if (req.method === 'GET') {
    const q = req.query || {}, auth = String(req.headers.authorization || '');
    const ok = q.key === cronKey() || (process.env.CRON_SECRET && auth === 'Bearer ' + process.env.CRON_SECRET) || /^vercel-cron\//.test(String(req.headers['user-agent'] || ''));
    if (!ok) L.fail(401, 'Sai khóa hẹn giờ');
    const all = await loadAll(), now = vn(), mail = all.mail;
    if (!mail.enabled) return res.json({ skipped: 'Chưa bật gửi email' });
    if (!(mail.days || []).includes(now.dow) || !(mail.hours || []).includes(now.hour)) return res.json({ skipped: 'Không đúng lịch', now });
    const slot = now.date + ' ' + now.hour;
    const [last] = await L.redis([['HGET', 'mailrun', 'last']]);
    if (last === slot) return res.json({ skipped: 'Đã gửi khung giờ này', slot });
    await L.redis([['HSET', 'mailrun', 'last', slot]]);
    const r = await send(buildMessages(all, { app: appUrl }), await M.resolve(null));
    await L.redis([['HSET', 'mailrun', 'result', JSON.stringify({ at: new Date().toISOString(), slot, ...r, preview: undefined })]]);
    return res.json({ slot, ...r });
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin', 'perm');
  const mode = String(L.body(req).mode || 'info');
  if (mode === 'info') {
    const [last] = await L.redis([['HGET', 'mailrun', 'result']]);
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const sd = await M.resolve(m.key), sys = await M.resolve(null);
    return res.json({ smtpReady: !!sd, from: sd ? sd.email : '', fromSrc: sd ? sd.src : '', autoFrom: sys ? sys.email : '', cronUrl: `https://${host}/api/notify?key=${cronKey()}`, last: last ? JSON.parse(last) : null, now: vn() });
  }
  const all = await loadAll();
  if (mode === 'test') {
    const me = all.staff.find(x => x.key === m.key) || m;
    if (!EMAIL_RE.test(me.email || '')) L.fail(400, 'Tài khoản của bạn chưa có email – thêm email trong Đăng ký tài khoản trước.');
    const r = await send(buildMessages({ ...all, staff: [me] }, { only: me.key, app: appUrl }), await M.resolve(m.key));
    return res.json(r);
  }
  if (mode === 'now') { const keys = Array.isArray(L.body(req).keys) ? L.body(req).keys.map(String) : null; const r = await send(buildMessages(all, { app: appUrl, keys }), await M.resolve(m.key)); await L.redis([['HSET', 'mailrun', 'result', JSON.stringify({ at: new Date().toISOString(), slot: 'gửi tay', ...r, preview: undefined })]]); return res.json(r); }
  L.fail(400, 'Lệnh không hợp lệ');
});
