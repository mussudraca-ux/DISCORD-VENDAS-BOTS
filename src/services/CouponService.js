const { uid } = require('../utils/ids');

class CouponService {
  constructor(db) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; }

  async list() { return Object.values(await this.db.stores.coupons.read()); }
  async getByCode(code) {
    const all = await this.db.stores.coupons.read();
    return Object.values(all).find(c => c.code.toUpperCase() === String(code).toUpperCase()) || null;
  }

  async create(data) {
    const id = uid('cup');
    const coupon = {
      id, code: String(data.code).trim().toUpperCase(), type: data.type || 'percent', // percent|fixed
      value: Number(data.value || 0), maxUses: Number(data.maxUses || 0),
      usedCount: 0, expiresAt: data.expiresAt || null, active: data.active !== false,
      minAmount: Number(data.minAmount || 0), createdAt: new Date().toISOString(),
    };
    await this.db.stores.coupons.update((all) => { all[id] = coupon; return all; });
    return coupon;
  }

  async validate(code, amount) {
    const c = await this.getByCode(code);
    if (!c || !c.active) return { ok: false, reason: 'Cupom inválido.' };
    if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return { ok: false, reason: 'Cupom expirado.' };
    if (c.maxUses > 0 && c.usedCount >= c.maxUses) return { ok: false, reason: 'Cupom esgotado.' };
    if (amount < c.minAmount) return { ok: false, reason: `Valor mínimo: R$ ${c.minAmount.toFixed(2)}.` };
    const discount = c.type === 'percent' ? Math.min(amount, amount * (c.value / 100)) : Math.min(amount, c.value);
    return { ok: true, coupon: c, discount: Number(discount.toFixed(2)), total: Number((amount - discount).toFixed(2)) };
  }

  async consume(id) {
    await this.db.stores.coupons.update((all) => { if (all[id]) all[id].usedCount = Number(all[id].usedCount || 0) + 1; return all; });
  }
}

module.exports = { CouponService };
