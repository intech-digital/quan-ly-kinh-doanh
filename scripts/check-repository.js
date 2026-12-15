// Filename/content guard complements Gitleaks; it does not prove absence of sensitive data.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean);
const history = git(['log', '--all', '--format=', '--name-only']).split(/\r?\n/).filter(Boolean);
const banned = f => /(^|\/)(node_modules|\.data|\.vercel|backups?|coverage|test-results|playwright-report)(\/|$)/i.test(f)
  || /(^|\/)\.env(?:\..*)?$/.test(f) && f !== '.env.example'
  || /(^|\/)(\.secret-.*|\.tmp-secret.*|deploy-log\.txt|dua-len-vercel\.bat)$/.test(f)
  || /^data\//.test(f) && !/^data\/[^/]+\.example\.json$/.test(f)
  || /\.(pem|key|pfx|bak|dump|zip|7z|xlsx?|csv|sql)$/i.test(f);
let failed = false;
for (const file of new Set([...tracked, ...history])) {
  if (banned(file)) { console.error('FAIL: excluded path tracked/in history:', file); failed = true; }
}
const patterns = [
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['provider-token', /\b(?:sk-ant-|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{16,}/],
  ['jwt', /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/],
];
for (const file of tracked) {
  if (!fs.existsSync(file) || file.endsWith('.png')) continue;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  for (const [i, line] of lines.entries()) for (const [type, pattern] of patterns) {
    if (pattern.test(line)) { console.error('FAIL:', file + ':' + (i + 1), type); failed = true; }
  }
}
if (failed) process.exitCode = 1;
else console.log('PASS: tracked paths, historical paths and token patterns. Run Gitleaks and manual data review too.');
