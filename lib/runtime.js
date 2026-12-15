'use strict';
const path = require('path');

// dev-server.js forces Local/Test before any API module is loaded.
const production = !!process.env.VERCEL || process.env.NODE_ENV === 'production';
const offline = !production && (['local', 'test'].includes(process.env.APP_MODE) || process.env.NODE_ENV === 'test');
const databaseFile = path.resolve(process.env.DEV_DB_FILE || path.join(process.cwd(), '.data', 'sandbox', 'dev-db.json'));
const outboxFile = path.join(path.dirname(databaseFile), 'outbox.json');

module.exports = { offline, production, databaseFile, outboxFile };
