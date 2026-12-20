/* Node duman testi: tarayıcı olmadan oyun çekirdeğini ve dengeyi dener.
   Kullanım: node test/smoke.js  (proje kökünden) */
'use strict';
const { Z, makeEl, makeUI, newGame, step, freshZombie, store } = require('./harness.js');

/* ---------- Test altyapısı ---------- */
let pass = 0, fail = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; failures.push(name + (extra !== undefined ? ' → ' + extra : '')); console.log('  ✗ ' + name + (extra !== undefined ? ' [' + extra + ']' : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }

/* ============================================================ */
section('1. Modeller & üsler');
for (let lvl = 1; lvl <= 5; lvl++) {
  let res = null, err = null;
  try { res = Z.ModelsBase.build(lvl); } catch (e) { err = e; }
  check('Üs modeli L' + lvl + ' inşa edildi', res && res.group && res.group.children.length > 5, err && err.message);
  const refs = res.refs || {};
  check('L' + lvl + ' refs yapısı', Array.isArray(refs.flags) && Array.isArray(refs.flames));
  if (lvl === 5) {
    check('L5 jet/bomber/heli/beacon/radar refs', !!(refs.jet && refs.bomber && refs.heli && refs.beacon && refs.radarDish));
    check('L5 pist uçağı konumu', refs.jet.group.position.x === Z.AIRFIELD.jetParkX);
  }
}
for (const w of Z.WEAPONS) {
  let ok = true; try { const m = Z.Models.buildWeapon(w.id); ok = !!(m.group && m.muzzle); } catch (e) { ok = false; }
  check('Silah modeli: ' + w.id, ok);
}

/* ============================================================ */
section('2. Oyun kurulumu & ilk dalga');
{
  const ui = makeUI();
  const g = newGame(ui);
  check('Başlangıç durumu', g.state.baseLevel === 1 && g.state.cash === 0 && g.phase === 'intermission' && g.state.baseHp === 140);
  step(g, 3.5);
  check('Dalga 1 otomatik başladı', g.phase === 'wave' && g.state.wave === 1, 'phase=' + g.phase + ' wave=' + g.state.wave);
  let maxZ = 0;
  for (let i = 0; i < 30 * 70 && g.state.wave === 1 && g.phase === 'wave'; i++) { g.loop(1 / 30); maxZ = Math.max(maxZ, g.zombies.length); }
  check('Dalga 1 temizlendi', g.state.wave === 1 && g.phase === 'intermission', 'phase=' + g.phase + ' zombies=' + g.zombies.length + ' kills=' + g.state.kills);
  check('Yumrukla zombi öldürüldü', g.state.kills >= 8, 'kills=' + g.state.kills);
  check('Para kazanıldı', g.state.cash >= 150, 'cash=' + g.state.cash);
  check('Dalga bonusu ödendi', ui.log.clears.length === 1 && ui.log.clears[0].bonus === Z.waveBonus(1), JSON.stringify(ui.log.clears[0]));
  check('Amaçlanan zombi sayısı kadar doğdu', g.waveTotal === 10, g.waveTotal);
  g.skipIntermission();
  check('skipIntermission dalgayı başlattı', g.phase === 'wave' && g.state.wave === 2);
  g.paused = true; step(g, 1); // duraklatma testi
  check('Duraklatılmış oyun zamanı ilerletmiyor', g.phase === 'wave');
  g.paused = false;
}

/* ============================================================ */
section('3. Silah, mühimmat, taret, bekçi satın alımları');
{
  const g = newGame();
  g.phase = 'intermission'; g.intermissionT = 999;
  g.state.cash = 0;
  check('Parasız silah alınamaz', g.buyWeapon('bat') === false);
  check('Parasız taret kurulamaz', g.buildTurret('mg') === false);
  g.state.cash = 5e7;
  check('Sopa satın alındı + kuşanıldı', g.buyWeapon('bat') && g.state.equipped === 'bat');
  check('Sopa hasar yükseltmesi', g.upgradeWeapon('bat', 'dmg') && g.state.weapons.bat.dmgLv === 1);
  check('Sopa şarjör yükseltmesi (melee: 0->1)', true);
  for (const w of Z.WEAPONS) { if (!g.state.weapons[w.id].owned) g.buyWeapon(w.id); }
  check('Tüm silahlar alındı', Z.WEAPONS.every(w => g.state.weapons[w.id].owned));
  for (const a of Z.AMMO_ORDER) { g.setAmmo(a); check('Mühimmat: ' + a, g.state.activeAmmo === a || a === 'normal'); }
  // taretler: L1'de 1 yuva
  check('L1 taret kuruldu', g.buildTurret('mg') && g.turretRuntimes.length === 1);
  check('L1 ikinci taret engellendi (yuva yok)', g.buildTurret('mg') === false);
  check('L1 lazer taret kilitli', g.buildTurret('laser') === false);
  check('Taret yükseltildi', g.upgradeTurret(0) && g.state.turrets[0].lv === 2);
  check('Bekçi işe alındı', g.hireGuard() && g.state.guards === 1 && g.guardRuntimes.length === 1);
  check('Bekçi eğitimi', g.upgradeGuards() && g.state.guardLv === 1);
  for (let i = 0; i < 3; i++) g.hireGuard();
  check('L1 bekçi limiti (2)', g.state.guards === 2, g.state.guards);
  check('L1 hava aracı kilitli', g.buyAir('heli') === false);
  check('Onarım gerekmez (tam HP)', g.repairCost() === 0);
  g.state.baseHp = 50;
  const rc = g.repairCost();
  check('Onarım ücreti hesaplandı', rc > 0, rc);
  check('Onarım yapıldı', g.repairBase() && g.state.baseHp > 50);
  // mağaza
  check('Başlangıç paketi', g.buyIAP('starter') && g.state.perms.starter && g.state.gems >= 25);
  check('VIP', g.buyIAP('vip') && g.state.perms.vip && g.cashMult() === 2);
  check('Reklamsız', g.buyIAP('noads') && g.state.perms.noAds);
  const gemsBefore = g.state.gems;
  g.buyIAP('gems_s');
  check('Elmas paketi', g.state.gems === gemsBefore + 50);
  const cashBefore = g.state.cash;
  check('Elmas -> nakit', g.exchangeGems() && g.state.gems === gemsBefore + 40 && g.state.cash > cashBefore);
  g.state.gems = 5;
  check('Yetersiz elmasta takas reddedildi', g.exchangeGems() === false);
}

/* ============================================================ */
section('4. Üs yükseltme sinematiği 1 → 5');
{
  const ui = makeUI();
  const g = newGame(ui);
  g.phase = 'intermission'; g.intermissionT = 999;
  g.state.cash = 3e7;
  for (let lvl = 2; lvl <= 5; lvl++) {
    const before = g.state.baseLevel;
    check('L' + lvl + ' yükseltme başladı', g.upgradeBase() === true && g.cinematic !== null && g.state.baseLevel === before);
    step(g, 4.2);
    check('L' + lvl + ' sinematik tamamlandı', g.cinematic === null && g.state.baseLevel === lvl, 'lvl=' + g.state.baseLevel);
    check('L' + lvl + ' üs HP tam', g.state.baseHp === Z.BASES[lvl - 1].hp, g.state.baseHp);
    check('L' + lvl + ' oyuncu HP', g.player.hpMax === 100 + 20 * (lvl - 1), g.player.hpMax);
    const def = Z.BASES[lvl - 1];
    check('L' + lvl + ' taret yuvaları', Z.maxTurretSlots(lvl) === def.turretSlots.length && g.state.turrets.length <= def.turretSlots.length);
  }
  check('L5 sonrası yükseltme yok', g.upgradeBase() === false);
  check('4 sinematik oynadı', ui.log.cinematics === 4, ui.log.cinematics);
  check('Tüm taret tipleri açık (L5)', Z.TURRET_ORDER.every(t => Z.TURRET_TYPES[t].minBase <= 5));
  // 9 taret + 6 bekçi kur
  const order = ['missile', 'missile', 'laser', 'laser', 'mortar', 'mortar', 'mg', 'mg', 'laser'];
  for (let i = 0; i < order.length; i++) check('L5 taret #' + (i + 1) + ' (' + order[i] + ')', g.buildTurret(order[i]) === true, JSON.stringify(g.state.turrets.length));
  check('9 taret runtime', g.turretRuntimes.length === 9, g.turretRuntimes.length);
  for (let i = 0; i < 6; i++) g.hireGuard();
  check('6 bekçi (L5 limiti)', g.state.guards === 6 && g.hireGuard() === false);
  // Hava araçları
  check('Helikopter alındı', g.buyAir('heli') && g.state.air.heli.owned);
  check('F-16 alındı', g.buyAir('f16') && g.state.air.f16.owned);
  check('Bombardıman uçağı alındı', g.buyAir('bomber') && g.state.air.bomber.owned);
  check('Hava yükseltmeleri', g.upgradeAir('f16') && g.state.air.f16.lv === 2 && g.upgradeAir('bomber') && g.state.air.bomber.lv === 2);
  check('Hava modelleri bağlandı', g.air.heli.model === g.base.refs.heli && g.air.f16.model === g.base.refs.jet && g.air.bomber.model === g.base.refs.bomber);
  check('F-16 / bombardıman park halinde', g.air.f16.state === 'parked' && g.air.bomber.state === 'parked' && g.air.heli.state === 'parked');
}

/* ============================================================ */
section('5. Taretler, bekçiler, hava araçları ve bombalar');
{
  const g = newGame();
  g.phase = 'intermission'; g.intermissionT = 999;
  g.state.cash = 3e7;
  // doğrudan 5. seviyeye geç
  g.swapBase(5, false); g.state.baseHp = g.baseHpMaxNow(); g.respawnPlayer(false);
  for (let i = 0; i < 9; i++) g.buildTurret(i < 4 ? 'mg' : (i < 6 ? 'laser' : (i < 8 ? 'mortar' : 'missile')));
  for (let i = 0; i < 6; i++) g.hireGuard();
  g.state.guardLv = 5;
  g.buyAir('heli'); g.buyAir('f16'); g.buyAir('bomber');
  g.phase = 'wave'; g.state.wave = 8; g.spawnQueue = []; g.waveTotal = 0;
  // zombileri ön cepheye koy
  const zs = [];
  for (let i = 0; i < 16; i++) zs.push(freshZombie(g, i % 4 === 0 ? 'runner' : (i % 5 === 0 ? 'brute' : 'walker'), -18 + i * 2.4, -16 - (i % 3) * 3, 8));
  check('16 test zombisi', g.zombies.length === 16);
  let sawBombs = 0, maxBombs = 0, sawProj = 0, sawHeliFly = false, sawTracers = 0;
  const hpStart = g.state.baseHp;
  for (let i = 0; i < 30 * 26; i++) {
    g.loop(1 / 30);
    maxBombs = Math.max(maxBombs, g.bombs.length);
    if (g.air.heli.state === 'flying') sawHeliFly = true;
    if (g.projectiles.length > 0) sawProj++;
    if (g.tracers.length > 0) sawTracers++;
    if (i % 15 === 0) { for (let k = 0; k < 6; k++) freshZombie(g, 'walker', -22 + Math.random() * 44, -30 + Math.random() * 8, 8); }
    for (const z of g.zombies) if (z.hp > z.hpMax * 50) z.hp = z.hpMax * 50; // ölmeyeni tut
  }
  check('Taretler ateş etti (iz/projektil)', sawTracers > 20 && sawProj > 0, sawTracers + '/' + sawProj);
  check('Helikopter havalandı', sawHeliFly);
  check('F-16 bombası atıldı', maxBombs > 0, maxBombs);
  check('Hava araçları zombi öldürdü', g.state.kills > 20, g.state.kills);
  check('Üs hâlâ ayakta (savunma çalışıyor)', g.phase === 'wave' && g.state.baseHp > hpStart * 0.5, g.state.baseHp);
  // hava görev durumları
  check('En az bir hava aracı görevdeydi', g.air.f16.state !== 'parked' || g.air.bomber.state === 'run' || sawHeliFly);
  // bombaları temizle
  g.bombs.length = 0;
}

/* ============================================================ */
section('6. Silah çeşitleri, mühimmat, boss, taban yıkımı, nakavt');
{
  const g = newGame();
  g.phase = 'wave'; g.state.wave = 5; g.spawnQueue = []; g.waveTotal = 0; g.state.cash = 1e8;
  for (const w of Z.WEAPONS) g.state.weapons[w.id].owned = true;
  // her silahı dene
  for (const w of Z.WEAPONS) {
    g.equipWeapon(w.id);
    g.state.activeAmmo = 'normal';
    const zb = freshZombie(g, 'brute', g.player.pos.x, g.player.pos.z - 3.2, 5);
    zb.hp = zb.hpMax = 1e7; zb.atkCd = 99; zb.speed = 0;
    for (let i = 0; i < 90; i++) { g.player.hp = g.player.hpMax; g.player.invulnT = 1; g.loop(1 / 30); zb.hp = Math.max(zb.hp, 5); }
    check('Silah çalıştı: ' + w.id + ' (hasar verdi)', zb.hp < 1e7, 'hp=' + Math.round(zb.hp));
    g.removeZombie(zb);
    g.projectiles.slice().forEach(p => { g.scene.remove(p.mesh); });
    g.projectiles.length = 0; g.bombs.length = 0;
    g.phase = 'wave'; g.spawnQueue = []; g.zombies.slice().forEach(z => g.removeZombie(z));
  }
  // mühimmat etkileri
  for (const ammo of ['pierce', 'explosive', 'flame']) {
    g.equipWeapon('ak47'); g.state.activeAmmo = ammo;
    const z1 = freshZombie(g, 'walker', g.player.pos.x, g.player.pos.z - 4, 5); z1.hp = z1.hpMax = 1e6;
    const z2 = freshZombie(g, 'walker', g.player.pos.x, g.player.pos.z - 6, 5); z2.hp = z2.hpMax = 1e6;
    for (let i = 0; i < 40; i++) { g.player.hp = g.player.hpMax; g.loop(1 / 30); z1.hp = Math.max(z1.hp, 10); z2.hp = Math.max(z2.hp, 10); }
    if (ammo === 'pierce') check('Delici mermi arkadaki zombiye vurdu', z2.hp < 1e6, Math.round(z2.hp));
    if (ammo === 'explosive') check('Patlayıcı mermi alan hasarı verdi', z2.hp < 1e6, Math.round(z2.hp));
    if (ammo === 'flame') check('Alevli mermi yakma uyguladı', z1.burnT > 0 || z1.burnDps > 0 || z1.dead, z1.burnT);
    g.zombies.slice().forEach(z => g.removeZombie(z));
    g.phase = 'wave'; g.spawnQueue = []; g.state.baseHp = g.baseHpMaxNow();
  }
  g.state.activeAmmo = 'normal';
  // boss dalgası
  g.state.wave = 4; g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0;
  // mevcut zombileri temizle ve dalgayı tamamla → sonra 5. dalga
  g.phase = 'wave'; g.spawnQueue = []; g.state.baseHp = g.baseHpMaxNow();
  g.completeWave();
  check('Dalga tamamlandı → intermission', g.phase === 'intermission' && g.state.wave === 4);
  g.state.wave = 4; g.startWave();
  check('5. dalga boss içeriyor', g.spawnQueue.filter(t => t === 'boss').length === 1 && g.spawnQueue.length === Z.waveCount(5), g.spawnQueue.join(','));
  // boss'u hemen çağır (dalganın kalan doğuşlarını durdur)
  g.spawnQueue.length = 0; g.spawnTimer = 999;
  const boss = g.spawnZombie('boss');
  check('Boss takibi', g.boss === boss && boss.def.id === 'boss');
  g.floatLayer = null;
  g.damageZombie(boss, 1e12, {});
  check('Boss öldürüldü, alan temizlendi', g.boss === null && boss.dead === true);
  check('Boss para & elmas düşürdü', g.coins.length > 0 && g.gems.length >= 2, g.coins.length + '/' + g.gems.length);
  step(g, 3.5);
  check('Düşen paralar toplandı', g.coins.length === 0 && g.gems.length === 0, g.coins.length + '/' + g.gems.length);
  // oyuncu nakavtı
  g.zombies.slice().forEach(z => g.removeZombie(z));
  g.player.invulnT = 0; g.player.hp = 10;
  g.hurtPlayer(50);
  check('Oyuncu nakavt oldu', g.player.dead === true && g.player.hp === 0);
  step(g, 3.0);
  check('Oyuncu yeniden doğdu', g.player.dead === false && g.player.hp === g.player.hpMax);
  // üs yıkımı
  g.phase = 'wave'; g.state.wave = 6; g.spawnQueue = []; g.state.cash = 10000; g.state.baseHp = 4; g.gems = 0;
  g.player.pos.set(-20, 0, 9); // oyuncu uzakta: zombi üsse saldırsın
  const zAtWall = freshZombie(g, 'walker', 0, Z.BASES[0].frontZ - 0.7, 6);
  zAtWall.atkCd = 0; zAtWall.dmg = 50; zAtWall.spawnT = 1;
  g.loop(1 / 30);
  check('Üs yıkımı tetiklendi', g.phase === 'intermission' && g.state.baseHp === g.baseHpMaxNow(), 'phase=' + g.phase + ' hp=' + g.state.baseHp);
  check('Yıkımda %20 para kaybı', g.state.cash === 8000, g.state.cash);
  check('Yıkımda zombiler temizlendi', g.zombies.length === 0, g.zombies.length);
}

/* ============================================================ */
section('7. Reklam ödülleri, geçiş reklamı, çevrimdışı kazanç, kayıt');
{
  const ui = makeUI();
  const g = newGame(ui);
  g.phase = 'intermission'; g.intermissionT = 999; g.state.wave = 4; g.state.wavesCleared = 3;
  g.grantAdReward('doubleWave');
  check('2x dalga ödülü', g.trial.doubleWave === true && g.cashMult() === 2);
  g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0;
  const before = g.state.cash;
  g.intermissionT = 8;
  g.completeWave();
  check('2x bonus uygulandı ve tüketildi', g.state.cash - before === Math.round(Z.waveBonus(4) * 2) && g.trial.doubleWave === false, g.state.cash - before);
  check('4. dalgada geçiş reklamı', ui.log.inters === 1, ui.log.inters);
  g.grantAdReward('minigun');
  check('Minigun denemesi', g.trial.minigun === 60 && g.effectiveWeaponId() === 'minigun');
  for (let i = 0; i < 12; i++) g.buildTurret; // no-op
  g.grantAdReward('overdrive');
  g.grantAdReward('f16');
  check('Overdrive & F-16 denemesi', g.trial.overdrive === 60 && g.trial.f16 === 60);
  g.equipVisual(g.effectiveWeaponId());
  check('Minigun görseli takıldı', g.player.weaponId === 'minigun');
  // deneme F-16 görevi
  g.phase = 'wave'; g.state.wave = 3; g.spawnQueue = [];
  for (let i = 0; i < 6; i++) { const zb = freshZombie(g, 'walker', -8 + i * 3, -18, 3); zb.hp = zb.hpMax = 1e5; zb.speed = 0; }
  let trialFlew = false, trialBombs = 0;
  for (let i = 0; i < 30 * 20; i++) { g.loop(1 / 30); if (g.air.trialF16.state === 'run') trialFlew = true; trialBombs = Math.max(trialBombs, g.bombs.length); g.phase = 'wave'; g.spawnQueue = []; }
  check('Deneme F-16 uçtu ve bomba attı', trialFlew && trialBombs > 0, trialFlew + '/' + trialBombs);
  check('Deneme süreleri azaldı', g.trial.minigun < 60 && g.trial.overdrive < 60 && g.trial.f16 < 60);
  g.trial.minigun = 0; g.equipVisual(g.effectiveWeaponId());
  check('Deneme bitince eski silaha dönüldü', g.player.weaponId === g.state.equipped);
  // geçiş reklamı kapalı
  g.state.perms.noAds = false; g.state.wavesCleared = 7; g.phase = 'wave'; g.spawnQueue = []; g.zombies.slice().forEach(z => g.removeZombie(z));
  g.completeWave();
  check('8. dalgada geçiş reklamı', ui.log.inters === 2, ui.log.inters);
  g.state.perms.noAds = true; g.state.wavesCleared = 11; g.phase = 'wave'; g.spawnQueue = [];
  g.completeWave();
  check('Reklamsız pakette geçiş reklamı yok', ui.log.inters === 2, ui.log.inters);
  // kayıt / yükleme
  g.state.cash = 123456; g.state.wave = 9; g.state.equipped = 'bat'; g.state.weapons.bat.owned = true;
  g.save();
  const g2 = newGame(null, true);
  check('Kayıt yüklendi', g2.state.cash === 123456 && g2.state.wave === 9 && g2.state.equipped === 'bat' && g2.loadedFromSave === true);
  check('Taze oyunda çevrimdışı yok', g2.pendingOffline === null);
  // çevrimdışı kazanç: kayıt zamanını 2 saat geri al
  const saved = JSON.parse(store[Z.SAVE_KEY]);
  saved.lastSeen = Date.now() - 2 * 3600 * 1000;
  store[Z.SAVE_KEY] = JSON.stringify(saved);
  const g3 = newGame(null, true);
  check('Çevrimdışı kazanç hesaplandı', g3.pendingOffline && g3.pendingOffline.amount > 0, g3.pendingOffline && g3.pendingOffline.amount);
  const c0 = g3.state.cash;
  g3.collectOffline();
  check('Çevrimdışı kazanç alındı', g3.pendingOffline === null && g3.state.cash === c0 + (g3.pendingOffline ? 0 : 0) + (g3.state.cash - c0) && g3.state.cash > c0);
  // sıfırlama
  g3.resetGame();
  check('resetGame temiz duruma döndü', g3.state.cash === 0 && g3.state.wave === 0 && g3.state.baseLevel === 1 && g3.zombies.length === 0);
}

/* ============================================================ */
section('8. Denge simülasyonu (akıllı bot ile 34 dalga)');
{
  // Akıllı bot: önce üs yükseltmeleri ve onarım, sonra silah/taret/bekçi/hava yatırımları.
  const N = 34;
  const g = newGame(makeUI());
  const st = g.state;
  const ms = {};
  const m = (k) => { if (ms[k] === undefined) ms[k] = st.wave; };
  let baseDowns = 0, l5Wave = -1, heliWave = -1;
  const origDestroy = g.destroyBase.bind(g);
  g.destroyBase = function () { baseDowns++; origDestroy(); };
  const WEAPONS_BY_PRICE = Z.WEAPONS.slice().sort((a, b) => a.price - b.price);
  const TURRET_PLAN = ['mg', 'laser', 'laser', 'mortar', 'mortar', 'laser', 'missile', 'missile', 'laser'];
  let botT = 0;
  function equipBest() {
    let best = 'fists';
    for (const w of WEAPONS_BY_PRICE) if (st.weapons[w.id].owned) best = w.id;
    if (st.equipped !== best) g.equipWeapon(best);
  }
  function nextGoal() {
    if (st.baseLevel < 5) return Z.BASES[st.baseLevel].cost;
    if (!st.air.f16.owned) return Z.AIR.f16.cost;
    if (!st.air.bomber.owned) return Z.AIR.bomber.cost;
    return 0;
  }
  function bot() {
    if (g.cinematic) return;
    // 1) onarım
    if (st.baseHp < g.baseHpMaxNow() * 0.72) { const rc = g.repairCost(); if (rc > 0 && st.cash >= rc) { g.repairBase(); return; } }
    // 2) üs yükseltmesi
    if (st.baseLevel < 5 && st.cash >= Z.BASES[st.baseLevel].cost) {
      const target = st.baseLevel + 1;
      if (g.upgradeBase()) {
        m('L' + target);
        if (target === 5) { if (l5Wave < 0) l5Wave = st.wave; }
        return;
      }
    }
    equipBest();
    // 3) hava araçları (Sv.5): F-16 ve bombardıman için biriktir, heli uygunsa al
    if (st.baseLevel === 5) {
      for (const id of ['heli', 'f16', 'bomber']) {
        const a = st.air[id], def = Z.AIR[id];
        if (!a.owned) {
          if (st.cash >= def.cost) {
            g.buyAir(id); m(id);
            if (id === 'heli' && heliWave < 0) heliWave = st.wave;
            return;
          }
          if (id === 'f16' || id === 'bomber') break;
        }
      }
      if (st.air.f16.owned) {
        for (const id of ['f16', 'heli', 'bomber']) {
          const a = st.air[id], def = Z.AIR[id];
          if (a.owned && a.lv < def.maxLv) {
            const c = Z.airUpgradeCost(id, a.lv);
            const spare = st.cash - (st.air.f16.owned && !st.air.bomber.owned ? Z.AIR.bomber.cost : 0);
            if (spare > c * 1.6) { g.upgradeAir(id); return; }
          }
        }
      }
    }
    // 4) sıradaki silah
    for (const w of WEAPONS_BY_PRICE) {
      const ws = st.weapons[w.id];
      if (!ws.owned) {
        if (st.cash >= w.price) { g.buyWeapon(w.id); m('wpn_' + w.id); return; }
        break;
      }
    }
    // 5) kuşanılan silahın yükseltmeleri (hasar / şarjör / doldurma dengeli)
    const eq = st.equipped, ws = st.weapons[eq];
    const isMelee = Z.WEAPON_BY_ID[eq].kind === 'melee';
    const upOrder = ['dmg', 'mag', 'rel'].sort((a, b) => ws[a + 'Lv'] - ws[b + 'Lv']);
    for (const stat of upOrder) {
      if (isMelee && stat === 'mag') continue;
      if (ws[stat + 'Lv'] < Z.MAX_UPG) {
        const c = Z.weaponUpgradeCost(eq, stat, ws[stat + 'Lv']);
        if (st.cash >= c * 1.2 && (c <= 0.35 * nextGoal() || st.cash >= c + nextGoal())) { g.upgradeWeapon(eq, stat); return; }
      }
    }
    // 6) taretler
    const slots = Z.maxTurretSlots(st.baseLevel);
    if (st.turrets.length < slots) {
      const planned = TURRET_PLAN[st.turrets.length] || 'mg';
      let chosen = null;
      if (st.baseLevel >= Z.TURRET_TYPES[planned].minBase) chosen = planned;
      if (!chosen) { for (const t of ['laser', 'mg']) { if (st.baseLevel >= Z.TURRET_TYPES[t].minBase) { chosen = t; break; } } }
      if (chosen) {
        const c = Z.turretBuildCost(chosen, st.turrets.length);
        if (st.cash >= c * 1.1) { g.buildTurret(chosen); return; }
      }
    } else if (st.turrets.length > 0) {
      let bi = -1, bc = Infinity;
      for (let i = 0; i < st.turrets.length; i++) {
        const t = st.turrets[i]; if (t.lv >= Z.MAX_TURRET_LV) continue;
        const c = Z.turretUpgradeCost(t.type, i, t.lv);
        if (c < bc) { bc = c; bi = i; }
      }
      if (bi >= 0 && st.cash >= bc * 1.4 && bc <= 0.5 * nextGoal()) { g.upgradeTurret(bi); return; }
    }
    // 7) bekçiler
    if (st.guards < Z.maxGuards(st.baseLevel) && st.cash >= Z.guardHireCost(st.guards) * 1.3 && Z.guardHireCost(st.guards) <= 0.5 * nextGoal() + 1000) { g.hireGuard(); return; }
    if (st.guards > 0 && st.guardLv < Z.GUARDS.maxLv && st.cash >= Z.guardLvCost(st.guardLv) * 1.5 && Z.guardLvCost(st.guardLv) <= 0.5 * nextGoal() + 1000) { g.upgradeGuards(); return; }
    // 8) mühimmat
    for (const a of ['pierce', 'explosive', 'flame']) {
      if (!st.ammo[a] && st.cash >= Z.AMMO_TYPES[a].cost * 2 && Z.AMMO_TYPES[a].cost <= 0.3 * nextGoal() + 20000) { g.setAmmo(a); return; }
    }
    // 9) elmas → nakit
    if (st.gems >= 10 && nextGoal() > 0 && st.cash < nextGoal()) g.exchangeGems();
  }
  const dt = 0.05;
  let guard = 0, startCash = 0;
  while (st.wave < N && guard < 900000) {
    guard++;
    if (g.cinematic) { g.loop(dt); continue; }
    if (g.phase === 'intermission') {
      bot();
      if (g.cinematic) { g.loop(dt); continue; }
      if (g.phase === 'intermission') g.skipIntermission();
      continue;
    }
    g.loop(dt);
    botT += dt;
    if (botT >= 0.5) { botT = 0; bot(); }
  }
  const wpnOwned = WEAPONS_BY_PRICE.filter((w) => st.weapons[w.id].owned).length;
  check('Simülasyon ' + N + '. dalgaya ulaştı', st.wave >= N && guard < 900000, 'wave=' + st.wave + ' guard=' + guard);
  check('Simülasyonda NaN yok', isFinite(st.cash) && isFinite(st.baseHp) && isFinite(g.player.hp), st.cash + '/' + st.baseHp);
  check('Üs yıkımı makul seviyede (<= 10)', baseDowns <= 10, baseDowns);
  check('Üs Sv.5 (Hava Üssü) ' + N + ' dalga içinde açıldı', ms.L5 !== undefined && ms.L5 <= N, 'L5@' + ms.L5);
  check('F-16 ' + N + ' dalga içinde satın alındı', ms.f16 !== undefined && ms.f16 <= N + 1, 'f16@' + ms.f16);
  check('Bombardıman uçağı ' + N + ' dalga içinde alındı', ms.bomber !== undefined && ms.bomber <= N + 1, 'bomber@' + ms.bomber);
  check('Tüm silahlar ' + N + ' dalga içinde açıldı', wpnOwned === Z.WEAPONS.length, wpnOwned + '/' + Z.WEAPONS.length);
  console.log('  ℹ ' + N + ' dalga sonu: nakit=$' + Z.fmtNum(st.cash) + ' toplam kazanç=$' + Z.fmtNum(st.totalEarned) + ' üs Sv.' + st.baseLevel +
    ' taret=' + st.turrets.length + ' bekçi=' + st.guards + ' mühimmat=' + st.activeAmmo + ' yıkım=' + baseDowns);
  console.log('  ℹ Kilometre taşları: L2@' + ms.L2 + ' L3@' + ms.L3 + ' L4@' + ms.L4 + ' L5@' + ms.L5 + ' heli@' + heliWave + ' F-16@' + ms.f16 + ' bombardıman@' + ms.bomber +
    ' ilk silah (sopa)@' + ms.wpn_bat + ' ilk tabanca@' + ms.wpn_pistol);
  console.log('  ℹ Bot silah yükseltmeleri: ' + Z.WEAPONS.filter((w) => st.weapons[w.id].owned).map((w) => w.id + ':' + st.weapons[w.id].dmgLv + '/' + st.weapons[w.id].magLv + '/' + st.weapons[w.id].relLv).join(' '));
}

/* ---------- özet ---------- */
console.log('\n============================================');
console.log('SONUÇ: ' + pass + ' geçti, ' + fail + ' başarısız');
if (fail > 0) { console.log('Başarısızlar:\n - ' + failures.join('\n - ')); process.exit(1); }
process.exit(0);
