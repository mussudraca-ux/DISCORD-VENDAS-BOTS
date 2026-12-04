const path = require('path');
const { JsonStore } = require('./JsonStore');
const { migrateLegacy } = require('./migrate');

function createDB(dataDir) {
  const stores = {
    products: new JsonStore(path.join(dataDir, 'products.v2.json'), {}),
    orders: new JsonStore(path.join(dataDir, 'orders.json'), {}),
    customers: new JsonStore(path.join(dataDir, 'customers.json'), {}),
    coupons: new JsonStore(path.join(dataDir, 'coupons.json'), {}),
    carts: new JsonStore(path.join(dataDir, 'carts.json'), {}),
    settings: new JsonStore(path.join(dataDir, 'settings.json'), {
      guildId: '',
      channels: { logs: '', tickets: '', deliveries: '' },
      roles: { admin: '', support: '', customer: '' },
      theme: { accent: '#8B5CF6' },
      banners: { panel: '', store: '' },
      emojis: {},
      ticket: { enabled: true, categoryId: '' },
      payment: { pixExpirationMinutes: 15, cartExpirationMinutes: 15 },
    }),
    tickets: new JsonStore(path.join(dataDir, 'tickets.json'), {}),
    audit: new JsonStore(path.join(dataDir, 'audit.json'), []),
  };

  async function init() {
    migrateLegacy(dataDir);
    for (const store of Object.values(stores)) await store.init();
  }

  const db = { stores, init };
  for (const [k, store] of Object.entries(stores)) db[k] = store;
  return db;
}

module.exports = { createDB };
