/* Node duman testi: tarayıcı olmadan oyun çekirdeğini ve dengeyi dener.
   Kullanım: node test/smoke.js  (proje kökünden) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

/* ---------- DOM / tarayıcı taklitleri ---------- */
const ctx2d = new Proxy({}, {
  get(t, p) {
    if (p in t) return t[p];
    if (p === 'createLinearGradient' || p === 'createRadialGradient') return function () { return { addColorStop() {} }; };
    if (p === 'measureText') return function () { return { width: 10 }; };
    if (p === 'canvas') return { width: 64, height: 64 };
    return function () {};
  },
  set(t, p, v) { t[p] = v; return true; }
});
function makeEl(tag) {
  const el = {
    tagName: tag || 'div', style: {}, children: [], textContent: '', innerHTML: '', className: '', width: 64, height: 64,
    dataset: {}, parentNode: null,
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; }, focus() {}, blur() {}, click() {},
    getContext() { return ctx2d; }, getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }
  };
  return el;
}

global.window = global;
global.self = global;
global.document = {
  createElement: makeEl,
  getElementById() { return makeEl('div'); },
  querySelector() { return null; }, querySelectorAll() { return []; },
  addEventListener() {}, removeEventListener() {},
  body: makeEl('body'), documentElement: makeEl('html'), hidden: false, visibilityState: 'visible'
};
global.innerWidth = 412; global.innerHeight = 892; global.devicePixelRatio = 2;
global.addEventListener = function () {}; global.removeEventListener = function () {};
global.requestAnimationFrame = function () { return 0; };
try { Object.defineProperty(global, 'navigator', { value: { vibrate() { return true; }, userAgent: 'node-smoke' }, configurable: true }); } catch (e) { /* zaten var */ }
const store = {};
global.localStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; }
};

/* ---------- THREE + stub renderer ---------- */
const THREE = require(path.join(ROOT, 'lib/three.min.js'));
global.THREE = THREE;
THREE.WebGLRenderer = function () {
  return { setPixelRatio() {}, setSize() {}, render() {}, outputColorSpace: '', domElement: makeEl('canvas'), dispose() {} };
};

/* ---------- Oyun dosyalarını yükle (index.html sırası) ---------- */
const FILES = ['config.js', 'utils.js', 'audio.js', 'models.js', 'models_bases_a.js', 'models_bases_b.js', 'game.js', 'game_combat.js', 'game_air.js'];
for (const f of FILES) {
  const code = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
  vm.runInThisContext(code, { filename: 'js/' + f });
}
const Z = global.ZBD;


function clearSave() { for (const k in store) { if (Object.prototype.hasOwnProperty.call(store, k)) delete store[k]; } }
function makeUI() {
  const log = { waves: [], days: [], clears: [], toasts: [], ads: 0, inters: 0, cinematics: 0, upgrades: [], traders: [], bests: [] };
  const ui = {
    log,
    toast(m, k) { log.toasts.push(m); }, onCash() {}, onGems() {}, flashScreen() {}, hurtVignette() {}, onBaseHit() {}, onPlayerReload() {}, frame() {},
    onDayStart(d, boss) { log.days.push({ day: d, boss: !!boss }); log.waves.push(d); },
    onDayClear(d, bonus, info) { log.clears.push({ day: d, w: d, wave: d, bonus, info }); },
    onDayBest(d) { log.bests.push(d); },
    onTraderVisit(d) { log.traders.push(d); },
    onBossSpawn() {}, onBossDefeated() {}, onCinematicStart() { log.cinematics++; }, onBaseUpgraded(l) { log.upgrades.push(l); },
    showInterstitial(cb) { log.inters++; cb(); }
  };
  return ui;
}
// keepSave=true ise kayıt silinmez (kayıt yükleme testleri için)
function newGame(ui, keepSave) {
  if (!keepSave) clearSave();
  return new Z.Game(makeEl('canvas'), ui || makeUI());
}
function step(g, seconds, dt) {
  dt = dt || 1 / 30;
  const n = Math.ceil(seconds / dt);
  for (let i = 0; i < n; i++) g.loop(dt);
}
function freshZombie(g, type, x, z, day) {
  const old = g.state.day;
  if (day) g.state.day = day;
  const zb = g.spawnZombie(type || 'walker');
  g.state.day = old;
  zb.model.group.position.set(x, 0, z); zb.pos.y = 0;
  zb.spawnT = 1; zb.hp = zb.hpMax = Math.max(zb.hp, 5000);
  return zb;
}
module.exports = { Z, THREE, makeEl, makeUI, newGame, step, freshZombie, clearSave, store, ctx2d };
