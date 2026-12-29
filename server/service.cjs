const { createServer } = require('node:http');
const { isIP } = require('node:net');
const { readFileSync, writeFileSync, renameSync } = require('node:fs');
const { handler } = require('./fortune.cjs');

// One process owns the ledger. Charge before contacting the model, including
// failed calls. Never save prompts, identifiers, coordinates or responses.
function dailyQuota(file) {
  let usage = {};
  try {
    usage = JSON.parse(readFileSync(file, 'utf8'));
    if (!Number.isInteger(usage.total) || !Number.isInteger(usage.batches))
      throw Error('Invalid ledger');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  return (date, batch) => {
    if (usage.date !== date) usage = { date, total: 0, batches: 0 };
    if (usage.total >= 50 || (batch && usage.batches >= 12)) return false;
    usage.total++;
    if (batch) usage.batches++;
    writeFileSync(file + '.tmp', JSON.stringify(usage), { mode: 0o600 });
    renameSync(file + '.tmp', file);
    return true;
  };
}

function service(fortune) {
  const clients = new Map();
  let minute;
  return createServer(
    { requestTimeout: 15000, headersTimeout: 8000, maxHeaderSize: 8192 },
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      if (req.url !== '/api/fortune') return res.writeHead(404).end();
      if (!['HEAD', 'POST'].includes(req.method)) return res.writeHead(405).end();
      if (Number(req.headers['content-length']) > 4096) return res.writeHead(413).end();
      // Only the local tunnel connector can reach the listener from outside.
      const address = req.headers['cf-connecting-ip'];
      const client = isIP(address) ? address : req.socket.remoteAddress;
      const window = Math.floor(Date.now() / 60000);
      if (window !== minute) {
        clients.clear();
        minute = window;
      }
      const count = clients.get(client) || 0;
      if (count >= 30 || (!count && clients.size >= 1024)) return res.writeHead(429).end();
      clients.set(client, count + 1);
      fortune(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(503);
        res.end();
      });
    },
  );
}

if (require.main === module) {
  if (!process.env.DEEPSEEK_API_KEY || !process.env.STATE_DIRECTORY)
    throw Error('Missing service configuration');
  service(handler(dailyQuota(process.env.STATE_DIRECTORY + '/usage.json'))).listen(
    8058,
    '127.0.0.1',
  );
}
module.exports = { dailyQuota, service };
