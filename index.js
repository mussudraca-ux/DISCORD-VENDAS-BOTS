const http = require('http');
const { env, validateEnv } = require('./src/config/env');
const logger = require('./src/utils/logger');
const { createDB } = require('./src/database');

process.on('unhandledRejection', (e) => logger.error('unhandledRejection', e?.stack || e?.message || e));
process.on('uncaughtException', (e) => { logger.error('uncaughtException', e?.stack || e?.message || e); });
const { ProductService } = require('./src/services/ProductService');
const { StockService } = require('./src/services/StockService');
const { CouponService } = require('./src/services/CouponService');
const { OrderService } = require('./src/services/OrderService');
const { CustomerService } = require('./src/services/CustomerService');
const { LogService } = require('./src/services/LogService');
const { ConfigService } = require('./src/services/ConfigService');
const { CartService } = require('./src/services/CartService');
const { PaymentService } = require('./src/services/PaymentService');
const { DeliveryService } = require('./src/services/DeliveryService');
const { TicketService } = require('./src/services/TicketService');
const { VoiceService } = require('./src/services/VoiceService');
const { createClient } = require('./src/client');
const { PAYMENT_STATUS, ORDER_STATUS } = require('./src/config/constants');

async function main() {
  const check = validateEnv();
  if (!check.ok) {
    console.error('Variáveis ausentes:', check.missing.join(', '));
    console.error('Copie .env.example para .env e configure.');
    process.exit(1);
  }
  const db = createDB(path.join(process.cwd(), 'data'));
  await db.init();
  const { stores } = db;
  const services = {};
  services.products = new ProductService(db);
  services.stock = new StockService(db);
  services.coupons = new CouponService(db);
  services.orders = new OrderService(db);
  services.customers = new CustomerService(db);
  services.config = new ConfigService(db);
  services.carts = new CartService(db, env);
  services.payments = new PaymentService(db, env, logger);
  services.delivery = new DeliveryService(db, services.stock, logger);
  services.tickets = new TicketService(db, env);
  const ctx = { env, stores, db, services, logger };
  const client = await createClient(ctx);
  services.logs = new LogService(db, client, env);
  services.voice = new VoiceService(client, env, logger);
  ctx.client = client;

  client.once('ready', async () => {
    services.voice.start();
  });
  client.on('voiceStateUpdate', () => {
    services.voice.ensureConnected().catch((e) => logger.warn('Voice reconnect failed', e.message));
  });

  setInterval(async () => {
    try {
      const expired = await services.carts.expireOld();
      for (const c of expired) await services.logs.log('cart_expired', { cartId: c.id, userId: c.userId });
      const orders = await stores.orders.read();
      const now = Date.now();
      for (const o of orders) {
        if (o.paymentStatus === PAYMENT_STATUS.PENDING && o.payment?.expiresAt && new Date(o.payment.expiresAt).getTime() < now) {
          await services.orders.markPayment(o.id, PAYMENT_STATUS.EXPIRED, { reason: 'expired' });
          await services.orders.updateStatus(o.id, ORDER_STATUS.CANCELLED);
          await services.logs.log('payment_expired', { orderId: o.id, txid: o.payment?.txid });
        }
        if (o.paymentStatus === PAYMENT_STATUS.PENDING && o.payment?.txid) {
          const check = await services.payments.confirmByTxid(o.payment.txid);
          if (check.paid) {
            const amountOk = !check.amount || Number(check.amount) >= Number(o.total);
            const dup = await services.payments.isDuplicatePaidTxid(o.payment.txid, o.id);
            if (amountOk && !dup) {
              await services.orders.markPayment(o.id, PAYMENT_STATUS.PAID, { raw: { status: 'CONCLUIDA' }, amount: check.amount });
              const delivery = await services.delivery.deliver(o, client);
              await services.orders.updateStatus(o.id, delivery.ok ? ORDER_STATUS.DELIVERED : ORDER_STATUS.PAID);
              await services.customers.recordPurchase(o.userId, o.total, o.id);
              await services.logs.log('payment_confirmed', { orderId: o.id, txid: o.payment.txid, amount: o.total });
              try { const user = await client.users.fetch(o.userId); await user.send(`Pagamento confirmado. Pedido ${o.id}. ${delivery.message}`); } catch {}
            }
          }
        }
      }
    } catch (e) { logger.error('Polling error', e.message); }
  }, 15000);

  const port = Number(process.env.PORT) || 3000;
  http.createServer((req, res) => {
    if (req.url === '/health' || req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, bot: client.user?.tag || 'starting', uptime: process.uptime() }));
      return;
    }
    res.writeHead(404); res.end('Not found');
  }).listen(port, '0.0.0.0', () => logger.info(`HTTP keepalive na porta ${port}`));

  await client.login(env.DISCORD_TOKEN);
}

process.on('unhandledRejection', (e) => logger.error('unhandledRejection', e?.stack || e?.message || e));
process.on('uncaughtException', (e) => { logger.error('uncaughtException', e?.stack || e?.message || e); });
main().catch((e) => { logger.error('fatal', e?.stack || e?.message || e); process.exit(1); });