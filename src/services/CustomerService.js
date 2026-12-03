class CustomerService {
  constructor(db) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; }
  async upsert(user, patch = {}) {
    let out;
    await this.db.stores.customers.update((all) => {
      const prev = all[user.id] || { id: user.id, createdAt: new Date().toISOString(), orders: 0, spent: 0 };
      out = { ...prev, username: user.username, tag: user.tag || user.username, avatar: user.displayAvatarURL?.() || prev.avatar || null, ...patch, updatedAt: new Date().toISOString() };
      all[user.id] = out; return all;
    });
    return out;
  }
  async recordPurchase(userId, amount) {
    await this.db.stores.customers.update((all) => {
      const c = all[userId] || { id: userId, createdAt: new Date().toISOString(), orders: 0, spent: 0 };
      c.orders = Number(c.orders || 0) + 1;
      c.spent = Number((Number(c.spent || 0) + Number(amount || 0)).toFixed(2));
      c.lastPurchaseAt = new Date().toISOString();
      all[userId] = c; return all;
    });
  }
  async get(userId) { return (await this.db.stores.customers.read())[userId] || null; }
  async list() { return Object.values(await this.db.stores.customers.read()); }
}
module.exports = { CustomerService };
