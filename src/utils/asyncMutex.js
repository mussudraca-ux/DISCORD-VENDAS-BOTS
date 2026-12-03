class AsyncMutex {
  constructor() {
    this._locks = new Map();
  }

  async acquire(key) {
    const prev = this._locks.get(key) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => { release = resolve; });
    this._locks.set(key, prev.then(() => current));
    await prev;
    return () => {
      release();
      if (this._locks.get(key) === current) this._locks.delete(key);
    };
  }

  async run(key, fn) {
    const release = await this.acquire(key);
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

module.exports = { AsyncMutex };
