const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { AsyncMutex } = require('../utils/asyncMutex');

class JsonStore {
  constructor(filePath, defaultValue) {
    this.filePath = filePath;
    this.defaultValue = defaultValue;
    this.mutex = new AsyncMutex();
    this._cache = undefined;
  }

  async init() {
    await fsp.mkdir(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      await this._atomicWrite(this.defaultValue);
    }
    await this.read();
  }

  async read() {
    return this.mutex.run(this.filePath, async () => {
      try {
        const raw = await fsp.readFile(this.filePath, 'utf8');
        this._cache = raw.trim() ? JSON.parse(raw) : structuredClone(this.defaultValue);
      } catch (err) {
        const backup = `${this.filePath}.bak`;
        try {
          if (fs.existsSync(backup)) {
            const raw = await fsp.readFile(backup, 'utf8');
            this._cache = JSON.parse(raw);
            await this._atomicWrite(this._cache);
            return structuredClone(this._cache);
          }
        } catch {}
        this._cache = structuredClone(this.defaultValue);
        await this._atomicWrite(this._cache);
      }
      return structuredClone(this._cache);
    });
  }

  async write(value) {
    return this.mutex.run(this.filePath, async () => {
      this._cache = value;
      await this._atomicWrite(value);
      return structuredClone(value);
    });
  }

  async update(mutator) {
    return this.mutex.run(this.filePath, async () => {
      const current = this._cache !== undefined ? structuredClone(this._cache) : await this._unsafeRead();
      const next = await mutator(current);
      this._cache = next;
      await this._atomicWrite(next);
      return structuredClone(next);
    });
  }

  async _unsafeRead() {
    try {
      const raw = await fsp.readFile(this.filePath, 'utf8');
      return raw.trim() ? JSON.parse(raw) : structuredClone(this.defaultValue);
    } catch {
      return structuredClone(this.defaultValue);
    }
  }

  async _atomicWrite(value) {
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const bak = `${this.filePath}.bak`;
    const data = JSON.stringify(value, null, 2);
    await fsp.writeFile(tmp, data, 'utf8');
    if (fs.existsSync(this.filePath)) {
      try { await fsp.copyFile(this.filePath, bak); } catch {}
    }
    await fsp.rename(tmp, this.filePath);
  }
}

module.exports = { JsonStore };
