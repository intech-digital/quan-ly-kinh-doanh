// Loaded only in test child processes, before application code.
'use strict';
const fs = require('fs');
const block = () => {
  if (process.env.NETWORK_ATTEMPTS_FILE) fs.writeFileSync(process.env.NETWORK_ATTEMPTS_FILE, 'blocked');
  throw new Error('Outbound network is forbidden in isolated tests');
};
global.fetch = block;
require('net').Socket.prototype.connect = block;
require('tls').connect = block;
