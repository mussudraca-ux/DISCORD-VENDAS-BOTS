const levels = ['debug', 'info', 'warn', 'error'];
const current = process.env.LOG_LEVEL || 'info';

function should(level) {
  return levels.indexOf(level) >= levels.indexOf(current);
}

function ts() { return new Date().toISOString(); }

function log(level, msg, meta) {
  if (!should(level)) return;
  const line = `[${ts()}] [${level.toUpperCase()}] ${msg}`;
  if (meta !== undefined) console[level === 'debug' ? 'log' : level](line, meta);
  else console[level === 'debug' ? 'log' : level](line);
}

module.exports = {
  debug: (m, x) => log('debug', m, x),
  info: (m, x) => log('info', m, x),
  warn: (m, x) => log('warn', m, x),
  error: (m, x) => log('error', m, x),
};
