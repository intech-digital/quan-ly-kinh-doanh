// Trợ lý AI chăm sóc nhân sự (gọi Claude qua API Anthropic, khóa đặt trong biến môi trường ANTHROPIC_API_KEY).
//  GET  /api/ai                      → { ready }            (đã cài khóa AI chưa)
//  GET  /api/ai?care=1               → { list:[...] }       (Giám đốc/Admin: các tóm tắt nhân sự tự gửi)
//  POST /api/ai {action:'chat', messages:[{role,content}]}  → { text }
//  POST /api/ai {action:'care', text}                       → lưu tóm tắt nhân sự tự duyệt gửi BGĐ
// Cuộc trò chuyện KHÔNG được lưu trên máy chủ; chỉ lưu tóm tắt khi chính nhân sự bấm gửi.
'use strict';
const L = require('./_lib');
const R = require('../lib/runtime');

const KEY = R.offline ? '' : (process.env.ANTHROPIC_API_KEY || '');
const MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
const DAILY = +process.env.AI_DAILY_LIMIT || 150;

module.exports = L.wrap(async (req, res) => {
  const m = await L.me(req);
  if (!m) L.fail(401, 'Phiên đăng nhập đã hết hạn', 'auth');
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q.care) {
      if (!L.ADMINS.includes(m.role)) L.fail(403, 'Chỉ Giám đốc hoặc Admin được xem', 'perm');
      const [flat] = await L.redis([['HGETALL', 'care']]);
      const list = [];
      for (let i = 0; i < (flat || []).length; i += 2) { try { list.push(JSON.parse(flat[i + 1])); } catch (e) { } }
      return res.json({ list });
    }
    return res.json({ ready: !!KEY });
  }
  if (req.method !== 'POST') L.fail(405, 'Phương thức không hỗ trợ');
  const b = L.body(req);

  if (b.action === 'care') {
    const text = String(b.text || '').trim().slice(0, 3000);
    if (!text) L.fail(400, 'Nội dung trống');
    const [old] = await L.redis([['HGET', 'care', m.key]]);
    let o = null; try { o = old ? JSON.parse(old) : null; } catch (e) { }
    const items = [...((o && o.items) || []).slice(-19), { at: new Date().toISOString(), text }];
    await L.redis([['HSET', 'care', m.key, JSON.stringify({ key: m.key, name: m.name, items })]]);
    return res.json({ ok: true });
  }

  if (b.action !== 'chat') L.fail(400, 'Yêu cầu không hợp lệ');
  if (!KEY) L.fail(503, 'Chưa cài khóa AI (ANTHROPIC_API_KEY) trên Vercel', 'no_key');
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-40)
    .map(x => ({ role: x && x.role === 'assistant' ? 'assistant' : 'user', content: String((x && x.content) || '').slice(0, 30000) }))
    .filter(x => x.content);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') L.fail(400, 'Tin nhắn không hợp lệ');
  // Giới hạn số lượt mỗi người mỗi ngày để kiểm soát chi phí.
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [n] = await L.redis([['INCR', 'aiq:' + day + ':' + m.key]]);
  if (n > DAILY) L.fail(429, 'Hôm nay đã dùng hết lượt trợ lý, mai dùng tiếp nhé', 'rate_limited');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 900, messages: msgs }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) L.fail(502, 'Lỗi trợ lý AI: ' + ((j && j.error && j.error.message) || r.status));
  const text = ((j && j.content) || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
  res.json({ text });
});
