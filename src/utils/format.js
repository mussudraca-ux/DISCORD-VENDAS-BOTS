function moneyBRL(value) {
  const n = Number(value || 0);
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function truncate(str, max = 100) {
  const s = String(str || '');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function safeText(str, fallback = '—') {
  const s = String(str ?? '').trim();
  return s || fallback;
}

function nowISO() {
  return new Date().toISOString();
}

module.exports = { moneyBRL, truncate, safeText, nowISO };
