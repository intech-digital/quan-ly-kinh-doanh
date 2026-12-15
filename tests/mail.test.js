'use strict';
// Exercise the SMTP client entirely in memory. Any real fetch/TCP/TLS attempt fails.
require('./helpers/block-network.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Duplex } = require('node:stream');
const crypto = require('node:crypto');
// Node's test runner isolates this file in its own process. Do not inherit operator credentials.
for (const key of Object.keys(process.env)) if (/^(KV_|UPSTASH_|SMTP_|ANTHROPIC_|VERCEL|AUTH_SECRET|SETUP_CODE|CRON_SECRET|MAIL_VERIFY|DEV_DB_FILE|NETWORK_ATTEMPTS_FILE)/.test(key)) delete process.env[key];
process.env.NODE_ENV = '';
process.env.APP_MODE = '';
process.env.AUTH_SECRET = crypto.randomBytes(32).toString('hex');
process.env.MAIL_VERIFY = '1';
const nodemailer = require('nodemailer');
const M = require('../api/_mail');
const TP = require('../public/mailtpl');
const createTransport = nodemailer.createTransport;
const sender = { email: 'sender@example.invalid', pass: crypto.randomBytes(18).toString('hex'), host: 'smtp.example.invalid', port: 465 };

class FakeSMTP extends Duplex {
  constructor(rejectAuth = false, rejectRecipient = false) {
    super();
    this.rejectAuth = rejectAuth;
    this.rejectRecipient = rejectRecipient;
    this.commands = [];
    this.pending = '';
    this.dataMode = false;
    this.message = '';
    this.authenticated = false;
    // Buffer the greeting until Nodemailer attaches its data listener.
    this.push('220 smtp.example.invalid ESMTP fixture\r\n');
  }
  _read() {}
  setTimeout() { return this; }
  _write(chunk, encoding, done) {
    this.pending += chunk.toString();
    let index;
    while ((index = this.pending.indexOf('\r\n')) >= 0) {
      const line = this.pending.slice(0, index);
      this.pending = this.pending.slice(index + 2);
      if (this.dataMode) {
        if (line === '.') { this.dataMode = false; this.push('250 2.0.0 queued fixture\r\n'); }
        else this.message += line + '\r\n';
        continue;
      }
      const command = line.split(' ')[0];
      this.commands.push(command); // Never retain/log AUTH credentials.
      if (command === 'EHLO') this.push('250-smtp.example.invalid\r\n250 AUTH PLAIN\r\n');
      else if (command === 'AUTH') {
        this.authenticated = !this.rejectAuth;
        this.push(this.rejectAuth ? '535 5.7.8 Authentication rejected\r\n' : '235 2.7.0 Authenticated\r\n');
      } else if (command === 'MAIL') this.push('250 2.1.0 Sender accepted\r\n');
      else if (command === 'RCPT') this.push(this.rejectRecipient ? '550 5.1.1 Unknown recipient\r\n' : '250 2.1.5 Recipient accepted\r\n');
      else if (command === 'DATA') { this.dataMode = true; this.push('354 End with dot\r\n'); }
      else if (command === 'QUIT') { this.push('221 Bye\r\n'); this.push(null); }
      else this.push('500 Unsupported fixture command\r\n');
    }
    done();
  }
}

function useFakeSMTP(t, { rejectAuth = false, rejectRecipient = false } = {}) {
  const sockets = [], options = [];
  t.after(() => { nodemailer.createTransport = createTransport; sockets.forEach(s => s.destroy()); });
  nodemailer.createTransport = config => {
    options.push(config);
    return createTransport({ ...config, getSocket: (opts, callback) => {
      const socket = new FakeSMTP(rejectAuth, rejectRecipient);
      sockets.push(socket);
      callback(null, { connection: socket, secured: true }); // Simulate a pre-secured socket, never disable TLS validation.
    } });
  };
  return { sockets, options };
}

test('Nodemailer compatibility without external services', { timeout: 10000 }, async t => {
  await t.test('CommonJS import and Vietnamese notification MIME/envelope remain compatible', async () => {
    assert.equal(typeof nodemailer.createTransport, 'function');
    const rendered = TP.render({ name: 'Nhân sự Demo', scope: 'self', rows: [{ d: { name: 'Cơ hội giả lập', cid: 'demo', stage: 'moi', value: 1000000 }, a: [['over', 'Quá hạn giả lập', 'Liên hệ giả lập']] }], custName: () => 'Khách hàng Demo', team: [], blocks: [], app: 'https://app.example.invalid', t: '2026-12-15' });
    assert.equal(rendered.count, 1);
    const transport = createTransport({ streamTransport: true, buffer: true });
    const info = await transport.sendMail({ from: '"Cảnh báo kinh doanh INTECH" <sender@example.invalid>', to: 'recipient@example.invalid', subject: rendered.subject, html: rendered.html });
    assert.deepEqual(info.envelope, { from: 'sender@example.invalid', to: ['recipient@example.invalid'] });
    assert.ok(Buffer.isBuffer(info.message));
    assert.match(info.message.toString(), /Content-Type: text\/html; charset=utf-8/i);
    assert.match(info.message.toString(), /Subject: =\?UTF-8\?/i);
  });
  await t.test('application transport preserves SMTP 465 TLS and 587 STARTTLS configuration', t => {
    const fixture = useFakeSMTP(t);
    for (const port of [465, 587]) {
      const transport = M.transport({ ...sender, port });
      transport.close();
      const config = fixture.options.at(-1);
      assert.equal(config.host, sender.host); assert.equal(config.port, port);
      assert.equal(config.secure, port === 465); assert.equal(config.connectionTimeout, 15000);
      assert.equal(config.auth.user, sender.email); assert.ok(config.auth.pass === sender.pass);
      assert.equal(config.tls?.rejectUnauthorized, undefined);
    }
    assert.equal(fixture.sockets.length, 0);
  });
  await t.test('encrypted mailbox verification authenticates using in-memory SMTP', async t => {
    const fixture = useFakeSMTP(t);
    const result = await M.verify({ email: sender.email, host: sender.host, port: 465, enc: M.encrypt(sender.pass) });
    assert.deepEqual(result, { ok: true });
    assert.equal(fixture.sockets.length, 1); assert.equal(fixture.sockets[0].authenticated, true);
  });
  await t.test('application transport sends HTML through actual SMTP client to an in-memory peer', async t => {
    const fixture = useFakeSMTP(t);
    const transport = M.transport(sender);
    t.after(() => transport.close());
    const info = await transport.sendMail({ from: sender.email, to: 'recipient@example.invalid', subject: 'Cảnh báo giả lập', html: '<p>Nội dung giả lập</p>' });
    assert.deepEqual(info.accepted, ['recipient@example.invalid']);
    assert.deepEqual(info.rejected, []);
    assert.deepEqual(fixture.sockets[0].commands.slice(0, 5), ['EHLO', 'AUTH', 'MAIL', 'RCPT', 'DATA']);
    assert.match(fixture.sockets[0].message, /Content-Type: text\/html/i);
  });
  await t.test('rejected SMTP authentication produces a controlled failure without leaking credentials', async t => {
    useFakeSMTP(t, { rejectAuth: true });
    const result = await M.verify({ email: sender.email, host: sender.host, port: 465, enc: M.encrypt(sender.pass) });
    assert.equal(result.ok, false); assert.match(result.error, /sai email/);
    assert.equal(result.error.includes(sender.pass), false);
  });
  await t.test('rejected recipient is reported as delivery failure', async t => {
    useFakeSMTP(t, { rejectRecipient: true });
    const transport = M.transport(sender);
    t.after(() => transport.close());
    await assert.rejects(transport.sendMail({ from: sender.email, to: 'missing@example.invalid', subject: 'Demo', html: '<p>Demo</p>' }), e => e.code === 'EENVELOPE' && e.rejected.includes('missing@example.invalid'));
  });
});
