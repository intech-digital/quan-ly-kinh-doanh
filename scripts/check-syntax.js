'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
let count = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.data', '.vercel'].includes(e.name)) continue;
    const file = path.join(dir, e.name);
    if (e.isDirectory()) walk(file);
    else if (/\.(?:c|m)?js$/.test(e.name)) {
      const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (r.status !== 0) { console.error('Syntax failed:', path.relative(root, file)); process.exit(1); }
      count++;
    } else if (e.name.endsWith('.html')) {
      const s = fs.readFileSync(file, 'utf8');
      for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (/\bsrc\s*=|type\s*=\s*["'](?:application\/ld\+json|application\/json|importmap)/i.test(m[1]) || !m[2].trim()) continue;
        try { new vm.Script(m[2], { filename: path.relative(root, file) }); }
        catch (e) { console.error('Inline JavaScript syntax failed:', path.relative(root, file)); process.exit(1); }
        count++;
      }
    }
  }
}
walk(root);
console.log('PASS: cú pháp JavaScript (' + count + ' file/script, gồm inline HTML).');
