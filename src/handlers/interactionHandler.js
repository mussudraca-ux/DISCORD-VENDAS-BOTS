const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelType, PermissionFlagsBits, AttachmentBuilder, StringSelectMenuBuilder } = require('discord.js');
const { THEME } = require('../config/theme');
const { cartPanel, paymentPanel, receiptPanel, storeEmbedPanel } = require('../ui/panels');
const { container, text, sep, row, button } = require('../ui/components');
const { moneyBRL } = require('../utils/format');
const { CART_STATUS, ORDER_STATUS, PAYMENT_STATUS } = require('../config/constants');

async function safeReply(interaction, payload) {
  try {
    if (interaction.deferred || interaction.replied) return await interaction.followUp(payload);
    return await interaction.reply(payload);
  } catch (e) {
    try { if (interaction.deferred || interaction.replied) return await interaction.editReply(payload); } catch {}
    throw e;
  }
}

async function handleInteraction(interaction, ctx) {
  const { services, db, env, logger } = ctx;
  try {
    if (interaction.isChatInputCommand()) {
      const commands = ctx.commands || ctx.client?.commands || interaction.client?.commands;
      const cmd = commands?.get(interaction.commandName);
      if (!cmd) return interaction.reply({ content: 'Comando nao encontrado.', flags: 64 });
      return cmd.execute(interaction, ctx);
    }

    if (interaction.isButton()) {
      const id = interaction.customId;
      if (id.startsWith('buy:')) {
        const [, productId, planId] = id.split(':');
        const product = await services.products.getById(productId);
        if (!product || product.status !== 'active') return interaction.reply({ content: 'Produto indisponível.', flags: 64 });
        const plan = (product.plans||[]).find(p => p.id === planId && p.active !== false);
        if (!plan) return interaction.reply({ content: 'Plano indisponível.', flags: 64 });
        const cart = await services.carts.getOrCreate(interaction.user.id, interaction.channelId);
        cart.items = [{ productId, planId, qty: 1, unitPrice: Number(plan.price), productName: product.name, planName: plan.name }];
        cart.total = Number(plan.price);
        cart.discountAmount = 0; cart.couponCode = null;
        await services.carts.save(cart);
        await safeReply(interaction, { ...cartPanel(cart), flags: (1<<15)|64 });
        await services.logs.log('cart', { userId: interaction.user.id, cartId: cart.id, productId, planId });
        return;
      }

      if (id.startsWith('coupon:')) {
        const cartId = id.split(':')[1];
        const modal = new ModalBuilder().setCustomId(`couponmodal:${cartId}`).setTitle('Aplicar cupom');
        const input = new TextInputBuilder().setCustomId('code').setLabel('Código do cupom').setStyle(TextInputStyle.Short).setRequired(true);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        return interaction.showModal(modal);
      }

      if (id.startsWith('cancelcart:')) {
        const cartId = id.split(':')[1];
        await services.carts.close(cartId, 'cancelled');
        return interaction.update({ content: 'Carrinho cancelado.', components: [], embeds: [], attachments: [] });
      }

      if (id.startsWith('pay:pix:')) {
        const cartId = id.split(':')[2];
        const cart = await services.carts.get(cartId);
        if (!cart || cart.userId !== interaction.user.id) return interaction.reply({ content: 'Carrinho inválido.', flags: 64 });
        const total = Math.max(0, (cart.items||[]).reduce((s,it)=>s+it.unitPrice*it.qty,0) - Number(cart.discountAmount||0));
        if (total <= 0) return interaction.reply({ content: 'Total inválido.', flags: 64 });
        const existing = await db.stores.orders.read().then(os => os.find(o => o.cartId === cartId && ['pending','awaiting_payment'].includes(o.status)));
        if (existing && existing.paymentStatus === 'paid') return interaction.reply({ content: 'Pedido já pago.', flags: 64 });
        const order = existing || await services.orders.createFromCart(cart, { guildId: interaction.guildId, channelId: interaction.channelId });
        const payment = await services.payments.createPixCharge({ amount: total, description: `Pedido ${order.id}`, orderId: order.id });
        await services.orders.setPayment(order.id, { method: 'pix', status: payment.status, txid: payment.txid, brcode: payment.brcode, qrCodePath: payment.qrCodePath, expiresAt: payment.expiresAt, provider: payment.provider, raw: payment.raw }, 'awaiting_payment');
        await services.carts.save({ ...cart, status: 'awaiting_payment', orderId: order.id, updatedAt: new Date().toISOString() });
        const attachment = new AttachmentBuilder(payment.qrBuffer, { name: 'qrcode.png' });
        await interaction.update({ ...paymentPanel({ ...order, total, payment: { txid: payment.txid } }, payment), files: [attachment] });
        await services.logs.log('payment_created', { orderId: order.id, txid: payment.txid, userId: interaction.user.id, total });
        return;
      }

      if (id.startsWith('pixcopy:')) {
        const orderId = id.split(':')[1];
        const order = await services.orders.getById(orderId);
        if (!order || order.userId !== interaction.user.id) return interaction.reply({ content: 'Pedido não encontrado.', flags: 64 });
        return interaction.reply({ content: `\`\`\`${order.payment?.brcode || 'Indisponível'}\`\`\``, flags: 64 });
      }

      if (id.startsWith('cancel:')) {
        const cartId = id.split(':')[1];
        const cart = await services.carts.get(cartId);
        if (!cart || cart.userId !== interaction.user.id) return interaction.reply({ content: 'Carrinho inválido.', flags: 64 });
        await services.carts.close(cartId, CART_STATUS.CANCELLED);
        if (cart.orderId) await services.orders.markCancelled(cart.orderId, 'Cancelado pelo cliente').catch(()=>{});
        await services.logs.log('cart_cancelled', { cartId, userId: interaction.user.id });
        return interaction.update({ flags: 1<<15, components:[container([text('## Compra cancelada'), sep(), text('O carrinho foi encerrado com segurança.')], THEME.colors.dark)], files: [] });
      }

      if (id === 'ticket_close') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) return interaction.reply({ content: 'Sem permissão.', flags: 64 });
        await interaction.reply({ content: 'Ticket será fechado em 5 segundos...', flags: 64 });
        setTimeout(()=> interaction.channel.delete().catch(()=>{}), 5000);
        return;
      }

      if (id.startsWith('pixcheck:')) {
        const orderId = id.split(':')[1];
        const order = await services.orders.getById(orderId);
        if (!order || order.userId !== interaction.user.id) return interaction.reply({ content: 'Pedido não encontrado.', flags: 64 });
        if (order.paymentStatus === 'paid') return interaction.reply({ content: 'Pagamento já confirmado.', flags: 64 });
        const check = await services.payments.confirmByTxid(order.payment?.txid);
        if (!check.paid) return interaction.reply({ content: 'Pagamento ainda não confirmado.', flags: 64 });
        if (check.amount !== null && Math.abs(Number(check.amount) - Number(order.total)) > 0.01) {
          await services.logs.log('payment_amount_mismatch', { orderId, expected: order.total, received: check.amount });
          return interaction.reply({ content: 'Valor recebido divergente. Suporte acionado.', flags: 64 });
        }
        if (await services.payments.isDuplicatePaidTxid(order.payment?.txid, order.id, db)) {
          await services.logs.log('payment_duplicate_txid', { orderId, txid: order.payment?.txid });
          return interaction.reply({ content: 'TXID duplicado detectado. Entrega bloqueada.', flags: 64 });
        }
        const paid = await services.orders.markPaid(orderId, { rawConfirmation: check.raw });
        if (!paid.ok) return interaction.reply({ content: 'Pedido já processado.', flags: 64 });
        const delivery = await services.delivery.deliverOrder(paid.order, { client: interaction.client, guildId: interaction.guildId, userId: interaction.user.id, channelId: interaction.channelId });
        await services.orders.markDelivered(orderId, { delivery });
        await services.customers.upsertFromOrder(paid.order);
        await services.carts.close(paid.order.cartId, 'completed');
        await services.logs.log('order_paid_delivered', { orderId, userId: interaction.user.id, txid: paid.order.payment?.txid });
        const receipt = receiptPanel(paid.order, delivery);
        try { await interaction.user.send(receipt); } catch {}
        return safeUpdate(interaction, { ...receipt, files: [] });
      }

      if (id.startsWith('ticket:') || id.startsWith('ticketorder:')) {
        const ref = id.split(':')[1];
        const channel = await services.tickets.createForUser(interaction.guild, interaction.user, `pedido/carrinho ${ref}`);
        return safeReply({ content: `Ticket criado: ${channel}`, flags: 64 });
      }

      if (id.startsWith('admin:') || id.startsWith('admin_')) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return interaction.reply({ content: 'Sem permissão.', flags: 64 });
        const action = id.startsWith('admin:') ? id.split(':')[1] : id.slice('admin_'.length);
        if (action === 'products') {
          const products = await services.products.list();
          const body = products.slice(0,15).map(p=>`• \`${p.id}\` — **${p.name}** (${p.status}) - ${moneyBRL(p.price)}`).join('\n') || 'Nenhum produto.';
          return interaction.reply({ flags:(1<<15)|64, components:[container([text(`## Produtos\n${body}`), sep(), text('Use /loja para publicar.')], THEME.colors.dark)] });
        }
        if (action === 'publish') {
          const products = await services.products.list();
          if (!products.length) return interaction.reply({ content: 'Nenhum produto cadastrado.', flags: 64 });
          const opts = products.slice(0,25).map(p => ({ label: p.name.slice(0,100), value: p.id, description: moneyBRL(p.price).slice(0,100) }));
          const menu = new StringSelectMenuBuilder().setCustomId('admin_publish_select').setPlaceholder('Selecione produto').addOptions(opts);
          return interaction.reply({ components:[new ActionRowBuilder().addComponents(menu)], flags: 64 });
        }
        if (action === 'createcoupon') {
          const modal = new ModalBuilder().setCustomId('admin_coupon_modal').setTitle('Criar cupom');
          modal.addComponents(
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('code').setLabel('Código').setStyle(TextInputStyle.Short).setRequired(true)),
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('percent').setLabel('Desconto %').setStyle(TextInputStyle.Short).setRequired(true)),
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('uses').setLabel('Usos máximos').setStyle(TextInputStyle.Short).setRequired(false))
          );
          return interaction.showModal(modal);
        }
        if (action === 'addstock') {
          const modal = new ModalBuilder().setCustomId('admin_stock_modal').setTitle('Adicionar estoque');
          modal.addComponents(
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('product').setLabel('ID do produto').setStyle(TextInputStyle.Short).setRequired(true)),
            new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('items').setLabel('Itens (1 por linha)').setStyle(TextInputStyle.Paragraph).setRequired(true))
          );
          return interaction.showModal(modal);
        }
        if (['orders','customers','logs','config','tickets'].includes(action)) {
          const data = await (services.db?.stores?.[action]?.read?.() || services[action]?.list?.() || {});
          const txt = JSON.stringify(data).slice(0,1800);
          return interaction.reply({ flags:(1<<15)|64, components:[container([text(`## ${action}\n\`\`\`json\n${txt}\n\`\`\``)], THEME.colors.dark)] });
        }
        if (action === 'publish') {
          const products = await services.products.list();
          const opts = products.filter(p=>p.status==='active').slice(0,25).map(p=>({ label: p.name.slice(0,100), value: p.id, description: (p.category||'Geral').slice(0,100) }));
          if (!opts.length) return interaction.reply({flags: 64, content:'Nenhum produto ativo.'});
          const menu = new StringSelectMenuBuilder().setCustomId('admin_publish_select').setPlaceholder('Selecione produto').addOptions(opts);

          return interaction.reply({ flags: 64, components:[new ActionRowBuilder().addComponents(menu)] });
        }
        if (action === 'tickets') {
          return interaction.reply({ flags: 64, content: 'Sistema de tickets: use botões "Suporte" no carrinho/pedido. Categoria configurável em config.channels.ticketCategoryId.' });
        }
      }
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === 'admin_publish_select') {
        const product = await services.products.getById(interaction.values[0]);
        if (!product) return interaction.reply({ flags: 64, content:'Produto não encontrado.' });
        await interaction.channel.send(storeEmbedPanel(product));
        return interaction.reply({ flags: 64, content:'Produto publicado.' });
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('couponmodal:')) {
        const cartId = interaction.customId.split(':')[1];
        const code = interaction.fields.getTextInputValue('code');
        const cart = await services.carts.get(cartId);
        if (!cart || cart.userId !== interaction.user.id) return interaction.reply({ content: 'Carrinho inválido.', flags: 64 });
        const total = (cart.items||[]).reduce((s,it)=>s+it.unitPrice*it.qty,0);
        const res = await services.coupons.validate(code, total);
        if (!res.ok) return interaction.reply({ content: `Cupom inválido: ${res.reason}`, flags: 64 });
        cart.couponCode = res.coupon.code;
        cart.discountAmount = res.discount;
        cart.total = res.finalTotal;
        await services.carts.save(cart);
        await services.coupons.incrementUse(res.coupon.code);
        return safeReply(interaction, { ...cartPanel(cart), flags: (1<<15)|64 });
      }
    }
  } catch (err) {
    logger.error('interaction error', err?.stack || err?.message || err);
    const msg = { content: 'Ocorreu um erro ao processar sua solicitação.', flags: 64 };
    if (interaction.deferred || interaction.replied) return interaction.followUp(msg).catch(()=>{});
    return interaction.reply(msg).catch(()=>{});
  }
}

module.exports = { handleInteraction };