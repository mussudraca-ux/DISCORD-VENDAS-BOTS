const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelType, PermissionFlagsBits, AttachmentBuilder, StringSelectMenuBuilder } = require('discord.js');
const { THEME } = require('../config/theme');
const { cartPanel, paymentPanel, receiptPanel, storeEmbedPanel, storeMultiPanel } = require('../ui/panels');
const { container, text, sep, row, button } = require('../ui/components');
const { moneyBRL } = require('../utils/format');

async function safeReply(interaction, payload) {
  try {
    if (interaction.deferred || interaction.replied) return await interaction.followUp(payload);
    return await interaction.reply(payload);
  } catch (e) {
    try { return await interaction.followUp(payload); } catch {}
  }
}
async function safeUpdate(interaction, payload) {
  try { return await interaction.update(payload); }
  catch (e) { return safeReply(interaction, payload); }
}
async function safeDefer(interaction, opts = { flags: 64 }) {
  try {
    if (!interaction.deferred && !interaction.replied) return await interaction.deferReply(opts);
  } catch {}
}

async function handleInteraction(interaction, ctx) {
  const { services, logger } = ctx;
  try {
    if (interaction.isChatInputCommand()) {
      const commands = ctx.commands || ctx.client?.commands || interaction.client?.commands;
      const cmd = commands?.get(interaction.commandName);
      if (!cmd) return safeReply(interaction, { content: 'Comando nǜo encontrado ou nǜo registrado.', flags: 64 });
      try { return await cmd.execute(interaction, ctx); }
      catch (err) { logger.error('command error', err?.stack || err?.message || err); return safeReply(interaction, { content: 'Erro no comando: ' + String(err?.message||err).slice(0,180), flags: 64 }); }
    }

    if (interaction.isButton()) {
      const id = interaction.customId;

      if (id.startsWith('buy:')) {
        const [, productId, planId] = id.split(':');
        const product = await services.products.getById(productId);
        if (!product || product.status !== 'active') return safeReply(interaction, { content: 'Produto indispon��vel.', flags: 64 });
        const plan = (product.plans||[]).find(p => p.id === planId && p.active !== false);
        if (!plan) return safeReply(interaction, { content: 'Plano indispon��vel.', flags: 64 });
        const cart = await services.carts.create({ userId: interaction.user.id, guildId: interaction.guildId, channelId: interaction.channelId, productId, variationId: planId, quantity: 1, unitPrice: plan.price, discount: 0, couponCode: null });
        await safeReply(interaction, { ...cartPanel(cart), flags: (1<<15)|64 });
        return;
      }

      if (id.startsWith('coupon:')) {
        const cartId = id.split(':')[1];
        const modal = new ModalBuilder().setCustomId('couponmodal:' + cartId).setTitle('Aplicar cupom');
        const input = new TextInputBuilder().setCustomId('code').setLabel('C��digo do cupom').setStyle(TextInputStyle.Short).setRequired(true);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        return interaction.showModal(modal);
      }

      if (id.startsWith('cancelcart:')) {
        const cartId = id.split(':')[1];
        await services.carts.close(cartId, 'cancelled');
        return safeUpdate(interaction, { content: 'Carrinho cancelado.', components: [], embeds: [], attachments: [] });
      }

      if (id.startsWith('pay:pix:')) {
        const cartId = id.split(':')[2];
        const cart = await services.carts.get(cartId);
        if (!cart || cart.userId !== interaction.user.id) return safeReply(interaction, { content: 'Carrinho invǭlido.', flags: 64 });
        const product = await services.products.getById(cart.productId);
        if (!product) return safeReply(interaction, { content: 'Produto nǜo encontrado.', flags: 64 });
        const plan = (product.plans||[]).find(p => p.id === cart.variationId);
        if (!plan) return safeReply(interaction, { content: 'Plano nǜo encontrado.', flags: 64 });
        await safeDefer(interaction, { flags: 64 });
        const total = Math.max(0, (Number(cart.unitPrice)*Number(cart.quantity||1)) - Number(cart.discount||0));
        const order = await services.orders.create({
          userId: interaction.user.id, guildId: interaction.guildId, channelId: interaction.channelId,
          productId: product.id, variationId: plan.id, variationName: plan.name, productName: product.name,
          quantity: cart.quantity || 1, unitPrice: cart.unitPrice, subtotal: Number(cart.unitPrice)*Number(cart.quantity||1),
          discount: cart.discount || 0, total, couponCode: cart.couponCode || null,
          deliverySnapshot: { type: product.deliveryType, payload: product.deliveryPayload }
        });
        const payment = await services.payments.createPixPayment({ orderId: order.id, total, description: product.name + ' - ' + plan.name, payer: { name: interaction.user.username } });
        await services.orders.attachPayment(order.id, { txid: payment.txid, qrCode: payment.qrCode, qrBuffer: null, expiresAt: payment.expiresAt, provider: payment.provider, raw: payment.raw }, 'awaiting_payment');
        await services.carts.save({ ...cart, status: 'awaiting_payment', orderId: order.id, updatedAt: new Date().toISOString() });
        const orderId = order.id;
        try {
          const cat = ctx.env.TICKET_CATEGORY_ID;
          const ch = await interaction.guild.channels.create({
            name: 'carrinho-' + interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,16),
            type: ChannelType.GuildText,
            parent: cat || undefined,
            permissionOverwrites: [
              { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
              { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            ]
          });
          const files = [];
          if (payment.qrBuffer) files.push(new AttachmentBuilder(payment.qrBuffer, { name: 'qrcode.png' }));
          await ch.send({ ...paymentPanel(order, payment), files });
          return interaction.editReply({ content: 'Carrinho criado: <#' + ch.id + '>' });
        } catch (e) {
          logger.warn('ticket create failed', e?.message||e);
          return interaction.editReply({ content: 'PIX gerado. TXID: ' + payment.txid + '\nCopia e cola:\n' + (payment.qrCode || 'indisponivel') });
        }
      }

      if (id.startsWith('ticket:close:')) {
        await safeReply(interaction, { content: 'Fechando ticket em 5 segundos...', flags: 64 });
        setTimeout(()=> interaction.channel?.delete?.().catch(()=>{}), 5000);
        return;
      }

      if (id.startsWith('pixcheck:')) {
        const orderId = id.split(':')[1];
        await safeDefer(interaction, { flags: 64 });
        const order = await services.orders.getById(orderId);
        if (!order || order.userId !== interaction.user.id) return interaction.editReply({ content: 'Pedido nǜo encontrado.' });
        if (order.paymentStatus === 'paid') return interaction.editReply({ content: 'Pagamento jǭ confirmado.' });
        const check = await services.payments.checkPayment(order);
        if (!check.paid) return interaction.editReply({ content: 'Pagamento ainda nǜo confirmado. Aguarde.' });
        const paid = await services.orders.markPaid(order.id, { raw: check.raw });
        await services.deliveries.deliver(paid, ctx.client);
        await services.orders.markDelivered(order.id);
        await services.customers.upsert(interaction.user, { paid: Number(paid.total||0) });
        await interaction.editReply({ content: 'Pagamento confirmado e entrega realizada.' });
        try { await interaction.channel?.send({ ...receiptPanel(paid) }); } catch {}
        return;
      }

      // Admin actions
      if (id.startsWith('admin:')) {
        const action = id.split(':')[1];
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
          return safeReply(interaction, { content: 'Sem permissǜo.', flags: 64 });
        }
        if (action === 'products') {
          const products = await services.products.list();
          const body = products.slice(0,20).map(p => '**' + p.name + '** (' + p.id + ')\nStatus: ' + p.status).join('\n\n') || 'Nenhum produto.';
          return safeReply(interaction, { flags:(1<<15)|64, components:[container([text('## Produtos\n' + body), sep(), text('Use /produto criar para adicionar.')], THEME.colors.dark)] });
        }
        if (action === 'stock') {
          return safeReply(interaction, { content: 'Use /estoque adicionar produto:<id> variacao:<id> itens:KEY1,KEY2', flags: 64 });
        }
        if (action === 'coupons') {
          return safeReply(interaction, { content: 'Use /cupom criar codigo:OFF10 percentual:10', flags: 64 });
        }
        if (action === 'orders') {
          const orders = await services.orders.list();
          const body = orders.slice(0,10).map(o => o.id + ' - ' + o.status + ' - ' + moneyBRL(o.total)).join('\n') || 'Sem pedidos.';
          return safeReply(interaction, { flags:(1<<15)|64, components:[container([text('## Pedidos\n' + body)], THEME.colors.dark)] });
        }
        if (action === 'logs') {
          return safeReply(interaction, { content: 'Logs no canal configurado em LOG_CHANNEL_ID.', flags: 64 });
        }
        if (action === 'publish') {
          const sub = id.split(':')[2];
          const products = await services.products.list();
          const active = products.filter(p => p.status === 'active');
          if (!active.length) return safeReply(interaction, { content: 'Nenhum produto ativo. Crie com /produto criar.', flags: 64 });
          if (sub === 'all') {
            await interaction.channel.send({ ...storeMultiPanel(active) });
            return safeReply(interaction, { content: 'Vitrine publicada com ' + active.length + ' produto(s).', flags: 64 });
          }
          const opts = active.slice(0,25).map(p => ({ label: p.name.slice(0,100), value: p.id, description: ((p.plans||[]).length + ' plano(s)').slice(0,100) }));
          const menu = { type: 1, components: [{ type: 3, custom_id: 'admin_publish_select', placeholder: 'Selecione produto para publicar', min_values: 1, max_values: 1, options: opts }] };
          const btnAll = row(button('admin:publish:all','Publicar todos (vitrine)','success'));
          return safeReply(interaction, { flags: 64, content: 'Selecione um produto para publicar, ou publique a vitrine completa:', components: [menu, btnAll] });
        }
        if (action === 'tickets') {
          return safeReply(interaction, { content: 'Configure TICKET_CATEGORY_ID e SUPPORT_ROLE_ID no .env.', flags: 64 });
        }
        return safeReply(interaction, { content: 'A��ǜo admin desconhecida.', flags: 64 });
      }
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === 'admin_publish_select') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return safeReply(interaction, { content: 'Sem permissǜo.', flags: 64 });
        const pid = interaction.values[0];
        const p = await services.products.getById(pid);
        if (!p) return safeReply(interaction, { content: 'Produto nǜo encontrado.', flags: 64 });
        await interaction.channel.send({ ...storeEmbedPanel(p) });
        return safeReply(interaction, { content: 'Painel publicado: ' + p.name, flags: 64 });
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('couponmodal:')) {
        const cartId = interaction.customId.split(':')[1];
        const code = interaction.fields.getTextInputValue('code').trim();
        const cart = await services.carts.get(cartId);
        if (!cart) return safeReply(interaction, { content: 'Carrinho nǜo encontrado.', flags: 64 });
        const v = await services.coupons.validate(code, cart.userId, (Number(cart.unitPrice) * Number(cart.quantity || 1)));
        if (!v.ok) return safeReply(interaction, { content: 'Cupom invǭlido: ' + v.reason, flags: 64 });
        const discount = services.coupons.calculateDiscount(v.coupon, (Number(cart.unitPrice) * Number(cart.quantity || 1)));
        await services.carts.applyCoupon(cartId, v.coupon.code, discount);
        const updated = await services.carts.get(cartId);
        return safeReply(interaction, { ...cartPanel(updated), flags: (1<<15)|64 });
      }
    }
  } catch (err) {
    logger.error('interaction error', err?.stack || err?.message || err);
    try { return await safeReply(interaction, { content: 'Erro: ' + String(err?.message||err).slice(0,180), flags: 64 }); } catch {}
  }
}

module.exports = { handleInteraction };
