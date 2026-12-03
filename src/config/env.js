const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function cleanId(v) {
  const s = String(v || '').trim();
  if (!s || /opcional|seu_|your_|here|placeholder/i.test(s)) return '';
  return /^\d{15,25}$/.test(s) ? s : '';
}

const env = {
  DISCORD_TOKEN: process.env.DISCORD_TOKEN || '',
  CLIENT_ID: cleanId(process.env.DISCORD_CLIENT_ID || process.env.CLIENT_ID),
  GUILD_ID: cleanId(process.env.GUILD_ID),
  EFI_CLIENT_ID: process.env.EFI_CLIENT_ID || '',
  EFI_CLIENT_SECRET: process.env.EFI_CLIENT_SECRET || '',
  EFI_SANDBOX: bool(process.env.EFI_SANDBOX, false),
  EFI_CERT_PATH: process.env.EFI_CERT_PATH || '',
  EFI_CERT_BASE64: process.env.EFI_CERT_BASE64 || '',
  PIX_KEY: process.env.PIX_KEY || '',
  LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID || '',
  SALES_LOG_CHANNEL_ID: process.env.SALES_LOG_CHANNEL_ID || '',
  TICKET_CATEGORY_ID: process.env.TICKET_CATEGORY_ID || '',
  SUPPORT_ROLE_ID: process.env.SUPPORT_ROLE_ID || '',
  CUSTOMER_ROLE_ID: process.env.CUSTOMER_ROLE_ID || '',
  TIMEZONE: process.env.TIMEZONE || 'America/Sao_Paulo',
  CART_EXPIRATION_MINUTES: num(process.env.CART_EXPIRATION_MINUTES, 15),
  PAYMENT_EXPIRATION_MINUTES: num(process.env.PAYMENT_EXPIRATION_MINUTES, 15),
  DATA_DIR: path.resolve(process.cwd(), process.env.DATA_DIR || './data'),
  VOICE_CHANNEL_ID: process.env.VOICE_CHANNEL_ID || '',
  VOICE_SELF_MUTE: bool(process.env.VOICE_SELF_MUTE, true),
  VOICE_SELF_DEAF: bool(process.env.VOICE_SELF_DEAF, true),
};

function validateEnv() {
  const missing = [];
  if (!env.DISCORD_TOKEN) missing.push('DISCORD_TOKEN');
  return { ok: missing.length === 0, missing };
}

module.exports = { env, validateEnv };
