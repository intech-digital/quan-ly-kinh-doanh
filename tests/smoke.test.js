'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { once } = require('events');
const root = path.resolve(__dirname, '..');
const blocker = path.join(__dirname, 'helpers', 'block-network.cjs');
const sample = fs.readFileSync(path.join(root, 'data', 'du-lieu-crm.example.json'), 'utf8');

test('Isolated Local application', { timeout: 60000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'intech-smoke-'));
  const db = path.join(dir, 'database', 'test-db.json');
  const attempted = path.join(dir, 'network-attempts.txt');
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'du-lieu-crm.example.json'), sample);
  // Only a small OS allowlist is inherited; never load the operator's .env or database.
  const env = {};
  for (const k of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP']) if (process.env[k]) env[k] = process.env[k];
  Object.assign(env, {
    NODE_ENV: 'test', APP_MODE: 'production', PORT: '0', DEV_DB_FILE: db,
    AUTH_SECRET: crypto.randomBytes(32).toString('hex'), SETUP_CODE: crypto.randomBytes(16).toString('hex'),
    KV_REST_API_URL: 'https://redis.example.invalid', KV_REST_API_TOKEN: 'synthetic-test-only',
    UPSTASH_REDIS_REST_URL: 'https://redis-alias.example.invalid', UPSTASH_REDIS_REST_TOKEN: 'synthetic-test-only',
    SMTP_USER: 'sender@example.invalid', SMTP_PASS: 'synthetic-test-only', SMTP_HOST: 'smtp.example.invalid', MAIL_VERIFY: '1',
    ANTHROPIC_API_KEY: 'synthetic-test-only', NETWORK_ATTEMPTS_FILE: attempted,
  });
  let child, base;
  async function stop() {
    if (child && child.exitCode == null && child.signalCode == null) { const exited = once(child, 'exit'); child.kill(); await exited; }
  }
  async function start() {
    child = spawn(process.execPath, ['--require', blocker, path.join(root, 'dev-server.js')], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
    // Do not echo server output that could contain credentials if a regression occurs.
    child.stderr.resume();
    base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { child.kill(); reject(new Error('Local server startup timed out')); }, 10000);
      child.once('error', e => { clearTimeout(timeout); reject(e); });
      child.once('exit', () => { clearTimeout(timeout); reject(new Error('Local server exited before readiness')); });
      let output = '';
      child.stdout.on('data', c => { output += c; const m = output.match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(timeout); resolve(m[0]); } });
    });
  }
  t.after(async () => {
    await stop();
    // Only remove the mkdtemp directory inside the OS temporary directory.
    const rel = path.relative(fs.realpathSync(os.tmpdir()), fs.realpathSync(dir));
    assert.ok(rel.startsWith('intech-smoke-') && !rel.includes(path.sep));
    fs.rmSync(dir, { recursive: true });
  });
  async function request(route, body, token, method) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(base + '/api/' + route, { method: method || (body === undefined ? 'GET' : 'POST'), headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    return { status: r.status, data };
  }
  let director, staff, sale, viewer, fileId;
  const password = crypto.randomBytes(18).toString('base64url');
  await t.test('server starts, home/assets respond with correct MIME and no private files', async () => {
    await start();
    const home = await fetch(base, { signal: AbortSignal.timeout(5000) });
    assert.equal(home.status, 200); assert.match(await home.text(), /<html/);
    assert.match((await fetch(base + '/mailtpl.js')).headers.get('content-type'), /javascript/);
    assert.match((await fetch(base + '/logo.png')).headers.get('content-type'), /image\/png/);
    for (const p of ['/.env.local', '/.data/dev-db.json', '/api/_lib', '/..%5c.env.local', '/..%2f.env.local', '/%2e%2e%5cpublic-other%5cfile', '/missing']) assert.equal((await fetch(base + p)).status, 404);
    const invalid = await fetch(base + '/api/login', { method: 'POST', body: '{broken' }); assert.equal(invalid.status, 400);
  });
  await t.test('public metadata is empty and protected APIs reject anonymous callers', async () => {
    const r = await request('data'); assert.equal(r.status, 200); assert.deepEqual(r.data.docs, {}); assert.equal(r.data.meta.setupAllowed, true);
    assert.equal((await request('rev')).status, 200);
    for (const route of ['backup', 'crm', 'mailcfg', 'ai', 'file']) assert.equal((await request(route)).status, 401);
    assert.equal((await request('data', { ops: [{ op: 'set', path: 'customers/anonymous', data: {} }] })).status, 401);
    assert.equal((await request('notify', { mode: 'info' })).status, 401);
  });
  await t.test('setup validates code and creates the first synthetic director exactly once', async () => {
    const body = { name: 'Giám đốc Demo', username: 'director-demo', password };
    assert.equal((await request('setup', body)).status, 403);
    const r = await request('setup', { ...body, code: env.SETUP_CODE }); assert.equal(r.status, 200); assert.equal(r.data.role, 'director'); assert.ok(r.data.token); director = r.data.token;
    assert.equal((await request('setup', { ...body, code: env.SETUP_CODE })).status, 403);
  });
  await t.test('valid login succeeds; wrong password and forged token are rejected', async () => {
    assert.equal((await request('login', { username: 'director-demo', password: 'wrong-test-password' })).status, 401);
    const r = await request('login', { username: 'director-demo', password }); assert.equal(r.status, 200); assert.ok(r.data.token);
    assert.equal((await request('backup', undefined, 'forged-test-token')).status, 401);
  });
  await t.test('missing real CRM uses only the fictional Local fixture; sample can be imported and updated', async () => {
    assert.equal(fs.existsSync(path.join(dir, 'data', 'du-lieu-crm.json')), false);
    const r = await request('crm', undefined, director); assert.equal(r.status, 200); assert.deepEqual(r.data, JSON.parse(sample));
    assert.equal((await request('backup', { docs: r.data }, director)).status, 200);
    const updated = await request('data', { ops: [{ op: 'update', path: 'customers/demo-isv', data: { note: 'Cập nhật giả lập' } }] }, director); assert.equal(updated.status, 200);
    const all = await request('data?epoch=-1', undefined, director); assert.equal(all.data.docs['customers/demo-isv'].note, 'Cập nhật giả lập'); staff = all.data.docs['cfg/staff'];
    assert.equal((await request('data', { ops: [{ op: 'set', path: '../outside', data: {} }] }, director)).status, 403);
  });
  await t.test('backup exports synthetic docs and supports non-destructive import', async () => {
    const r = await request('backup', undefined, director); assert.equal(r.status, 200); assert.ok(r.data.docs['customers/demo-isv']);
    const copy = { ...r.data.docs['customers/demo-isv'], name: 'Khách hàng giả lập khôi phục' };
    assert.equal((await request('backup', { docs: { 'customers/demo-restored': copy } }, director)).status, 200);
    assert.ok((await request('backup', undefined, director)).data.docs['customers/demo-restored']);
  });
  await t.test('synthetic staff, passwords, company read/write and viewer restrictions', async () => {
    staff.members.push({ key: 'sale-demo', username: 'sale-demo', name: 'Nhân sự Demo', role: 'sale', co: 'ISV', active: true }, { key: 'viewer-demo', username: 'viewer-demo', name: 'Người xem Demo', role: 'viewer', co: 'ISV', active: true }, { key: 'insti-demo', username: 'insti-demo', name: 'Nhân sự INSTI Demo', role: 'sale', co: 'INSTI', active: true });
    assert.equal((await request('data', { ops: [{ op: 'set', path: 'cfg/staff', data: staff }] }, director)).status, 200);
    for (const key of ['sale-demo', 'viewer-demo', 'insti-demo']) assert.equal((await request('password', { key, password }, director)).status, 200);
    sale = (await request('login', { username: 'sale-demo', password })).data.token;
    viewer = (await request('login', { username: 'viewer-demo', password })).data.token;
    assert.ok(sale); assert.ok(viewer);
    const docs = (await request('data?epoch=-1', undefined, sale)).data.docs;
    assert.ok(docs['customers/demo-isv']); assert.equal(docs['customers/demo-insti'], undefined);
    assert.equal((await request('data', { ops: [{ op: 'update', path: 'customers/demo-insti', data: { note: 'no' } }] }, sale)).status, 403);
    assert.equal((await request('data', { ops: [{ op: 'update', path: 'customers/demo-isv', data: { note: 'no' } }] }, viewer)).status, 403);
    assert.equal((await request('backup', undefined, sale)).status, 403);
    assert.equal((await request('crm', undefined, viewer)).status, 403);
  });
  await t.test('synthetic attachment upload/download enforces authentication and company scope', async () => {
    const r = await request('file', { name: 'demo.txt', type: 'text/plain', data: Buffer.from('synthetic attachment').toString('base64') }, sale);
    assert.equal(r.status, 200); fileId = r.data.id;
    const download = await fetch(base + '/api/file?id=' + fileId + '&t=' + encodeURIComponent(sale)); assert.equal(download.status, 200); assert.equal(await download.text(), 'synthetic attachment');
    assert.equal((await request('file?id=' + fileId)).status, 401);
    const other = (await request('login', { username: 'insti-demo', password })).data.token;
    assert.ok(other);
    assert.equal((await request('file?id=' + fileId + '&t=' + encodeURIComponent(other))).status, 403);
    assert.equal((await request('file', { name: 'demo.txt', data: 'ZGVtbw==' }, viewer)).status, 403);
    // The baseline backup intentionally excludes files; record this limitation in docs.
    const backup = (await request('backup', undefined, director)).data;
    assert.equal(backup.files, undefined);
  });
  await t.test('AI cannot call a provider despite inherited synthetic API credentials', async () => {
    const ready = await request('ai', undefined, director); assert.equal(ready.data.ready, false);
    assert.equal((await request('ai', { action: 'chat', messages: [{ role: 'user', content: 'Demo' }] }, director)).status, 503);
    assert.equal((await request('ai', { action: 'care', text: 'Chia sẻ giả lập' }, sale)).status, 200);
    assert.equal((await request('ai?care=1', undefined, sale)).status, 403);
    assert.equal((await request('ai?care=1', undefined, director)).data.list.length, 1);
  });
  await t.test('SMTP verify is skipped and notification writes only to the temporary outbox', async () => {
    assert.equal((await request('mailcfg', { scope: 'system', email: 'sender@example.invalid', password: 'synthetic-test-only', host: 'smtp.example.invalid' }, director)).status, 200);
    const members = staff.members.map(m => m.role === 'director' ? { ...m, email: 'director@example.invalid' } : m);
    assert.equal((await request('data', { ops: [{ op: 'set', path: 'cfg/staff', data: { members } }] }, director)).status, 200);
    const r = await request('notify', { mode: 'test' }, director); assert.equal(r.status, 200); assert.equal(r.data.dry, true); assert.equal(r.data.sent, 0);
    const outbox = JSON.parse(fs.readFileSync(path.join(path.dirname(db), 'outbox.json'), 'utf8')); assert.equal(outbox.length, 1);
    assert.equal(fs.existsSync(attempted), false);
  });
  await t.test('password changes revoke old sessions and new password works', async () => {
    const next = crypto.randomBytes(18).toString('base64url');
    const r = await request('password', { self: true, oldPassword: password, password: next }, sale); assert.equal(r.status, 200); assert.ok(r.data.session.token);
    assert.equal((await request('crm', undefined, sale)).status, 401);
    assert.equal((await request('login', { username: 'sale-demo', password: next })).status, 200);
  });
  await t.test('database survives server restart and no outbound network was attempted', async () => {
    await stop(); await start();
    const r = await request('login', { username: 'director-demo', password }); assert.equal(r.status, 200);
    assert.ok((await request('backup', undefined, r.data.token)).data.docs['customers/demo-restored']);
    assert.equal(fs.existsSync(attempted), false);
    assert.ok(fs.existsSync(db));
  });
  await t.test('missing sample produces a controlled response without touching real CRM', async () => {
    fs.renameSync(path.join(dir, 'data', 'du-lieu-crm.example.json'), path.join(dir, 'data', 'fixture.saved'));
    const r = await request('crm', undefined, director); assert.equal(r.status, 503); assert.equal(r.data.code, 'crm_unavailable');
  });
  await t.test('Production without real CRM does not substitute the sample', () => {
    fs.writeFileSync(path.join(dir, 'data', 'du-lieu-crm.example.json'), sample);
    const code = `const L=require(${JSON.stringify(path.join(root, 'api', '_lib.js'))});L.me=async()=>({role:'director'});const handler=require(${JSON.stringify(path.join(root, 'api', 'crm.js'))});const res={setHeader(){},status(n){this.statusCode=n;return this},json(o){if(this.statusCode!==503||o.code!=='crm_unavailable')process.exitCode=1;else process.stdout.write('PASS')}};handler({method:'GET',headers:{}},res);`;
    const r = spawnSync(process.execPath, ['--require', blocker, '-e', code], { cwd: dir, env: { ...env, APP_MODE: '', NODE_ENV: 'production' }, encoding: 'utf8' });
    assert.equal(r.status, 0); assert.equal(r.stdout, 'PASS'); assert.equal(fs.existsSync(attempted), false);
  });
  await t.test('corrupt Local database is reported and preserved, never silently replaced', () => {
    const bad = path.join(dir, 'corrupt.json'); fs.writeFileSync(bad, '{invalid');
    const code = `const L=require(${JSON.stringify(path.join(root, 'api', '_lib.js'))});(async()=>{for(let i=0;i<2;i++){try{await L.redis([['INCR','rev']]);process.exitCode=1}catch(e){}}})();`;
    const r = spawnSync(process.execPath, ['--require', blocker, '-e', code], { cwd: dir, env: { ...env, DEV_DB_FILE: bad }, encoding: 'utf8' });
    assert.equal(r.status, 0); assert.equal(fs.readFileSync(bad, 'utf8'), '{invalid');
  });
  await t.test('SMTP transport is blocked directly and Production Redis cannot fall back to JSON', () => {
    const localCode = `const M=require(${JSON.stringify(path.join(root, 'api', '_mail.js'))});try{M.transport({});process.exitCode=1}catch(e){if(e.code!=='offline')process.exitCode=1}M.verify({}).then(x=>{if(!x.skipped)process.exitCode=1});`;
    assert.equal(spawnSync(process.execPath, ['--require', blocker, '-e', localCode], { cwd: dir, env }).status, 0);
    const prodEnv = { ...env, NODE_ENV: 'production', APP_MODE: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' };
    const prodCode = `const L=require(${JSON.stringify(path.join(root, 'api', '_lib.js'))});L.redis([['INCR','rev']]).then(()=>{process.exitCode=1},()=>process.stdout.write('PASS'));`;
    const before = fs.readFileSync(db);
    const r = spawnSync(process.execPath, ['--require', blocker, '-e', prodCode], { cwd: dir, env: prodEnv, encoding: 'utf8' });
    assert.equal(r.status, 0); assert.equal(r.stdout, 'PASS'); assert.deepEqual(fs.readFileSync(db), before); assert.equal(fs.existsSync(attempted), false);
  });
});
