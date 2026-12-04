class StockService {
  constructor(db) { this.stores = db?.stores || db; }
  _s() { return this.stores; }

  async addKeys(productId, variationId, keys) {
    const clean = [...new Set(keys.map(k => String(k).trim()).filter(Boolean))];
    let added = 0;
    await this._s().products.update((all) => {
      const p = all[productId]; if (!p) return all;
      const v = (p.variations || []).find(x => x.id === variationId); if (!v) return all;
      v.stockItems = Array.isArray(v.stockItems) ? v.stockItems : [];
      for (const k of clean) { if (!v.stockItems.includes(k)) { v.stockItems.push(k); added += 1; } }
      p.updatedAt = new Date().toISOString();
      return all;
    });
    return added;
  }

  async reserveKey(productId, variationId) {
    let key = null;
    await this._s().products.update((all) => {
      const p = all[productId]; if (!p) return all;
      const v = (p.variations || []).find(x => x.id === variationId); if (!v) return all;
      v.stockItems = Array.isArray(v.stockItems) ? v.stockItems : [];
      key = v.stockItems.shift() || null;
      p.updatedAt = new Date().toISOString();
      return all;
    });
    return key;
  }

  async count(productId, variationId) {
    const p = (await this._s().products.read() || {})[productId];
    const v = p?.variations?.find(x => x.id === variationId);
    return Array.isArray(v?.stockItems) ? v.stockItems.length : 0;
  }
}
module.exports = { StockService };
