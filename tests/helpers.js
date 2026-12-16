'use strict';
// Charge les modules navigateur dans Node pour les tests unitaires.
global.window = globalThis;
Object.defineProperty(global, 'localStorage', {
  configurable: true,
  value: {
    _data: {},
    getItem(k) { return this._data[k] ?? null; },
    setItem(k, v) { this._data[k] = String(v); },
    removeItem(k) { delete this._data[k]; }
  }
});
for (const name of ['utils', 'catalog', 'state', 'network', 'economy', 'realtime', 'engine', 'accounts']) {
  require('../js/' + name + '.js');
}
module.exports = globalThis.DCG;
