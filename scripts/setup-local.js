'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const file = path.join(__dirname, '..', '.env.development.local');
const content = [
  '# Local sandbox only. Never commit this file.',
  'APP_MODE=local',
  'PORT=3000',
  'DEV_DB_FILE=.data/sandbox/dev-db.json',
  'AUTH_SECRET=' + crypto.randomBytes(32).toString('hex'),
  'SETUP_CODE=' + crypto.randomBytes(18).toString('hex'),
  '',
].join('\n');
try {
  fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 });
  console.log('Đã tạo .env.development.local. Đọc SETUP_CODE trong file bằng editor để khởi tạo tài khoản thử nghiệm.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('Đã có .env.development.local; giữ nguyên cấu hình.');
}
