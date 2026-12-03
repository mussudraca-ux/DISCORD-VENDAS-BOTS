const { AttachmentBuilder } = require('discord.js');
const { PRODUCT_TYPES } = require('../config/constants');

class DeliveryService {
  constructor(db, stockService, logger) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; this.stock = stockService; this.logger = logger; }

  async deliver(order, client) {
    if (order.delivery?.status === 'delivered') return { ok: true, duplicate: true };
    const product = (await this.db.stores.products.read())[order.productId];
    if (!product) throw new Error('Produto não encontrado para entrega');
    const type = order.deliveryType || product.deliveryType || PRODUCT_TYPES.KEY;
    let payload = { type, content: null, files: [], roleGranted: false };

    if (type === PRODUCT_TYPES.KEY) {
      const key = order.delivery?.key || await this.stock.reserveKey(order.productId, order.variationId);
      payload.content = `🔑 **Sua entrega**\nProduto: **${order.productName}**\nPlano: **${order.variationName}**\nChave: \`${key}\``;
      payload.key = key;
    } else if (type === PRODUCT_TYPES.ROLE) {
      const roleId = order.deliveryRoleId || product.deliveryRoleId;
      if (roleId) {
        try {
          const guild = client.guilds.cache.get(order.guildId) || await client.guilds.fetch(order.guildId);
          const member = await guild.members.fetch(order.userId);
          await member.roles.add(roleId, `Entrega pedido ${order.id}`);
          payload.roleGranted = true;
          payload.content = `✅ Cargo entregue: <@&${roleId}>`;
        } catch (e) { payload.content = `⚠️ Pagamento confirmado, mas falha ao entregar cargo <@&${roleId}>: ${e.message}`; }
      } else payload.content = '⚠️ Produto configurado para cargo, mas sem cargo definido.';
    } else if (type === PRODUCT_TYPES.FILE) {
      const filePath = order.deliveryValue || product.deliveryValue;
      if (filePath) { payload.files.push(new AttachmentBuilder(filePath)); payload.content = '📦 Seu arquivo digital está anexado.'; }
      else payload.content = '⚠️ Arquivo de entrega não configurado.';
    } else if (type === PRODUCT_TYPES.LINK) {
      const link = order.deliveryValue || product.deliveryValue;
      payload.content = `🔗 **Entrega**\n${link ? `Acesse: ${link}\n` : ''}Use este acesso com segurança.`;
    } else {
      payload.content = `📦 **Entrega**\n${order.deliveryValue || product.deliveryValue || 'Siga as instruções do vendedor.'}`;
    }

    await this.db.stores.orders.update(all => { if (all[order.id]) all[order.id].delivery = { status: 'delivered', deliveredAt: new Date().toISOString(), ...payload, files: undefined }; return all; });
    return { ok: true, ...payload };
  }
}
module.exports = { DeliveryService };
