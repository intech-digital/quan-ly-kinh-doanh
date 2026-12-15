// Local-only HTTP adapter. Never load the legacy .env.local pulled from Vercel.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
if (process.env.VERCEL || process.env.NODE_ENV === 'production') throw new Error('dev-server.js chỉ dành cho Local/Test.');
const envFile = path.join(__dirname, '.env.development.local');
if (process.env.NODE_ENV !== 'test' && fs.existsSync(envFile)) process.loadEnvFile(envFile);
if (process.env.VERCEL || process.env.NODE_ENV === 'production') throw new Error('Không dùng cấu hình Production cho dev-server.js.');
process.env.APP_MODE = process.env.NODE_ENV === 'test' ? 'test' : 'local';
if (!process.env.AUTH_SECRET) throw new Error('Chạy npm run setup:local trước khi khởi động.');
const publicRoot = fs.realpathSync(path.join(__dirname, 'public'));
const API_NAMES = new Set(['ai', 'backup', 'crm', 'data', 'file', 'login', 'mailcfg', 'notify', 'password', 'rev', 'setup']);
const MAX_BODY = 5 * 1024 * 1024;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };

function createServer() {
  return http.createServer(async (req, res) => {
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
    try {
      const u = new URL(req.url, 'http://localhost');
      const m = u.pathname.match(/^\/api\/([a-z]+)$/);
      if (u.pathname.startsWith('/api/')) {
        if (!m || !API_NAMES.has(m[1])) return res.status(404).json({ error: 'Không có API này' });
        let size = 0; const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY) return res.status(413).json({ error: 'Yêu cầu quá lớn' });
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        req.query = Object.fromEntries(u.searchParams);
        try { req.body = raw ? JSON.parse(raw) : {}; }
        catch (e) { return res.status(400).json({ error: 'JSON không hợp lệ' }); }
        return await require('./api/' + m[1])(req, res);
      }
      if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).json({ error: 'Phương thức không hỗ trợ' });
      const requested = decodeURIComponent(u.pathname);
      const file = path.resolve(publicRoot, requested === '/' ? 'index.html' : '.' + requested);
      const inside = p => { const rel = path.relative(publicRoot, p); return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel); };
      if (!inside(file) || !fs.existsSync(file) || !fs.statSync(file).isFile() || !inside(fs.realpathSync(file))) return res.status(404).json({ error: 'Không tìm thấy' });
      res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(file);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ error: 'Lỗi máy chủ Local' });
      else res.destroy();
    }
  });
}

if (require.main === module) {
  const port = process.env.PORT == null ? 3000 : Number(process.env.PORT);
  const server = createServer().listen(port, '127.0.0.1', () => console.log('Local offline: http://127.0.0.1:' + server.address().port));
  server.on('error', () => { console.error('Không khởi động được máy chủ Local. Kiểm tra PORT.'); process.exitCode = 1; });
}
module.exports = { createServer };
