const { uid, txid } = require('../utils/ids');
const { ORDER_STATUS, PAYMENT_STATUS } = require('../config/constants');

class OrderService {
  constructor(db) { this.stores = db?.stores || db; }
  _s() { return this.stores; }

  async create(payload) {
    const id = uid('ord');
    const now = new Date().toISOString();
    const order = {
      id, txid: payload.txid || txid(), userId: payload.userId, guildId: payload.guildId, channelId: payload.channelId || null,
      items: payload.items || [], subtotal: Number(payload.subtotal || 0), discount: Number(payload.discount || 0),
      total: Number(payload.total || 0), couponCode: payload.couponCode || null,
      status: ORDER_STATUS.AWAITING_PAYMENT, paymentStatus: PAYMENT_STATUS.PENDING,
      payment: payload.payment || null, delivery: { status: 'pending', attempts: 0 },
      createdAt: now, updatedAt: now,
    };
    await this._s().orders.update((all) => { all[id] = order; return all; });
    return order;
  }

  async get(id) { return (await this._s().orders.read() || {})[id] || null; }
  async list() { return Object.values(await this._s().orders.read() || {}).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))); }
  async listByUser(userId) { return (await this.list()).filter(o => o.userId === userId); }
  async patch(id, patch) {
    let out = null;
    await this._s().orders.update((all) => {
      if (!all[id]) return all;
      all[id] = { ...all[id], ...patch, updatedAt: new Date().toISOString() };
      out = all[id];
      return all;
    });
    return out;
  }
  async markPaid(id, meta = {}) { return this.patch(id, { paymentStatus: PAYMENT_STATUS.PAID, status: ORDER_STATUS.PAID, paidAt: new Date().toISOString(), payment: { ...((await this.get(id))?.payment||{}), ...meta } }); }
  async markDelivered(id, delivery = {}) { return this.patch(id, { status: ORDER_STATUS.DELIVERED, delivery: { ...((await this.get(id))?.delivery||{}), ...delivery, status: 'delivered', deliveredAt: new Date().toISOString() } }); }
  async markFailed(id, reason) { return this.patch(id, { paymentStatus: PAYMENT_STATUS.FAILED, status: ORDER_STATUS.FAILED, failureReason: reason }); }
  async markExpired(id) { return this.patch(id, { paymentStatus: PAYMENT_STATUS.EXPIRED, status: ORDER_STATUS.EXPIRED }); }
}

module.exports = { OrderService };
