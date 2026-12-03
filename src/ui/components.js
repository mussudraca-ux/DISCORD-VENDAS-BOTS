const { THEME } = require('../config/theme');
const { moneyBRL } = require('../utils/format');

const V2 = 1 << 15; // MessageFlags.IsComponentsV2

function text(content) { return { type: 10, content: String(content).slice(0, 4000) }; }
function sep(spacing = 1, divider = true) { return { type: 14, spacing, divider }; }
function button({ id, label, style = 2, emoji, url, disabled = false }) {
  const b = { type: 2, style: url ? 5 : style, label: label?.slice(0, 80), disabled };
  if (url) b.url = url; else b.custom_id = id;
  if (emoji) b.emoji = typeof emoji === 'string' ? { name: emoji } : emoji;
  return b;
}
function row(...components) { return { type: 1, components: components.filter(Boolean).slice(0,5) }; }
function select({ id, placeholder, options, min=1, max=1 }) {
  return { type: 1, components: [{ type: 3, custom_id: id, placeholder: placeholder?.slice(0,150), min_values:min, max_values:max, options: options.slice(0,25).map(o=>({ label:String(o.label).slice(0,100), value:String(o.value).slice(0,100), description:o.description?String(o.description).slice(0,100):undefined, emoji:o.emoji })) }] };
}
function container(children, accent = THEME.primary) { return { type: 17, accent_color: accent, components: children.filter(Boolean) }; }
function media(url, spoiler=false) { if (!url) return null; return { type: 12, items: [{ media: { url }, spoiler }] }; }
function thumb(url) { if (!url) return null; return { type: 11, media: { url } }; }
function section(content, accessory) { return { type: 9, components: [text(content)], accessory }; }

function productPanel(product, selectedVariationId) {
  const v = product.variations?.find(x => x.id === selectedVariationId) || product.variations?.[0];
  const stock = v?.stockCount ?? '—';
  const price = v ? moneyBRL(v.price) : moneyBRL(product.price);
  const children = [
    section(`## ${product.name}\n${product.description || 'Sem descrição.'}`, product.image ? thumb(product.image) : button({id:'noop',label:'Produto',style:2,disabled:true})),
    sep(),
    text(`**Categoria:** ${product.category || 'Geral'}\n**Status:** ${product.active ? 'Disponível' : 'Indisponível'}\n**Plano:** ${v?.name || 'Padrão'}\n**Preço:** ${price}\n**Estoque:** ${stock}`),
  ];
  if (product.banner) children.push(media(product.banner));
  const opts = (product.variations||[]).map(vv => ({ label: `${vv.name} - ${moneyBRL(vv.price)}`, value: vv.id, description: `Estoque: ${vv.stockCount ?? 0}` }));
  if (opts.length) children.push(select({ id: `buy:var:${product.id}`, placeholder: 'Selecione um plano', options: opts }));
  children.push(row(
    button({ id: `buy:open:${product.id}:${v?.id||'default'}`, label: 'Comprar', style: 3, emoji: '🛒', disabled: !product.active }),
    button({ id: `buy:support:${product.id}`, label: 'Suporte', style: 2, emoji: '💬' })
  ));
  return { flags: V2, components: [container(children)] };
}

function cartPanel(cart) {
  const items = cart.items.map(i => `• **${i.productName}** (${i.variationName}) x${i.qty} — ${moneyBRL(i.unitPrice * i.qty)}`).join('\n');
  const children = [
    text(`## Carrinho\n<@${cart.userId}> seu pedido está reservado.`),
    sep(),
    text(items || 'Carrinho vazio.'),
    sep(),
    text(`**Subtotal:** ${moneyBRL(cart.subtotal)}\n**Desconto:** ${moneyBRL(cart.discount||0)}\n**Total:** ${moneyBRL(cart.total)}\n**Expira:** <t:${Math.floor(new Date(cart.expiresAt).getTime()/1000)}:R>`),
    row(
      button({ id: `cart:pay:${cart.id}`, label: 'Pagar PIX', style: 3, emoji: '💠', disabled: !cart.items.length }),
      button({ id: `cart:coupon:${cart.id}`, label: 'Cupom', style: 2, emoji: '🏷️' }),
      button({ id: `cart:support:${cart.id}`, label: 'Suporte', style: 2, emoji: '💬' }),
      button({ id: `cart:cancel:${cart.id}`, label: 'Cancelar', style: 4, emoji: '✖️' })
    )
  ];
  return { flags: V2, components: [container(children)] };
}

module.exports = { V2, text, sep, button, row, select, container, media, thumb, section, productPanel, cartPanel };
