const { uid } = require('../utils/ids');
const { CART_STATUS } = require('../config/constants');

class CartService {
  constructor(db, env) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; this.env = env; this.timers = new Map(); }

  async create(payload) {
    const id = uid('cart');
    const now = Date.now();
    const cart = { id, status: CART_STATUS.OPEN, ...payload, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + this.env.CART_TTL_MIN * 60000).toISOString() };
    await this.db.stores.carts.update((all) => { all[id] = cart; return all; });
    this.schedule(cart);
    return cart;
  }
  async get(id) { return (await this.db.stores.carts.read())[id] || null; }
  async byChannel(channelId) { return Object.values(await this.db.stores.carts.read()).find(c => c.channelId === channelId && c.status === CART_STATUS.OPEN) || null; }
  async getOrCreate(userId, channelId, payload) { return (await this.byChannel(channelId)) || this.create({ userId, channelId, ...payload }); }
  async patch(id, patch) {
    let out;
    await this.db.stores.carts.update((all) => { if (!all[id]) throw new Error('Carrinho não encontrado'); all[id] = { ...all[id], ...patch }; out = all[id]; return all; });
    return out;
  }
  async close(id, status = CART_STATUS.CANCELLED) {
    const cart = await this.patch(id, { status, closedAt: new Date().toISOString() });
    const t = this.timers.get(id); if (t) clearTimeout(t); this.timers.delete(id);
    return cart;
  }
  schedule(cart) {
    const ms = new Date(cart.expiresAt).getTime() - Date.now();
    const t = setTimeout(() => this.expire(cart.id).catch(() => {}), Math.max(1000, ms));
    this.timers.set(cart.id, t);
  }
  async restoreTimers(onExpire) { this.onExpire = onExpire; const carts = Object.values(await this.db.stores.carts.read()).filter(c=>c.status===CART_STATUS.OPEN); for (const c of carts) this.schedule(c); }
  async expire(id) {
    const cart = await this.get(id); if (!cart || cart.status !== CART_STATUS.OPEN) return null;
    await this.close(id, CART_STATUS.EXPIRED);
    if (this.onExpire) await this.onExpire(cart);
    return cart;
  }

  async expireOld() {
    const raw = await this.db.stores.carts.read();
    const all = Array.isArray(raw) ? raw : Object.values(raw || {});
    const now = Date.now();
    const expired = [];
    for (const c of all) {
      if (!c || c.status !== CART_STATUS.OPEN) continue;
      const t = new Date(c.expiresAt || c.createdAt).getTime();
      if (Number.isFinite(t) && t <= now) {
        const out = await this.expire(c.id);
        if (out) expired.push(out);
      }
    }
    return expired;
  }
}
module.exports = { CartService };
