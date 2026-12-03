const { THEME } = require('../config/theme');
const { moneyBRL, truncate } = require('../utils/format');
const { container, text, sep, button, row, productPanel, thumb, section } = require('./components');

function storeEmbedPanel(product) {
  const p = product;
  const planLines = (p.plans||[]).map(pl => `• **${pl.name}** — ${moneyBRL(pl.price)} ${pl.active===false?'(indisponível)':''}`).join('\n') || '• Sem planos';
  const body = `## ${THEME.emojis.store} ${p.name}\n${p.description || 'Sem descrição.'}\n\n**Categoria:** ${p.category || 'Geral'}\n**Status:** ${p.status === 'active' ? 'Disponível' : 'Indisponível'}\n**Entrega:** ${p.deliveryType}\n\n**Planos**\n${planLines}`;
  const planButtons = (p.plans||[]).filter(pl=>pl.active!==false).slice(0,5).map((pl,i)=>button(`buy:${p.id}:${pl.id}`, `${pl.name} • ${moneyBRL(pl.price)}`, 'primary', THEME.emojis.cart));
  const components = [text(body), sep()];
  if (p.bannerUrl) components.push({ type: 12, items: [{ media: { url: p.bannerUrl } }] }, sep());
  if (planButtons.length) components.push(row(...planButtons));
  components.push(row(button(`support:${p.id}`, 'Suporte', 'secondary', THEME.emojis.support), button('cart:closeinfo','Info','secondary','ℹ️')));
  return { flags: 1<<15, components: [container(components, THEME.colors.primary)] };
}

function cartPanel(cart, orderDraft) {
  const lines = (cart.items||[]).map((it,i)=>`• **${it.productName}** — ${it.planName} × ${it.qty} = ${moneyBRL(it.unitPrice*it.qty)}`).join('\n') || 'Carrinho vazio.';
  const total = (cart.items||[]).reduce((s,it)=>s+it.unitPrice*it.qty,0);
  const discount = Number(cart.discountAmount||0);
  const finalTotal = Math.max(0, total-discount);
  const body = `## ${THEME.emojis.cart} Carrinho privado\n${lines}\n\n**Subtotal:** ${moneyBRL(total)}\n**Desconto:** -${moneyBRL(discount)}${cart.couponCode?` (${cart.couponCode})`:''}\n**Total:** ${moneyBRL(finalTotal)}\n\nSelecione uma ação abaixo.`;
  return { flags: 1<<15, components: [container([
    text(body), sep(),
    row(button(`pay:pix:${cart.id}`, 'Pagar com PIX', 'success', THEME.emojis.pix), button(`coupon:${cart.id}`, 'Aplicar cupom', 'secondary', THEME.emojis.coupon)),
    row(button(`ticket:${cart.id}`, 'Suporte', 'secondary', THEME.emojis.support), button(`cancelcart:${cart.id}`, 'Cancelar', 'danger', THEME.emojis.cancel))
  ], THEME.colors.dark)] };
}

function paymentPanel(order, payment) {
  const body = `## ${THEME.emojis.pix} Pagamento PIX\n**Pedido:** \`${order.id}\`\n**Total:** ${moneyBRL(order.total)}\n**Expira:** <t:${Math.floor(new Date(payment.expiresAt).getTime()/1000)}:R>\n\nUse o QR Code ou o botão "Copia e Cola".`;
  return {
    flags: 1<<15,
    components: [container([
      text(body), sep(),
      { type: 12, items: [{ media: { url: 'attachment://qrcode.png' } }] }, sep(),
      row(button(`pixcopy:${order.id}`, 'PIX Copia e Cola', 'primary', '📋'), button(`pixcheck:${order.id}`, 'Já paguei', 'success', '✅')),
      row(button(`ticketorder:${order.id}`, 'Suporte', 'secondary', THEME.emojis.support))
    ], THEME.colors.primary)]
  };
}

function receiptPanel(order, deliveryResult) {
  const items = (order.items||[]).map(it=>`• ${it.productName} — ${it.planName} x${it.qty}`).join('\n');
  const dl = deliveryResult?.payload?.type === 'key' ? `\n**Entrega:** chave enviada com segurança.` : `\n**Entrega:** ${deliveryResult?.payload?.type || 'processada'}.`;
  const body = `## ${THEME.emojis.success} Pagamento confirmado\n**Pedido:** \`${order.id}\`\n**TXID:** \`${order.payment?.txid||'-'}\`\n**Total:** ${moneyBRL(order.total)}\n\n**Itens**\n${items}${dl}\n\nObrigado pela compra.`;
  return { flags: 1<<15, components: [container([text(body)], THEME.colors.success)] };
}

function storeMultiPanel(products) {
  const active = (products||[]).filter(p => p && p.active!==false && p.status!=='inactive');
  const lines = active.slice(0,20).map((p,i)=> {
    const plans = (p.plans||[]).filter(pl=>pl.active!==false);
    const price = plans.length ? Math.min(...plans.map(pl=>Number(pl.price||0))) : Number(p.price||0);
    return '**' + (i+1) + '. ' + p.name + '**\n' + truncate(p.description||'Sem descri??o', 80) + '\nA partir de **' + moneyBRL(price) + '**';
  }).join('\n\n') || 'Nenhum produto dispon?vel.';
  const opts = active.slice(0,25).map(p => ({
    label: String(p.name||'Produto').slice(0,100),
    value: String(p.id),
    description: moneyBRL(Number(p.price||0)).slice(0,100),
  }));
  const children = [
    text('## ' + THEME.brand.name + '\n' + THEME.brand.tagline),
    sep(),
    text(lines),
  ];
  if (opts.length) {
    children.push(sep());
    children.push({ type: 1, components: [{ type: 3, custom_id: 'shop:select', placeholder: 'Selecione um produto...', min_values: 1, max_values: 1, options: opts }] });
  }
  return { flags: 1<<15, components: [container(children, THEME.colors.primary)] };
}

function storeHubPanel(products) {
  const list = (products||[]).filter(p=>p && p.status!=='inactive').slice(0,25);
  const opts = list.map(p => ({ label: String(p.name||'Produto').slice(0,100), value: String(p.id), description: moneyBRL(Number(p.price||0)).slice(0,100) }));
  const menu = { type: 1, components: [{ type: 3, custom_id: 'store_select_product', placeholder: 'Escolha um produto...', min_values: 1, max_values: 1, options: opts.length?opts:[{label:'Sem produtos', value:'none', description:'Cadastre produtos'}] }] };
  return { flags: 1<<15, components: [container([
    text('## ' + THEME.brand.name + '\n' + THEME.brand.tagline),
    sep(),
    text('Abra o produto desejado pelo menu abaixo.'),
    menu
  ], THEME.colors.dark)] };
}

module.exports = { storeEmbedPanel, storeMultiPanel, cartPanel, paymentPanel, receiptPanel, storeHubPanel };