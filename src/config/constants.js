const PRODUCT_TYPES = {
  LICENSE: 'license',
  LINK: 'link',
  FILE: 'file',
  ROLE: 'role',
  INSTRUCTIONS: 'instructions',
};

const ORDER_STATUS = {
  PENDING: 'pending',
  AWAITING_PAYMENT: 'awaiting_payment',
  PAID: 'paid',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
  FAILED: 'failed',
  REFUNDED: 'refunded',
};

const PAYMENT_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
};

const CART_STATUS = {
  OPEN: 'open',
  CHECKOUT: 'checkout',
  PAID: 'paid',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
};

module.exports = { PRODUCT_TYPES, ORDER_STATUS, PAYMENT_STATUS, CART_STATUS };
