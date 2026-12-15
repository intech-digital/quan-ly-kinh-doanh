// Chạy thử trên máy: node dev-server.js  → mở http://localhost:3000
// Dữ liệu lưu ở .data/dev-db.json (không cần Redis).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const PORT = +process.env.PORT || 3000;
http.createServer((req, res) => {
  const u = url.parse(req.url, true);
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
  const m = u.pathname.match(/^\/api\/([a-z]+)$/);
  if (m) {
    const f = path.join(__dirname, 'api', m[1] + '.js');
    if (!fs.existsSync(f)) return res.status(404).json({ error: 'Không có API này' });
    let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
      req.query = u.query; try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = {}; }
      require(f)(req, res);
    });
    return;
  }
  const file = path.join(__dirname, 'public', u.pathname === '/' ? 'index.html' : u.pathname);
  if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('Không tìm thấy'); }
  res.setHeader('Content-Type', /\.html$/.test(file) ? 'text/html; charset=utf-8' : /\.json$/.test(file) ? 'application/json' : 'text/plain');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('Đang chạy: http://localhost:' + PORT));
