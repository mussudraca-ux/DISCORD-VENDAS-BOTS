class StockService {
  constructor(db) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; }

  async addKeys(productId, variationId, keys) {
    const clean = [...new Set(keys.map(k => String(k).trim()).filter(Boolean))];
    let added = 0;
    await this.db.stores.products.update((all) => {
      const p = all[productId]; if (!p) throw new Error('Produto não encontrado');
      const v = (p.variations || []).find(x => x.id === variationId);
      if (!v) throw new Error('Variação não encontrada');
      v.stockItems = Array.isArray(v.stockItems) ? v.stockItems : [];
      for (const k of clean) { if (!v.stockItems.includes(k)) { v.stockItems.push(k); added++; } }
      p.updatedAt = new Date().toISOString();
      return all;
    });
    return { added };
  }

  async reserveKey(productId, variationId) {
    let key = null;
    await this.db.stores.products.update((all) => {
      const p = all[productId]; if (!p) throw new Error('Produto não encontrado');
      const v = (p.variations || []).find(x => x.id === variationId);
      if (!v) throw new Error('Variação não encontrada');
      v.stockItems = Array.isArray(v.stockItems) ? v.stockItems : [];
      key = v.stockItems.shift() || null;
      p.updatedAt = new Date().toISOString();
      return all;
    });
    return key;
  }

  async returnKey(productId, variationId, key) {
    if (!key) return;
    await this.db.stores.products.update((all) => {
      const p = all[productId]; if (!p) return all;
      const v = (p.variations || []).find(x => x.id === variationId);
      if (!v) return all;
      v.stockItems = Array.isArray(v.stockItems) ? v.stockItems : [];
      if (!v.stockItems.includes(key)) v.stockItems.unshift(key);
      p.updatedAt = new Date().toISOString();
      return all;
    });
  }

  async count(productId, variationId) {
    const p = (await this.db.stores.products.read())[productId];
    const v = p?.variations?.find(x => x.id === variationId);
    return Array.isArray(v?.stockItems) ? v.stockItems.length : 0;
  }
}

module.exports = { StockService };
