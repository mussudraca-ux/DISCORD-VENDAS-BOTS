const { uid } = require('../utils/ids');

class ProductService {
  constructor(db) { this.db = db; }

  async list() { return Object.values(await this.db.stores.products.read()); }
  async get(id) { return (await this.db.stores.products.read())[id] || null; }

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
    await this.db.stores.products.update((all) => { all[id] = product; return all; });
    return product;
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
