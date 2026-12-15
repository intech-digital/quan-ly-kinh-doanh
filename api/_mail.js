// Tiện ích hộp thư gửi: mã hóa mật khẩu, đọc cấu hình, gửi bằng SMTP (nodemailer).
'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const R = require('../lib/runtime');

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const KEY = () => crypto.createHash('sha256').update(String(process.env.AUTH_SECRET || '') + '|mail-cred').digest();

function encrypt(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY(), iv);
  const data = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map(x => x.toString('base64')).join('.');
}
function decrypt(s) {
  try {
    const [iv, tag, data] = String(s).split('.').map(x => Buffer.from(x, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', KEY(), iv); d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch (e) { return ''; }
}
function guessHost(email) {
  const dom = String(email).split('@')[1] || '';
  if (/^(outlook|hotmail|live)\./.test(dom)) return 'smtp.office365.com';
  return 'smtp.gmail.com'; // Gmail và Google Workspace (tên miền công ty dùng Google)
}
async function getCred(key) { const [v] = await L.redis([['HGET', 'mailcred', key]]); try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }
async function setCred(key, c) { await L.redis([['HSET', 'mailcred', key, JSON.stringify(c)]]); }
async function delCred(key) { await L.redis([['HDEL', 'mailcred', key]]); }
const pub = c => c ? { email: c.email, host: c.host, port: c.port, has: !!c.enc, by: c.by || '', at: c.at || '' } : null;

function fromEnv() {
  if (!(process.env.SMTP_USER && process.env.SMTP_PASS)) return null;
  return { email: process.env.SMTP_USER, host: process.env.SMTP_HOST || 'smtp.gmail.com', port: +process.env.SMTP_PORT || 465, pass: process.env.SMTP_PASS, src: 'env' };
}
// Chọn hộp thư gửi: hộp thư riêng của người bấm gửi → hộp thư dùng chung → biến môi trường.
async function resolve(userKey) {
  for (const k of [userKey ? 'u:' + userKey : null, 'system']) {
    if (!k) continue;
    const c = await getCred(k);
    if (c && c.enc) { const pass = decrypt(c.enc); if (pass) return { email: c.email, host: c.host, port: c.port, pass, src: k === 'system' ? 'system' : 'me' }; }
  }
  return fromEnv();
}
function transport(s) {
  if (R.offline) L.fail(503, 'SMTP bị chặn trong Local/Test', 'offline');
  let nodemailer; try { nodemailer = require('nodemailer'); } catch (e) { L.fail(500, 'Máy chủ thiếu thư viện gửi mail – hãy đưa ứng dụng lên Vercel lại.'); }
  const port = +s.port || 465;
  return nodemailer.createTransport({ host: s.host, port, secure: port === 465, auth: { user: s.email, pass: s.pass }, connectionTimeout: 15000 });
}
async function verify(cred) {
  if (R.offline || (!process.env.VERCEL && !process.env.MAIL_VERIFY)) return { ok: true, skipped: true }; // không kết nối thật ở Local/Test
  const pass = decrypt(cred.enc);
  if (!pass) return { ok: false, error: 'không giải mã được mật khẩu' };
  try { await transport({ ...cred, pass }).verify(); return { ok: true }; }
  catch (e) { const msg = String(e.message || e); return { ok: false, error: /535|Username and Password|BadCredentials|Invalid login/i.test(msg) ? 'sai email hoặc mật khẩu ứng dụng (Gmail cần mật khẩu ứng dụng 16 ký tự, không dùng mật khẩu đăng nhập thường)' : msg.slice(0, 200) }; }
}
module.exports = { EMAIL_RE, encrypt, decrypt, guessHost, getCred, setCred, delCred, pub, resolve, transport, verify };
