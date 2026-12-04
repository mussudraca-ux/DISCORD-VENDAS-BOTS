const { uid } = require('../utils/ids');

class ProductService {
  constructor(db) {
    this.stores = db?.stores || db;
  }
  _s() { return this.stores; }

  normalizeProduct(p){
    if(!p) return null;
    const plans = Array.isArray(p.plans)&&p.plans.length ? p.plans : (Array.isArray(p.variations)?p.variations:[]);
    const normPlans = plans.map((pl,i)=>({ id: pl.id||`plan_${i+1}`, name: pl.name||`Plano ${i+1}`, priceCents: Number(pl.priceCents ?? Math.round(Number(pl.price||0)*100)), active: pl.active !== false, delivery: pl.delivery || p.delivery || {type:'text', payload:{text:'Obrigado pela compra!'}}, stockPolicy: pl.stockPolicy || (pl.delivery?.type==='key'?'keys':'infinite') }));
    return { ...p, plans: normPlans, variations: normPlans, active: p.active !== false, type: p.type || normPlans[0]?.delivery?.type || 'text' };
  }

  async create(data) {
    const id = uid('prd');
    const now = new Date().toISOString();
    const plans = Array.isArray(data.plans)?data.plans:[];
    const p = this.normalizeProduct({
      id, name: data.name, description: data.description || '', image: data.image || null, banner: data.banner || data.image || null, active: data.active !== false, plans,
      delivery: data.delivery || plans[0]?.delivery || { type: 'text', payload: { text: 'Obrigado pela compra!' } },
      createdAt: now, updatedAt: now,
    });
    await this._s().products.update((all) => { all[id] = p; return all; });
    return p;
  }

  async list() { const all = Object.values(await this._s().products.read() || {}); return all.map(p=>this.normalizeProduct(p)).filter(Boolean); }
  async getById(id) { return this.normalizeProduct((await this._s().products.read() || {})[id]); }

  async update(id, patch) {
    let out = null;
    await this._s().products.update((all) => {
      if (!all[id]) return all;
      all[id] = this.normalizeProduct({ ...all[id], ...patch, updatedAt: new Date().toISOString() });
      out = all[id];
      return all;
    });
    return out;
  }

  async remove(id) {
    await this._s().products.update((all) => { delete all[id]; return all; });
  }

  async duplicate(id) {
    const src = await this.getById(id);
    if (!src) return null;
    return this.create({ ...src, name: `${src.name} (cópia)`, active: false });
  }

  async setVariationStock(productId, variationId, stockItems) {
    let result = null;
    await this._s().products.update((all) => {
      const p = all[productId]; if (!p) return all;
      const v = (p.variations || []).find(x => x.id === variationId); if (!v) return all;
      v.stockItems = stockItems;
      p.updatedAt = new Date().toISOString();
      result = v;
      return all;
    });
    return result;
  }

  async upsertVariation(productId, variation) {
    let result = null;
    await this._s().products.update((all) => {
      const p = all[productId]; if (!p) return all;
      p.variations = Array.isArray(p.variations) ? p.variations : [];
      const v = { stockItems: Array.isArray(variation.stockItems) ? variation.stockItems : [], ...variation };
      const idx = p.variations.findIndex(x => x.id === v.id);
      if (idx >= 0) p.variations[idx] = v; else p.variations.push(v);
      p.updatedAt = new Date().toISOString();
      result = v;
      return all;
    });
    return result;
  }
}

module.exports = { ProductService };
