const { uid } = require('../utils/ids');

class LogService {
  constructor(db, client, env) {
    this.db = db;
    this.stores = (db && db.stores) ? db.stores : db;
    this.client = client;
    this.env = env;
  }
  async add(type, message, meta = {}) {
    const entry = { id: uid('log'), type, message, meta, at: new Date().toISOString() };
    try {
      await this.stores.logs.update((all) => {
        const arr = Array.isArray(all) ? all : [];
        arr.unshift(entry);
        arr.splice(500);
        return arr;
      });
    } catch (e) {
      console.error('[LogService] persist failed', e?.message || e);
    }
    const channelId = this.env?.LOG_CHANNEL_ID;
    if (channelId && this.client) {
      try {
        const ch = await this.client.channels.fetch(channelId).catch(() => null);
        if (ch) await ch.send({ content: `[\`${type}\`] ${message}`.slice(0, 1900) });
      } catch {}
    }
    return entry;
  }
  async list(limit = 50) {
    try {
      const all = await this.stores.logs.read();
      return (Array.isArray(all) ? all : []).slice(0, limit);
    } catch { return []; }
  }
}
module.exports = { LogService };
