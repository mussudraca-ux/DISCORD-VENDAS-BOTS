const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { txid } = require('../utils/ids');
const { PAYMENT_STATUS } = require('../config/constants');

class PaymentService {
  constructor(db, env, logger) {
    this.stores = db?.stores || db;
    this.env = env;
    this.logger = logger;
  }
  _s() { return this.stores; }

  async createPix(order) {
    const value = Number(order.total).toFixed(2);
    const tx = txid();
    const body = {
      calendario: { expiracao: Math.max(60, Math.floor(Number(this.env?.PIX_EXPIRATION_SECONDS || 900))) },
      valor: { original: value },
      chave: this.env?.EFI_PIX_KEY,
      solicitacaoPagador: `Pedido ${order.id}`.slice(0, 140),
    };

    let resp;
    let brcode = null;
    let qrBuffer = null;
    let provider = 'efi';

    try {
      const EfiPay = require('sdk-node-apis-efi');
      const certPath = path.resolve(process.cwd(), this.env?.EFI_CERT_PATH || './certs/producao.p12');
      const opts = {
        sandbox: String(this.env?.EFI_SANDBOX) === 'true',
        client_id: this.env?.EFI_CLIENT_ID,
        client_secret: this.env?.EFI_CLIENT_SECRET,
        certificate: fs.existsSync(certPath) ? fs.readFileSync(certPath) : undefined,
        cert_base64: !fs.existsSync(certPath) && this.env?.EFI_CERT_BASE64 ? this.env.EFI_CERT_BASE64 : undefined,
      };
      const efi = new EfiPay(opts);
      resp = await efi.pixCreateImmediateCharge([], body);
      const locId = resp?.loc?.id;
      brcode = resp?.pixCopiaECola || resp?.pix?.copiaECola || null;
      if (!brcode && locId) {
        try { const qr = await efi.pixGenerateQRCode({ id: locId }); brcode = qr?.qrcode || qr?.pixCopiaECola || brcode; } catch {}
      }
    } catch (e) {
      this.logger?.warn?.('EFI Pix indisponível, usando fallback local', e?.message || e);
      provider = 'fallback';
      resp = { fallback: true, reason: e?.message || String(e) };
      brcode = `00020126BR.GOV.BCB.PIX-FAKE|${tx}|${value}`;
    }

    if (brcode) {
      try { qrBuffer = await QRCode.toBuffer(brcode, { type: 'png', width: 512, margin: 1 }); } catch {}
    }

    return {
      provider, txid: tx, brcode, qrBuffer, raw: resp,
      expiresAt: new Date(Date.now() + Number(this.env?.PIX_EXPIRATION_SECONDS || 900) * 1000).toISOString(),
      status: PAYMENT_STATUS.PENDING,
    };
  }

  async getPaidByTxid(txidValue) {
    const orders = Object.values(await this._s().orders.read() || {});
    return orders.find(o => (o.payment?.txid === txidValue || o.txid === txidValue) && o.paymentStatus === PAYMENT_STATUS.PAID) || null;
  }

  async isDuplicatePaid(txidValue, orderId) {
    const orders = Object.values(await this._s().orders.read() || {});
    return orders.some(o => o.id !== orderId && (o.payment?.txid === txidValue || o.txid === txidValue) && o.paymentStatus === PAYMENT_STATUS.PAID);
  }
}
module.exports = { PaymentService };
