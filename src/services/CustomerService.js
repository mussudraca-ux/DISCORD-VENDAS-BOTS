class CustomerService {
  constructor(db) { this.stores = db?.stores || db; }
  _s() { return this.stores; }
  async upsert(user, patch = {}) {
    let out;
    await this._s().customers.update((all) => {
      const prev = all[user.id] || { id: user.id, createdAt: new Date().toISOString(), orders: 0, spent: 0 };
      out = { ...prev, username: user.username, tag: user.tag || user.username, avatar: user.displayAvatarURL?.() || prev.avatar || null, ...patch, updatedAt: new Date().toISOString() };
      all[user.id] = out; return all;
    });
    return out;
  }
  async recordPurchase(userId, amount) {
    await this._s().customers.update((all) => {
      const c = all[userId] || { id: userId, createdAt: new Date().toISOString(), orders: 0, spent: 0 };
      c.orders = Number(c.orders || 0) + 1;
      c.spent = Number((Number(c.spent || 0) + Number(amount || 0)).toFixed(2));
      c.lastPurchaseAt = new Date().toISOString();
      all[userId] = c; return all;
    });
  }
  async get(userId) { return (await this._s().customers.read() || {})[userId] || null; }
  async list() { return Object.values(await this._s().customers.read() || {}); }
}
module.exports = { CustomerService };
