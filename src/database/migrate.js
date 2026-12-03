const fs = require('fs');
const path = require('path');
const { uid } = require('../utils/ids');

function loadJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function migrateLegacy(dataDir) {
  const oldProductsFile = path.join(dataDir, 'products.json');
  const oldStockFile = path.join(dataDir, 'stock.json');
  const newProductsFile = path.join(dataDir, 'products.v2.json');
  if (fs.existsSync(newProductsFile)) return { migrated: false };
  if (!fs.existsSync(oldProductsFile)) return { migrated: false };

  const oldProducts = loadJSON(oldProductsFile, {});
  const oldStock = loadJSON(oldStockFile, {});
  const products = {};

  for (const [oldId, p] of Object.entries(oldProducts)) {
    const variations = Array.isArray(p.subproducts) && p.subproducts.length
      ? p.subproducts.map((sp, idx) => ({
          id: uid('var'),
          name: sp.nome || `Plano ${idx + 1}`,
          price: Number(sp.preco ?? p.preco ?? 0),
          status: 'active',
          stockItems: Array.isArray(oldStock?.[oldId]?.[String(idx)]) ? [...oldStock[oldId][String(idx)]] : [],
        }))
      : [{
          id: uid('var'),
          name: 'Padrão',
          price: Number(p.preco || 0),
          status: 'active',
          stockItems: [],
        }];

    const deliveryType = p.tipo === 'cargo' ? 'role' : (Array.isArray(variations[0]?.stockItems) && variations[0].stockItems.length ? 'license_key' : 'custom_instruction');
    products[oldId] = {
      id: oldId,
      name: p.titulo || 'Produto',
      description: p.descricao || '',
      price: Number(p.preco || 0),
      image: p.imageUrl || '',
      banner: '',
      thumbnail: p.thumbnail || p.imageUrl || '',
      category: p.category || 'Geral',
      status: 'active',
      deliveryType,
      deliveryConfig: { instructions: p.entrega || '', fileUrl: '', driveUrl: '' },
      buyerRoleId: p.cargo || '',
      ownerId: p.dono || '',
      emoji: p.emoji || '📦',
      variations,
      createdAt: p.created_at || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      stats: {
        salesCount: Number(p.sales_count || 0),
        totalRevenue: Number(p.total_revenue || 0),
      },
      legacy: true,
    };
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(newProductsFile, JSON.stringify(products, null, 2));
  return { migrated: true, count: Object.keys(products).length };
}

module.exports = { migrateLegacy };
