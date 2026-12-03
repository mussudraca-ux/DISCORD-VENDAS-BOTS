const crypto = require('crypto');

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function txid() {
  return `TX${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function shortCode(len = 8) {
  return crypto.randomBytes(8).toString('base64url').replace(/[^A-Z0-9]/gi, '').slice(0, len).toUpperCase();
}

module.exports = { uid, txid, shortCode };
