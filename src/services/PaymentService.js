const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { txid } = require('../utils/ids');
const { PAYMENT_STATUS } = require('../config/constants');

class PaymentService {
  constructor(db, env, logger) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; this.env = env; this.logger = logger; this.efi = null; this.initEfi(); }
  initEfi() {
    if (!this.env.EFI_CLIENT_ID || !this.env.EFI_CLIENT_SECRET || !this.env.EFI_PIX_KEY) return;
    try {
      const EfiPay = require('sdk-node-apis-efi');
      const certPath = this.env.EFI_CERT_PATH ? path.resolve(process.cwd(), this.env.EFI_CERT_PATH) : undefined;
      const opts = { client_id: this.env.EFI_CLIENT_ID, client_secret: this.env.EFI_CLIENT_SECRET, sandbox: this.env.EFI_SANDBOX };
      if (certPath && fs.existsSync(certPath)) opts.certificate = fs.readFileSync(certPath);
      this.efi = new EfiPay(opts);
      this.logger.info('EFI Pix inicializado');
    } catch (e) { this.logger.warn('EFI Pix indisponível', { err: e.message }); }
  }

  available() { return !!this.efi; }

  async createPix({ amount, description, payerName, expiresSeconds }) {
    if (!this.efi) throw new Error('Gateway PIX não configurado. Configure EFI_* no .env.');
    const tx = txid();
    const body = {
      calendario: { expiracao: Math.max(60, Number(expiresSeconds || this.env.PAYMENT_TTL_MIN * 60)) },
      valor: { original: Number(amount).toFixed(2) },
      chave: this.env.EFI_PIX_KEY,
      solicitacaoPagador: String(description || 'Pedido').slice(0, 140),
    };
    const resp = await this.efi.pixCreateImmediateCharge([], body);
    const locId = resp.loc?.id;
    let brcode = resp.pixCopiaECola || resp.brcode;
    if (!brcode && locId) { try { const qr = await this.efi.pixGenerateQRCode({ id: locId }); brcode = qr.qrcode || qr.pixCopiaECola; } catch {} }
    if (!brcode) throw new Error('Falha ao gerar Pix Copia e Cola');
    const qrBuffer = await QRCode.toBuffer(brcode, { type: 'png', margin: 1, width: 320 });
    return {
      provider: 'efi', txid: resp.txid || tx, locId, brcode, qrBuffer,
      amount: Number(amount), status: PAYMENT_STATUS.PENDING, createdAt: new Date().toISOString(), raw: { txid: resp.txid, status: resp.status }
    };
  }

  async checkPix(txidValue) {
    if (!this.efi) return { status: PAYMENT_STATUS.PENDING, simulated: !this.env.PIX_KEY && !this.efi };
    const resp = await this.efi.pixDetailCharge({ txid: txidValue });
    const status = String(resp.status || '').toUpperCase();
    if (status === 'CONCLUIDA') return { status: PAYMENT_STATUS.PAID, raw: resp, endToEndId: resp.pix?.[0]?.endToEndId, paidAmount: Number(resp.pix?.[0]?.valor || resp.valor?.original || 0) };
    if (status === 'ATIVA') return { status: PAYMENT_STATUS.PENDING, raw: resp };
    if (status === 'REMOVIDA_PELO_USUARIO_RECEBEDOR' || status === 'REMOVIDA_PELO_PSP') return { status: PAYMENT_STATUS.EXPIRED, raw: resp };
    return { status: PAYMENT_STATUS.PENDING, raw: resp };
  }

  parseWebhook(body) {
    const items = Array.isArray(body?.pix) ? body.pix : [];
    return items.map(p => ({ txid: p.txid, endToEndId: p.endToEndId, value: Number(p.valor||0), raw: p })).filter(x=>x.txid);
  }

  async isDuplicatePaid(txidValue, orderId) {
    const orders = Object.values(await this.db.stores.orders.read());
    return orders.some(o => o.id !== orderId && (o.payment?.txid === txidValue || o.txid === txidValue) && o.paymentStatus === PAYMENT_STATUS.PAID);
  }
}
module.exports = { PaymentService };
