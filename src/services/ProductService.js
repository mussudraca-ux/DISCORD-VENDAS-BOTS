const { uid } = require('../utils/ids');

class ProductService {
  constructor(db) { this.db = db; this.stores = (db && db.stores) ? db.stores : db; if (this.db) this.db.stores = this.stores; }

  normalizeProduct(p){
    if(!p) return null;
    const plans = Array.isArray(p.plans)&&p.plans.length ? p.plans : (Array.isArray(p.variations)?p.variations:[]);
    const normPlans = plans.map((pl,i)=>({ id: pl.id||`plan_${i+1}`, name: pl.name||'Padr?o', price: Number(pl.price ?? p.price ?? 0), active: pl.active!==false, stock: pl.stock }));
    return { ...p, plans: normPlans, variations: normPlans, price: Number(p.price ?? normPlans[0]?.price ?? 0), active: p.active!==false && p.status!=='inactive' };
  }
  async list() { return Object.values(await this.db.stores.products.read()).map(p=>this.normalizeProduct(p)).filter(Boolean); }
  async get(id) { return this.normalizeProduct((await this.db.stores.products.read())[id] || null); }
  async getById(id) { return this.get(id); }

  async create(data) {
    const id = uid('prod');
    const now = new Date().toISOString();
    const product = {
      id, name: data.name, description: data.description || '', price: Number(data.price || 0),
      image: data.image || '', banner: data.banner || '', thumbnail: data.thumbnail || data.image || '',
      category: data.category || 'Geral', status: data.status || 'active',
      deliveryType: data.deliveryType || 'license_key',
      deliveryConfig: { instructions: '', fileUrl: '', driveUrl: '', ...(data.deliveryConfig || {}) },
      buyerRoleId: data.buyerRoleId || '', emoji: data.emoji || '📦',
      variations: Array.isArray(data.variations) ? data.variations : [],
      createdAt: now, updatedAt: now, stats: { salesCount: 0, totalRevenue: 0 },
    };
    product.variations = product.plans;
    await this.db.stores.products.update((all) => { all[id] = product; return all; });
    return this.normalizeProduct(product);
  }

  async update(id, patch) {
    let updated;
    await this.db.stores.products.update((all) => {
      if (!all[id]) throw new Error('Produto não encontrado');
      all[id] = { ...all[id], ...patch, id, updatedAt: new Date().toISOString() };
      updated = all[id];
      return all;
    });
    return updated;
  }

  async remove(id) {
    await this.db.stores.products.update((all) => { delete all[id]; return all; });
  }

  async setVariation(productId, variation) {
    let result;
    await this.db.stores.products.update((all) => {
      const p = all[productId];
      if (!p) throw new Error('Produto não encontrado');
      p.variations = p.variations || [];
      const idx = p.variations.findIndex(v => v.id === variation.id);
      const v = {
        id: variation.id || uid('var'),
        name: variation.name,
        price: Number(variation.price || 0),
        status: variation.status || 'active',
        stockItems: Array.isArray(variation.stockItems) ? variation.stockItems : (idx >= 0 ? p.variations[idx].stockItems : []),
      };
      if (idx >= 0) p.variations[idx] = v; else p.variations.push(v);
      p.updatedAt = new Date().toISOString();
      result = v;
      return all;
    });
    return result;
  }
}

module.exports = { ProductService };
