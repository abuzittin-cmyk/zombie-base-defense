/* Arayüz duman testi (ui.js + ui_shop.js) — tarayıcı olmadan sahte DOM ile.
   Kullanım: node test/ui_smoke.js  (proje kökünden) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = require('./harness.js');
const { Z } = H;
const ROOT = path.join(__dirname, '..');

/* ---------- sahte DOM ---------- */
class ClassList {
  constructor() { this.s = new Set(); }
  add() { for (const c of arguments) if (c) this.s.add(c); }
  remove() { for (const c of arguments) this.s.delete(c); }
  toggle(c, force) {
    if (force === undefined) { if (this.s.has(c)) this.s.delete(c); else this.s.add(c); }
    else if (force) this.s.add(c); else this.s.delete(c);
    return this.s.has(c);
  }
  contains(c) { return this.s.has(c); }
  toString() { return Array.from(this.s).join(' '); }
}
class El {
  constructor(tag, id) {
    this.tagName = String(tag || 'div').toUpperCase();
    this.id = id || '';
    this.style = {};
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.classList = new ClassList();
    this.textContent = '';
    this._innerHTML = '';
    this._text = null;
    this.scrollTop = 0;
    this.disabled = false;
    this.offsetWidth = 100;
    this.width = 100; this.height = 100;
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = String(v); this.children = []; }
  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  set className(v) { this.classList = new ClassList(); String(v).split(/\s+/).forEach((c) => { if (c) this.classList.add(c); }); }
  get className() { return this.classList.toString(); }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; }
  insertBefore(c, ref) { c.parentNode = this; const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; }
  removeAttribute(k) { delete this.attributes[k]; }
  _matches(sel) {
    sel = sel.trim();
    let m = sel.match(/^([a-zA-Z0-9]+)?(#[\w-]+)?((?:\.[\w-]+)*)(\[[^\]]+\])?$/);
    if (!m) return false;
    if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && this.id !== m[2].slice(1)) return false;
    if (m[3]) { for (const c of m[3].split('.').filter(Boolean)) if (!this.classList.contains(c)) return false; }
    if (m[4]) { const a = m[4].slice(1, -1); if (!Object.prototype.hasOwnProperty.call(this.attributes, a) && this.dataset[a] === undefined) return false; }
    return true;
  }
  closest(sel) { let e = this; while (e) { if (e._matches && e._matches(sel)) return e; e = e.parentNode; } return null; }
  querySelector(sel) {
    for (const c of this.children) { if (c._matches && c._matches(sel)) return c; const r = c.querySelector(sel); if (r) return r; }
    return null;
  }
  querySelectorAll() { return []; }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  removeEventListener(t, fn) { const a = this.listeners[t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
  dispatch(t, ev) {
    ev = ev || {}; ev.target = ev.target || this; ev.currentTarget = this;
    ev.preventDefault = ev.preventDefault || function () {}; ev.stopPropagation = ev.stopPropagation || function () {};
    const a = this.listeners[t] || [];
    for (const fn of a.slice()) fn.call(this, ev);
  }
  click() { this.dispatch('click', {}); }
  blur() {} focus() {}
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 118, height: 118, right: 118, bottom: 118 }; }
  getContext() { return H.ctx2d; }
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const byId = {};
const idRe = /id="([^"]+)"/g;
let mm;
while ((mm = idRe.exec(html))) { if (!byId[mm[1]]) byId[mm[1]] = new El('div', mm[1]); }
const body = new El('body');
const docListeners = {};
const winListeners = {};
const doc = {
  body: body, documentElement: new El('html'), hidden: false, visibilityState: 'visible', readyState: 'complete',
  createElement(tag) { return new El(tag); },
  getElementById(id) { if (!byId[id]) byId[id] = new El('div', id); return byId[id]; },
  querySelector(sel) {
    if (sel === '#intermission .inter-row') {
      const inter = byId['intermission'];
      if (!inter._row) { inter._row = new El('div'); inter._row.className = 'inter-row'; inter.appendChild(inter._row); }
      return inter._row;
    }
    if (sel === '#loading .load-bar') { byId._loadBar = byId._loadBar || new El('div'); return byId._loadBar; }
    return null;
  },
  querySelectorAll() { return []; },
  addEventListener(t, fn) { (docListeners[t] = docListeners[t] || []).push(fn); },
  removeEventListener() {}
};
global.document = doc;
global.addEventListener = function (t, fn) { (winListeners[t] = winListeners[t] || []).push(fn); };
global.removeEventListener = function () {};
global.matchMedia = function () { return { matches: false, addEventListener() {} }; };
function fireWin(t, ev) { for (const fn of (winListeners[t] || []).slice()) fn(ev || {}); }
function fireDoc(t, ev) { for (const fn of (docListeners[t] || []).slice()) fn(ev || {}); }

