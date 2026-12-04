const { uid } = require('../utils/ids');
class CouponService {
  constructor(db) { this.stores = db?.stores || db; }
  _s() { return this.stores; }
  async create(data) {
    const id = uid('cup');
    const c = { id, code: String(data.code||'').toUpperCase().trim(), type: data.type||'percent', value: Number(data.value||0), active: data.active !== false, maxUses: Number(data.maxUses||0)||null, used: 0, expiresAt: data.expiresAt||null, createdAt: new Date().toISOString() };
    await this._s().coupons.update(all => { all[id] = c; return all; });
    return c;
  }
  async getByCode(code) { const all = Object.values(await this._s().coupons.read() || {}); return all.find(c => c.code === String(code||'').toUpperCase().trim()) || null; }
  async validate(code, subtotal) {
    const c = await this.getByCode(code);
    if (!c || !c.active) return { ok:false, reason:'Cupom inválido.' };
    if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return { ok:false, reason:'Cupom expirado.' };
    if (c.maxUses && c.used >= c.maxUses) return { ok:false, reason:'Cupom esgotado.' };
    const discount = c.type === 'percent' ? Math.min(subtotal, subtotal * (c.value/100)) : Math.min(subtotal, c.value);
    return { ok:true, coupon:c, discount: Number(discount.toFixed(2)) };
  }
  async consume(id) { await this._s().coupons.update(all => { if(all[id]) all[id].used = Number(all[id].used||0)+1; return all; }); }
  async list() { return Object.values(await this._s().coupons.read() || {}); }
  async remove(id) { await this._s().coupons.update(all => { delete all[id]; return all; }); }
}
module.exports = { CouponService };
