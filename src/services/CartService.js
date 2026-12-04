const { uid } = require('../utils/ids');
const { CART_STATUS } = require('../config/constants');

class CartService {
  constructor(db, env) {
    this.stores = db?.stores || db;
    this.env = env;
    this.timers = new Map();
  }
  _s() { return this.stores; }

  async create(payload) {
    const id = uid('cart');
    const now = Date.now();
    const cart = { id, userId: payload.userId, guildId: payload.guildId, channelId: payload.channelId || null, items: payload.items || [], couponCode: null, discount: 0, status: CART_STATUS.OPEN, createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(), expiresAt: new Date(now + Number(this.env?.CART_TTL_MS || 900000)).toISOString() };
    await this._s().carts.update((all) => { all[id] = cart; return all; });
    this.scheduleExpiry(cart);
    return cart;
  }

  async get(id) { return (await this._s().carts.read() || {})[id] || null; }

  async save(cart) {
    cart.updatedAt = new Date().toISOString();
    await this._s().carts.update((all) => { all[cart.id] = cart; return all; });
    this.scheduleExpiry(cart);
    return cart;
  }

  scheduleExpiry(cart) {
    const old = this.timers.get(cart.id);
    if (old) clearTimeout(old);
    if (!cart?.expiresAt || ![CART_STATUS.OPEN, CART_STATUS.CHECKOUT].includes(cart.status)) return;
    const ms = new Date(cart.expiresAt).getTime() - Date.now();
    if (ms <= 0) return;
    const t = setTimeout(() => { this.expire(cart.id).catch(() => null); }, Math.min(ms, 2_147_483_647));
    if (t.unref) t.unref();
    this.timers.set(cart.id, t);
  }

  rehydrateTimers(carts) {
    for (const c of carts || []) this.scheduleExpiry(c);
  }

  async expire(id) {
    const cart = await this.get(id);
    if (!cart || ![CART_STATUS.OPEN, CART_STATUS.CHECKOUT].includes(cart.status)) return null;
    cart.status = CART_STATUS.EXPIRED;
    cart.updatedAt = new Date().toISOString();
    await this.save(cart);
    return cart;
  }

  async expireOld() {
    const all = Object.values(await this._s().carts.read() || {});
    const now = Date.now();
    const expired = [];
    for (const c of all) {
      if (![CART_STATUS.OPEN, CART_STATUS.CHECKOUT].includes(c.status)) continue;
      const t = new Date(c.expiresAt).getTime();
      if (Number.isFinite(t) && t <= now) {
        const out = await this.expire(c.id);
        if (out) expired.push(out);
      }
    }
    return expired;
  }
}
module.exports = { CartService };
