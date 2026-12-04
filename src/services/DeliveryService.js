const { AttachmentBuilder } = require('discord.js');
const { PRODUCT_TYPES } = require('../config/constants');

class DeliveryService {
  constructor(db, stockService, logger) {
    this.stores = db?.stores || db;
    this.stock = stockService;
    this.logger = logger;
  }
  _s() { return this.stores; }

  async deliver(order, client) {
    if (order.delivery?.status === 'delivered') return { ok: true, already: true };
    const user = await client.users.fetch(order.userId);
    const files = [];
    let content = '';

    for (const item of order.items || []) {
      const product = (await this._s().products.read() || {})[item.productId];
      const variation = (product?.variations || []).find(v => v.id === item.variationId);
      const type = variation?.deliveryType || item.deliveryType || product?.type;

      if (type === PRODUCT_TYPES.LICENSE) {
        for (let i = 0; i < Number(item.quantity || 1); i += 1) {
          const key = await this.stock.reserveKey(item.productId, item.variationId);
          content += key ? `\n🔑 **${product?.name || item.name}**: \`\`\`${key}\`\`\`` : `\n⚠️ Sem estoque para **${product?.name || item.name}**`;
        }
      } else if (type === PRODUCT_TYPES.LINK) {
        const link = variation?.deliveryPayload?.url || variation?.deliveryPayload?.link || product?.delivery?.payload?.url || 'Link não configurado';
        content += `\n🔗 **${product?.name || item.name}**: ${link}`;
      } else if (type === PRODUCT_TYPES.FILE) {
        const filePath = variation?.deliveryPayload?.filePath || product?.delivery?.payload?.filePath;
        if (filePath) files.push(new AttachmentBuilder(filePath));
        content += `\n📦 **${product?.name || item.name}**: arquivo anexado.`;
      } else if (type === PRODUCT_TYPES.ROLE) {
        content += `\n🎭 **${product?.name || item.name}**: cargo será atribuído automaticamente quando aplicável.`;
      } else {
        const text = variation?.deliveryPayload?.text || product?.delivery?.payload?.text || 'Entrega registrada.';
        content += `\n📄 **${product?.name || item.name}**: ${text}`;
      }
    }

    const payload = { content: `✅ **Entrega do pedido ${order.id}**${content}`.slice(0, 1900), files: files.slice(0, 10) };
    await user.send(payload);
    await this._s().orders.update((all) => { if (all[order.id]) all[order.id].delivery = { status: 'delivered', deliveredAt: new Date().toISOString(), content: payload.content }; return all; });
    return { ok: true, ...payload };
  }
}
module.exports = { DeliveryService };
