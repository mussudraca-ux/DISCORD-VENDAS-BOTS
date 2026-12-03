const { uid, txid } = require('../utils/ids');
const { ORDER_STATUS, PAYMENT_STATUS } = require('../config/constants');

class OrderService {
  constructor(db) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; }

  async create(payload) {
    const id = uid('ord');
    const now = new Date().toISOString();
    const item = payload.items?.[0] || payload;
    const order = {
      id, txid: payload.txid || payload.payment?.txid || txid(),
      userId: payload.userId, guildId: payload.guildId || null, channelId: payload.channelId || null,
      items: payload.items || [{ productId: item.productId, variationId: item.variationId, productName: item.productName, variationName: item.variationName, amount: Number(item.amount || payload.total || 0) }],
      productId: item.productId, variationId: item.variationId, productName: item.productName, variationName: item.variationName,
      amount: Number(payload.amount ?? item.amount ?? payload.total ?? 0), discount: Number(payload.discount || 0), total: Number(payload.total ?? payload.amount ?? item.amount ?? 0),
      couponCode: payload.couponCode || null, paymentMethod: payload.paymentMethod || 'pix',
      paymentStatus: payload.paymentStatus || PAYMENT_STATUS.PENDING, status: payload.status || ORDER_STATUS.PENDING_PAYMENT,
      delivered: false, delivery: null, payment: payload.payment || null,
      createdAt: now, updatedAt: now, paidAt: null, deliveredAt: null,
    };
    await this.db.stores.orders.update((all) => { all[id] = order; return all; });
    return order;
  }

  async get(id) { return (await this.db.stores.orders.read())[id] || null; }
  async getById(id) { return this.get(id); }
  async byTxid(tx) { return Object.values(await this.db.stores.orders.read()).find(o => o.txid === tx || o.payment?.txid === tx) || null; }
  async listByUser(userId, limit = 10) { return Object.values(await this.db.stores.orders.read()).filter(o => o.userId === userId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,limit); }

  async patch(id, patch) {
    let out;
    await this.db.stores.orders.update((all) => {
      if (!all[id]) throw new Error('Pedido não encontrado');
      all[id] = { ...all[id], ...patch, updatedAt: new Date().toISOString() };
      out = all[id]; return all;
    });
    return out;
  }

  async markPaid(id, paymentInfo) {
    return this.patch(id, { paymentStatus: PAYMENT_STATUS.PAID, status: ORDER_STATUS.PAID, paidAt: new Date().toISOString(), payment: { ...(await this.get(id))?.payment, ...paymentInfo } });
  }
  async markDelivered(id, delivery) {
    return this.patch(id, { delivered: true, status: ORDER_STATUS.DELIVERED, deliveredAt: new Date().toISOString(), delivery });
  }
  async markFailed(id, reason) { return this.patch(id, { paymentStatus: PAYMENT_STATUS.FAILED, status: ORDER_STATUS.FAILED, failureReason: reason }); }
  async markExpired(id) { return this.patch(id, { paymentStatus: PAYMENT_STATUS.EXPIRED, status: ORDER_STATUS.EXPIRED }); }
}

module.exports = { OrderService };
