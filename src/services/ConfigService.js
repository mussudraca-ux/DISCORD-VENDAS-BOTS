class ConfigService {
  constructor(db) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; }
  async get() { return this.db.stores.config.read(); }
  async patch(patch) {
    return this.db.stores.config.update((cfg) => ({ ...cfg, ...patch, updatedAt: new Date().toISOString() }));
  }
  async set(path, value) {
    return this.db.stores.config.update((cfg) => {
      const keys = path.split('.'); let cur = cfg;
      for (let i=0;i<keys.length-1;i++){ cur[keys[i]] = cur[keys[i]] && typeof cur[keys[i]]==='object' ? cur[keys[i]] : {}; cur = cur[keys[i]]; }
      cur[keys[keys.length-1]] = value; cfg.updatedAt = new Date().toISOString(); return cfg;
    });
  }
}
module.exports = { ConfigService };
