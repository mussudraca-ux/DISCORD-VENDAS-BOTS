const { uid } = require('../utils/ids');

class LogService {
  constructor(db, client, env) { this.db = db; this.client = client; this.env = env; }
  async add(type, message, meta = {}) {
    const entry = { id: uid('log'), type, message, meta, at: new Date().toISOString() };
    await this.db.stores.logs.update((all) => { all.unshift(entry); all.splice(500); return all; });
    const channelId = this.env.LOG_CHANNEL_ID;
    if (channelId && this.client) {
      try { const ch = await this.client.channels.fetch(channelId).catch(() => null); if (ch) await ch.send({ content: `[\`${type}\`] ${message}`.slice(0, 1900) }); } catch {}
    }
    return entry;
  }
  async list(limit = 50) { return (await this.db.stores.logs.read()).slice(0, limit); }
}
module.exports = { LogService };