/* ---------- arayüz dosyalarını yükle ---------- */
for (const f of ['ui.js', 'ui_shop.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), { filename: 'js/' + f });
}

/* ---------- mini test altyapısı ---------- */
let pass = 0, fail = 0; const failures = [];
function check(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; failures.push(name); console.log('  ✗ ' + name + (extra !== undefined ? ' → ' + extra : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
function frames(g, sec, dt) { dt = dt || 1 / 30; const n = Math.ceil(sec / dt); for (let i = 0; i < n; i++) g.loop(dt); }

/* ============================================================ */
section('A. Kurulum & HUD');
H.clearSave();
const g = new Z.Game(H.makeEl('canvas'));
const ui = new Z.UI(g);
check('UI game.ui olarak bağlandı', g.ui === ui && ui.game === g);
check('Tüm HUD elemanları bulundu', !!(ui.el.cashVal && ui.el.baseFill && ui.el.waveNum && ui.el.fire && ui.el.shopBody && ui.el.settingsBody && ui.el.adClaim));
check('Ayarlar uygulandı', g.autoFire === true && g.settings.vibrate === true && g.sfx.enabled === true);
g.loop(1 / 30);
check('Nakit HUD $0', ui.el.cashVal.textContent === '$0', ui.el.cashVal.textContent);
check('Dalga HUD "Dalga 1"', ui.el.waveNum.textContent === 'Dalga 1', ui.el.waveNum.textContent);
check('Üs canı 140/140', ui.el.baseText.textContent === '140/140', ui.el.baseText.textContent);
check('Oyuncu canı 100/100', ui.el.playerText.textContent === '100/100', ui.el.playerText.textContent);
check('Silah HUD Yumruk / ∞', ui.el.wName.textContent === 'Yumruk' && ui.el.wAmmo.textContent === '∞', ui.el.wName.textContent + ' ' + ui.el.wAmmo.textContent);
check('Dalga arası kartı görünür', !ui.el.inter.classList.contains('hidden'));
check('Burada boss çubuğu gizli', ui.el.bossBar.classList.contains('hidden'));
check('Otomatik ateş butonu açık', ui.el.btnAuto.classList.contains('on'));

/* ============================================================ */
section('B. Mağaza sekmeleri & satın alımlar');
ui.openShop();
check('Mağaza açılınca oyun duraklar', g.paused === true && ui.shopOpen === true);
const tabs = ['weapons', 'base', 'turrets', 'guards', 'air', 'store', 'ads'];
const tabExpect = {
  weapons: ['Yumruk', 'Beyzbol Sopası', 'Roketatar', 'Delici Mermi', 'Alevli Mermi'],
  base: ['Baraka', 'Kuleler ve Duvarlar', 'Hava Üssü', 'Üs aşamaları'],
  turrets: ['Makineli Taret', 'Lazer Taret', 'Havan Topu', 'Füze Rampası'],
  guards: ['Bekçi Askerler', 'Yeni Bekçi İşe Al', 'Bekçi Eğitimi'],
  air: ['Savaş Helikopteri', 'F-16 Savaş Uçağı', 'Bombardıman Uçağı', 'Hava Üssü'],
  store: ['Başlangıç Paketi', 'VIP', 'Reklamları Kaldır', 'Elmas paketleri', 'Elması nakde çevir'],
  ads: ['Dalgadan 2x Para', '1 dk Minigun Dene', '1 dk F-16 Dene', 'Taretlere 2x Ateş Hızı']
};
for (const t of tabs) {
  let err = null;
  try { ui.shopTab = t; ui.renderShop(); } catch (e) { err = e; }
  const bodyHtml = ui.el.shopBody.innerHTML;
  const ok = !err && bodyHtml.length > 200 && tabExpect[t].every((s) => bodyHtml.indexOf(s) >= 0);
  check('Sekme: ' + t, ok, err ? String(err) : ('len=' + bodyHtml.length));
}
check('Mağaza alt bilgisi dolu', ui.el.shopFoot.textContent.length > 10);
check('Sekme düğmeleri oluşturuldu', (ui.el.shopTabs.innerHTML.match(/data-tab=/g) || []).length === 7);

// sekme tıklaması (delegasyon)
{
  const fakeTab = new El('button'); fakeTab.setAttribute('data-tab', 'turrets');
  const fakeEv = { target: { closest: (s) => (s === '.tab' ? fakeTab : null) } };
  ui.el.shopTabs.dispatch('click', fakeEv);
  check('Sekmeye tıklayınca içerik değişir', ui.shopTab === 'turrets' && ui.el.shopBody.innerHTML.indexOf('Makineli Taret') >= 0, ui.shopTab);
}

// para yokken satın alma denemesi → toast + satın alınmaz
ui.handleShopAction('buyWeapon', { id: 'bat' });
check('Yetersiz parada silah alınmaz', g.state.weapons.bat.owned === false && ui.el.toasts.children.length >= 1, ui.el.toasts.children.length);

// mağaza kart tıklaması (data-act delegasyonu)
g.state.cash = 250000;
ui.renderShop();
{
  const fakeBtn = new El('button'); fakeBtn.setAttribute('data-act', 'buyWeapon'); fakeBtn.dataset.id = 'bat';
  ui.el.shopBody.dispatch('click', { target: { closest: (s) => (s === '[data-act]' ? fakeBtn : null) } });
}
check('Karta tıklayınca silah satın alındı', g.state.weapons.bat.owned === true && g.state.equipped === 'bat' && g.state.cash === 249880, g.state.cash);
ui.handleShopAction('equip', { id: 'fists' });
ui.handleShopAction('upgWeapon', { id: 'bat', stat: 'dmg' });
check('Silah yükseltmesi', g.state.weapons.bat.dmgLv === 1);
ui.handleShopAction('buyWeapon', { id: 'pistol' });
check('Tabanca alındı & kuşanıldı', g.state.weapons.pistol.owned && g.state.equipped === 'pistol');
ui.handleShopAction('ammo', { id: 'pierce' });
check('Delici mermi alındı & aktif', g.state.ammo.pierce === true && g.state.activeAmmo === 'pierce');
ui.handleShopAction('ammo', { id: 'normal' });
check('Normal mermiye dönüş', g.state.activeAmmo === 'normal');
const pc0 = g.state.cash;
ui.handleShopAction('repair', {});
check('Üs onarımı (hasar yokken para gitmez)', g.state.cash === pc0);
g.state.baseHp = 50;
ui.renderShop();
ui.handleShopAction('repair', {});
check('Üs onarıldı', g.state.baseHp > 50);
ui.handleShopAction('buildTurret', { type: 'mg' });
check('Taret kuruldu', g.state.turrets.length === 1 && g.state.turrets[0].type === 'mg');
ui.handleShopAction('upgTurret', { idx: '0' });
check('Taret yükseltildi', g.state.turrets[0].lv === 2);
ui.handleShopAction('hireGuard', {});
check('Bekçi işe alındı', g.state.guards === 1);
ui.handleShopAction('upgGuards', {});
check('Bekçi eğitimi', g.state.guardLv === 1);
ui.handleShopAction('exchangeGems', {});
check('Elmas yokken takas yok', g.state.gems === 0);
g.state.gems = 25;
const gc0 = g.state.cash, gExp = Z.GEM_TO_CASH(g.state.wave);
ui.handleShopAction('exchangeGems', {});
check('Elmas nakde çevrildi', g.state.gems === 15 && g.state.cash === gc0 + gExp, g.state.cash - gc0 + ' vs ' + gExp);
ui.handleShopAction('buyIAP', { id: 'vip' });
ui.handleShopAction('buyIAP', { id: 'gems_m' });
check('IAP (demo): VIP + elmas paketi', g.state.perms.vip === true && g.state.gems === 165);
check('VIP ile para çarpanı 2x', g.cashMult() === 2);
const cashShopBefore = g.state.cash;
ui.handleShopAction('watchAd', { id: 'doubleWave' });
check('Mağazadan reklam açıldı', ui.adOpen === true);
frames(g, 5.6);
check('Reklam 5 sn sonra ödüle hazır', ui.adDone === true && ui.el.adClaim.disabled === false, ui.el.adClaim.textContent);

// reklam ödülünü al
ui.el.adClaim.click();
check('2x dalga ödülü verildi', g.trial.doubleWave === true && g.state.adsSeen === 1 && ui.adOpen === false);
check('Mağaza hâlâ açık ve oyun duraklamış', ui.shopOpen === true && g.paused === true);
check('Reklamdan sonra oyun duraklama mantığı', ui.el.adOverlay.classList.contains('hidden'));

// üs yükseltme → sinematik → mağaza kapanır
g.state.cash = 5000;
ui.shopTab = 'base'; ui.renderShop();
ui.handleShopAction('upgradeBase', {});
check('Üs yükseltme sinematiği başladı', !!g.cinematic && g.cinematic.level === 2);
check('Sinematikte mağaza kapandı', ui.shopOpen === false && ui.el.shopModal.classList.contains('hidden'));
check('Sinematik yazıları', ui.el.cineTitle.textContent === 'SEVİYE 2' && ui.el.cineName.textContent === 'Kuleler ve Duvarlar' && ui.el.cinematic.classList.contains('hidden') === false, ui.el.cineTitle.textContent + ' / ' + ui.el.cineName.textContent);
frames(g, 4.2);
check('Sinematik bitti ve katman kapandı', g.cinematic === null && ui.el.cinematic.classList.contains('hidden'));
check('Üs seviyesi 2, can 290', g.state.baseLevel === 2 && g.state.baseHp === 290, g.state.baseHp);
g.loop(1 / 30);
check('Üs seviyesi HUD güncellendi', ui.el.baseText.textContent === '290/290', ui.el.baseText.textContent);

// hava araçları (L5)
g.state.baseLevel = 5; g.swapBase(5, false); g.state.cash = 10000000;
ui.openShop(); ui.shopTab = 'air'; ui.renderShop();
ui.handleShopAction('buyAir', { id: 'f16' });
check('F-16 satın alındı', g.state.air.f16.owned === true && g.state.air.f16.lv === 1);
ui.handleShopAction('upgAir', { id: 'f16' });
check('F-16 yükseltildi', g.state.air.f16.lv === 2);
ui.handleShopAction('buyAir', { id: 'bomber' });
ui.handleShopAction('buyAir', { id: 'heli' });
check('Heli + bombardıman alındı', g.state.air.heli.owned && g.state.air.bomber.owned);
ui.renderShop();
check('Hava sekmesinde filo görünüyor', ui.el.shopBody.innerHTML.indexOf('✓ Filoda') >= 0);
ui.closeShop();
check('Mağaza kapanınca oyun devam eder', ui.shopOpen === false && g.paused === false);

/* ============================================================ */
section('C. Ayarlar');
ui.openSettings();
check('Ayarlar açılınca duraklar', ui.settingsOpen === true && g.paused === true);
check('Ayarlar içeriği', ['Ses Efektleri', 'Titreşim', 'Otomatik Ateş', 'Şimdi Kaydet', 'Oyunu Sıfırla', '+$500.000 (demo)'].every((s) => ui.el.settingsBody.innerHTML.indexOf(s) >= 0));
{
  const mk = (key) => ({ target: { closest: (s) => (s === '[data-set]' ? { getAttribute: () => key } : null) } });
  ui.el.settingsBody.dispatch('click', mk('sound'));
  check('Ses kapatıldı', g.sfx.enabled === false && ui.settings.sound === false);
  ui.el.settingsBody.dispatch('click', mk('sound'));
  check('Ses açıldı', g.sfx.enabled === true);
  ui.el.settingsBody.dispatch('click', mk('vibrate'));
  check('Titreşim kapatıldı', g.settings.vibrate === false && ui.settings.vibrate === false);
  ui.el.settingsBody.dispatch('click', mk('vibrate'));
  ui.el.settingsBody.dispatch('click', mk('autoFire'));
  check('Otomatik ateş kapatıldı', g.autoFire === false && !ui.el.btnAuto.classList.contains('on'));
  ui.el.btnAuto.click();
  check('AUTO butonu ile açıldı', g.autoFire === true && ui.el.btnAuto.classList.contains('on'));
}
{
  const mkAct = (act) => ({ target: { closest: (s) => (s === '[data-act]' ? { getAttribute: () => act } : null) } });
  ui.el.settingsBody.dispatch('click', mkAct('save'));
  check('Kaydet butonu localStorage yazdı', !!H.store[Z.SAVE_KEY]);
  const before = g.state.cash;
  ui.el.settingsBody.dispatch('click', mkAct('devCash'));
  check('Gizli demo butonu +$500.000', g.state.cash === before + 500000);
  ui.el.settingsBody.dispatch('click', mkAct('reset'));
  check('Sıfırlama ilk basışta onay ister', ui.confirmReset === true && g.state.cash === before + 500000);
  check('Onay metni değişti', ui.el.settingsBody.innerHTML.indexOf('Emin misin') >= 0);
  ui.el.settingsBody.dispatch('click', mkAct('reset'));
  check('Sıfırlama onaylandı', g.state.cash === 0 && g.state.wave === 0 && g.state.baseLevel === 1 && ui.settingsOpen === false);
}
ui.openSettings(); ui.closeSettings();

/* ============================================================ */
section('D. Dalga akışı, reklamlar, boss, çevrimdışı');
// ilk dalgayı başlat
g.state.cash = 1000000;
ui.openShop(); ui.renderShop();
ui.closeShop();
ui.el.btnStart.click();
check('Hemen Başlat dalgayı açtı', g.phase === 'wave' && g.state.wave === 1);
check('Dalga afişi gösterildi', !ui.el.banner.classList.contains('hidden') && ui.el.wbMain.textContent === 'DALGA 1', ui.el.wbMain.textContent);
frames(g, 0.5);
check('Afiş sonrası dalga sayacı', /Kalan: \d+/.test(ui.el.waveSub.textContent), ui.el.waveSub.textContent);

// boss çubuğu
g.boss = { def: { name: 'DEV ZOMBİ' }, hp: 400, hpMax: 1000, dead: false };
g.loop(1 / 30);
check('Boss çubuğu göründü', !ui.el.bossBar.classList.contains('hidden') && ui.el.bossName.textContent === 'DEV ZOMBİ' && ui.el.bossFill.style.width === '40%', ui.el.bossFill.style.width);
g.boss = null;
g.loop(1 / 30);
check('Boss çubuğu gizlendi', ui.el.bossBar.classList.contains('hidden'));

// dalga temizleme (reklamsız, 1. dalga)
g.zombies.length = 0; g.spawnQueue.length = 0; g.boss = null;
g.grantAdReward('doubleWave'); // 2x para ödülü (dalga içinde alınmış gibi)
const cBefore = g.state.cash;
g.completeWave();
check('Dalga temizlendi (2x bonus ile)', g.phase === 'intermission' && g.trial.doubleWave === false && g.state.wave === 1 && g.state.cash === cBefore + Z.waveBonus(1) * 2, g.state.cash - cBefore);
check('Sonuç bildirimi', ui.lastClear && ui.lastClear.wave === 1 && ui.lastClear.info.doubled === true && ui.lastClear.bonus === Z.waveBonus(1) * 2);
frames(g, 0.3);
check('Dalga arası kartı: DALGA 2', !ui.el.inter.classList.contains('hidden') && ui.el.interTitle.textContent.indexOf('DALGA 2') >= 0, ui.el.interTitle.textContent);
check('Dalga arası alt yazı temizlendi', ui.el.interSub.innerHTML.indexOf('temizlendi') >= 0, ui.el.interSub.innerHTML);
check('2x reklam butonu tekrar göründü', ui.el.btnInterAd.classList.contains('hidden') === false);
// karttaki 2x reklam butonu
ui.el.btnInterAd.click();
check('Dalga arası 2x reklam açıldı', ui.adOpen === true && g.paused === true);
frames(g, 5.6);
ui.el.adClaim.click();
check('2x reklam ödülü aktif', g.trial.doubleWave === true && g.paused === false && ui.adOpen === false);
ui.el.btnInterAd.classList.add('hidden');
frames(g, 0.2);
check('2x aktifken buton gizli kalır', ui.el.btnInterAd.classList.contains('hidden'));

// geçiş reklamı: 4. dalga sonu
g.state.wave = 4; g.phase = 'wave'; g.zombies.length = 0; g.spawnQueue.length = 0; g.state.perms.noAds = false; g.state.wavesCleared = 3;
g.completeWave();
check('Geçiş reklamı açıldı ve oyun duraklaldı', ui.adOpen === true && g.paused === true && g.state.wavesCleared === 4);
frames(g, 4.0);
check('Geçiş reklamı "Devam Et" gösteriyor', ui.adDone === true && ui.el.adClaim.textContent.indexOf('Devam') >= 0, ui.el.adClaim.textContent);
ui.el.adClaim.click();
check('Geçiş reklamı sonrası oyun devam ediyor', ui.adOpen === false && g.paused === false && g.phase === 'intermission');

// çevrimdışı modal + 2x reklam
g.addCash(1000);
const offBase = g.state.cash;
g.pendingOffline = { seconds: 7200, amount: 5000, minutes: 120 };
ui.showOfflineIfAny();
check('Çevrimdışı modal açıldı', ui.offlineOpen === true && g.paused === true && ui.el.offlineAmount.textContent === '$5.000', ui.el.offlineAmount.textContent);
ui.el.offlineDouble.click();
check('Çevrimdışı 2x reklamı açıldı', ui.adOpen === true);
frames(g, 5.6);
ui.el.adClaim.click();
check('Çevrimdışı 2x toplandı (+$10.000)', g.pendingOffline === null && g.state.cash === offBase + 10000 && ui.offlineOpen === false && g.paused === false, g.state.cash - offBase);

// reklam ödülleri: minigun, f16, overdrive
for (const id of ['minigun', 'f16', 'overdrive']) {
  g.state.baseLevel = 5;
  ui.openRewardAd(id);
  frames(g, 5.6);
  ui.el.adClaim.click();
}
check('Deneme ödülleri verildi (minigun/f16/overdrive)', g.trial.minigun > 50 && g.trial.f16 > 50 && g.trial.overdrive > 50 && g.state.adsSeen >= 4, g.trial.minigun + '/' + g.trial.f16 + '/' + g.trial.overdrive);
g.loop(1 / 30);
check('Silah HUD deneme minigununu gösterir', ui.el.wName.textContent.indexOf('Minigun') >= 0 && ui.el.wIcon.textContent === '🌀', ui.el.wName.textContent);
check('Güçlendirme rozetleri görünür', ui.el.buffs.innerHTML.indexOf('Minigun') >= 0 && ui.el.buffs.innerHTML.indexOf('F-16') >= 0 && ui.el.buffs.innerHTML.indexOf('Taret 2x') >= 0);
check('Deneme süreleri oyunla birlikte azalıyor', (frames(g, 2.0), g.trial.minigun < 59), g.trial.minigun);

/* ============================================================ */
section('E. Kontroller & silah değiştirme');
g.state.baseLevel = 1; g.swapBase(1, false);
g.state.weapons.bat.owned = true; g.state.weapons.pistol.owned = true; g.state.equipped = 'fists';
const owned = Z.WEAPONS.filter((w) => g.state.weapons[w.id].owned);
{
  const idx = owned.findIndex((w) => w.id === 'fists');
  ui.el.btnSwap.click();
  check('Silah değiştirme sırası', g.state.equipped === owned[(idx + 1) % owned.length].id, g.state.equipped);
}
// joystick
{
  const j = ui.el.joy;
  j.dispatch('pointerdown', { pointerId: 1, clientX: 59, clientY: 59 });
  check('Joystick basıldı', ui.joy.active === true);
  j.dispatch('pointermove', { pointerId: 1, clientX: 59 + 40, clientY: 59 });
  check('Joystick sağa', ui.joy.x > 0.9 && Math.abs(ui.joy.y) < 0.01, ui.joy.x + ',' + ui.joy.y);
  g.loop(1 / 30);
  check('Joystick girişi oyuna yansıdı', g.input.mx > 0.9 && Math.abs(g.input.mz) < 0.01, g.input.mx + ',' + g.input.mz);
  j.dispatch('pointerup', { pointerId: 1 });
  g.loop(1 / 30);
  check('Joystick bırakıldı', ui.joy.active === false && g.input.mx === 0);
}
// klavye
{
  fireWin('keydown', { code: 'KeyW', repeat: false, preventDefault() {} });
  fireWin('keydown', { code: 'KeyD', repeat: false, preventDefault() {} });
  fireWin('keydown', { code: 'Space', repeat: false, preventDefault() {} });
  g.loop(1 / 30);
  check('Klavye hareketi (W+D)', g.input.mx > 0.6 && g.input.mz < -0.6, g.input.mx + ',' + g.input.mz);
  check('Boşluk tuşu ateş', g.input.firing === true);
  fireWin('keyup', { code: 'KeyW' }); fireWin('keyup', { code: 'KeyD' }); fireWin('keyup', { code: 'Space' });
  g.loop(1 / 30);
  check('Tuşlar bırakıldı', g.input.mx === 0 && g.input.mz === 0 && g.input.firing === false);
  // modal açıkken giriş engellenir
  ui.openShop();
  fireWin('keydown', { code: 'KeyD', repeat: false, preventDefault() {} });
  g.loop(1 / 30);
  check('Modal açıkken hareket engelli', g.input.mx === 0);
  fireWin('keyup', { code: 'KeyD' });
  fireWin('keydown', { code: 'Escape', repeat: false, preventDefault() {} });
  check('Esc en üstteki modalı kapatır', ui.shopOpen === false && g.paused === false);
  // B tuşu mağazayı açar
  fireWin('keydown', { code: 'KeyB', repeat: false, preventDefault() {} });
  check('B tuşu mağazayı açar', ui.shopOpen === true);
  ui.closeShop();
}
// FIRE butonu basılı tutma
{
  g.autoFire = false;
  ui.el.fire.dispatch('pointerdown', { pointerId: 2, preventDefault() {} });
  g.loop(1 / 30);
  check('FIRE basılıyken firing açık', g.input.firing === true && ui.el.fire.classList.contains('down'));
  ui.el.fire.dispatch('pointerup', { pointerId: 2 });
  g.loop(1 / 30);
  check('FIRE bırakılınca kapalı', g.input.firing === false);
  g.autoFire = true;
}
// HUD: mermi & doldurma göstergesi
{
  g.state.equipped = 'pistol';
  g.trial.minigun = 0; g.trial.f16 = 0; g.trial.overdrive = 0; g.cinematic = null;
  g.player.magId = 'pistol'; g.player.magLeft = 12; g.player.reloading = false; g.player.reloadT = 0;
  g.loop(1 / 30);
  check('Tabanca mermisi 12 / 12', ui.el.wAmmo.textContent === '12 / 12', ui.el.wAmmo.textContent);
  g.player.magLeft = 0; g.player.reloading = true; g.player.reloadT = 0.55; ui.onPlayerReload(1.1);
  g.loop(1 / 30);
  check('Doldurma çubuğu görünür', ui.el.reloadBar.classList.contains('show') && ui.el.wAmmo.textContent.indexOf('Dolduruluyor') >= 0, ui.el.wAmmo.textContent);
  g.player.reloading = false; g.player.magLeft = 12;
  g.loop(1 / 30);
  check('Doldurma çubuğu gizlendi', !ui.el.reloadBar.classList.contains('show'));
}

/* ============================================================ */
section('F. Kenar durumları');
check('onBaseHit / hurtVignette / flashScreen çalışır', (ui.onBaseHit(), ui.hurtVignette(), ui.flashScreen(), ui.el.hurt.classList.contains('show') && ui.el.baseHp.classList.contains('hit')), 'ok');
frames(g, 0.4);
check('Geçici sınıflar temizlendi', !ui.el.hurt.classList.contains('show'));
check('hasAffordable çökmez', typeof ui.hasAffordable(g) === 'boolean');
check('clearMotion girişi sıfırlar', (ui.clearMotion(), g.input.mx === 0 && g.input.firing === false));
// boss dalgası afişi
ui.onWaveStart(5, true);
check('Boss dalgası afişi', ui.el.banner.classList.contains('boss') && ui.el.wbSub.textContent.indexOf('DEV ZOMBİ') >= 0, ui.el.wbSub.textContent);
frames(g, 2.2);
check('Afiş süresi dolunca gizlenir', ui.el.banner.classList.contains('hidden'));
// boss öldürme / dalga yıkımı bildirimleri
ui.onBossSpawn(); ui.onBossDefeated();
check('Boss bildirimleri toast üretir', ui.el.toasts.children.length >= 1);
g.state.wave = 6; g.phase = 'wave'; g.state.baseHp = 10; g.zombies.length = 0; g.spawnQueue.length = 0;
g.completeWave();
g.destroyBase();
frames(g, 0.2);
check('Üs yıkımı kartı', ui.lastClear && ui.lastClear.info.destroyed === true && ui.el.interTitle.textContent.indexOf('DALGA 7') >= 0, ui.el.interTitle.textContent);
check('Üs yıkımı alt yazısı', ui.el.interSub.innerHTML.indexOf('Üs yıkıldı') >= 0, ui.el.interSub.innerHTML);
check('Toast kutusu en fazla 3 bildirim tutar', ui.el.toasts.children.length <= 3, ui.el.toasts.children.length);
// toast temizliği (setTimeout çağrılmadan da kutu yönetimi çalışır)
ui.toast('a'); ui.toast('b'); ui.toast('c'); ui.toast('d');
check('Toast sınırı 3', ui.el.toasts.children.length === 3, ui.el.toasts.children.length);

/* ============================================================ */
section('G. main.js açılışı & pencere olayları');
{
  g.save();
  const rafQ = [];
  global.requestAnimationFrame = function (fn) { rafQ.push(fn); return rafQ.length; };
  global.cancelAnimationFrame = function () {};
  delete global.__ZBD;
  const loadingEl = doc.getElementById('loading');
  loadingEl.classList.remove('done');
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8'), { filename: 'js/main.js' });
  check('main.js oyunu ve arayüzü kurdu', !!global.__ZBD && !!global.__ZBD.game && !!global.__ZBD.ui);
  const mg = global.__ZBD.game, mu = global.__ZBD.ui;
  check('Kayıtlı oyun yüklendi', mg.loadedFromSave === true && mg.state.wave === g.state.wave, 'wave=' + mg.state.wave);
  check('Yükleme ekranı ilk kareye kadar açık', !loadingEl.classList.contains('done'));
  check('İlk kare rAF kuyruğunda', rafQ.length === 1);
  rafQ.shift()(1000);
  check('İlk kareden sonra yükleme ekranı kapandı', loadingEl.classList.contains('done'));
  for (let i = 0; i < 12 && rafQ.length; i++) rafQ.shift()(1000 + (i + 1) * 16.7);
  check('Ana döngü kare planlamaya devam ediyor', rafQ.length === 1);
  check('HUD ana döngüyle güncellendi', mu.el.cashVal.textContent === Z.fmtMoney(mg.state.cash), mu.el.cashVal.textContent + ' vs ' + Z.fmtMoney(mg.state.cash));
  // büyük zaman sıçraması en fazla 2 alt adım işler (<= 0.1 sn)
  const t0 = mg.time, lastTs = 1000 + 12 * 16.7;
  rafQ.shift()(lastTs + 600);
  check('Zaman sıçraması sınırlandı (<= 0.1 sn)', mg.time - t0 <= 0.1001 && mg.time - t0 > 0.05, (mg.time - t0).toFixed(4));
  check('Sıçramadan sonra döngü sürüyor', rafQ.length === 1);
  // görünürlük: sekme gizlenince duraklat + kaydet
  let saves = 0; const origSave = mg.save.bind(mg); mg.save = function () { saves++; origSave(); };
  doc.hidden = true; fireDoc('visibilitychange');
  check('Sekme gizlenince duraklatıldı ve kaydedildi', mg.hiddenPaused === true && saves === 1);
  const ht0 = mg.time;
  rafQ.shift()(lastTs + 616 + 16.7);
  check('Gizliyken oyun zamanı ilerlemiyor', mg.time === ht0, mg.time - ht0);
  doc.hidden = false; fireDoc('visibilitychange');
  check('Sekmeye dönünce devam ediyor', mg.hiddenPaused === false);
  rafQ.shift()(lastTs + 700);
  check('Dönüşte oyun zamanı ilerliyor', mg.time > ht0);
  // ilk kullanıcı hareketi sesi başlatmayı dener (hata vermemeli)
  let unlockErr = null;
  try { fireWin('pointerdown', {}); fireWin('keydown', { code: 'KeyW', repeat: false, preventDefault() {} }); fireWin('keyup', { code: 'KeyW' }); } catch (e) { unlockErr = e; }
  check('Ses kilidi açma olayı hata vermez', unlockErr === null, unlockErr && String(unlockErr));
  // sayfa kapanırken kaydet
  const s0 = saves; fireWin('pagehide', {});
  check('pagehide kaydeder', saves === s0 + 1);

  /* ---- arayüz eşliğinde canlı dalga (entegrasyon) ---- */
  mg.resetGame();
  mg.phase = 'intermission'; mg.intermissionT = 0.05;
  mg.state.cash = 1000;
  mg.buyWeapon('pistol');
  let liveErr = null, steps = 0;
  try {
    for (; steps < 30 * 60; steps++) {
      mg.loop(1 / 30);
      if (mg.state.wavesCleared >= 1 && mg.phase === 'intermission') break;
    }
    mg.loop(1 / 30); mg.loop(1 / 30);
  } catch (e) { liveErr = e; }
  check('Canlı dalga arayüzle hatasız oynandı', liveErr === null, liveErr && (liveErr.stack || String(liveErr)));
  check('Dalga 1 arayüz eşliğinde temizlendi', mg.state.wavesCleared === 1 && mg.phase === 'intermission' && mg.state.kills >= 8,
    'wavesCleared=' + mg.state.wavesCleared + ' kills=' + mg.state.kills + ' phase=' + mg.phase + ' steps=' + steps);
  check('Canlı dalga sonrası HUD tutarlı', mu.el.cashVal.textContent === Z.fmtMoney(mg.state.cash) && mg.state.cash > 150,
    mu.el.cashVal.textContent + ' / ' + mg.state.cash);
  check('Dalga arası kartı dalga 2 diyor', mu.el.interTitle.textContent.indexOf('DALGA 2') >= 0 && mu.el.interSub.innerHTML.indexOf('temizlendi') >= 0,
    mu.el.interTitle.textContent + ' | ' + mu.el.interSub.innerHTML);
  check('Canlı dalga sonrası oyuncu ve üs ayakta', mg.state.baseHp > 0 && mg.player.hp > 0 && !mg.player.dead, mg.state.baseHp + '/' + mg.player.hp);
  // otomatik ateş kapalıyken FIRE basılı tutularak ikinci dalga kısa süre oynanır (mermi/doldurma HUD'ı canlı)
  mg.autoFire = false;
  mg.skipIntermission();
  mu.el.fire.dispatch('pointerdown', { pointerId: 9, preventDefault() {} });
  let liveErr2 = null, shots = 0;
  try {
    for (let i = 0; i < 30 * 5; i++) { mg.loop(1 / 30); if (mg.player.fireCd > 0.05) shots++; }
  } catch (e) { liveErr2 = e; }
  mu.el.fire.dispatch('pointerup', { pointerId: 9 });
  check('FIRE ile canlı dalga hatasız oynandı', liveErr2 === null && mg.state.wave === 2 && mg.phase === 'wave' && shots > 0,
    (liveErr2 && String(liveErr2)) || ('wave=' + mg.state.wave + ' phase=' + mg.phase + ' shots=' + shots));
  check('Otomatik ateş kapalıyken HUD mermi/doldurma gösterir', /\d+ \/ \d+|Dolduruluyor/.test(mu.el.wAmmo.textContent), mu.el.wAmmo.textContent);
  mg.autoFire = true;
}

console.log('\n============================================');
console.log('UI SONUÇ: ' + pass + ' geçti, ' + fail + ' başarısız');
if (fail > 0) { console.log('Başarısızlar:\n - ' + failures.join('\n - ')); process.exit(1); }
process.exit(0);
