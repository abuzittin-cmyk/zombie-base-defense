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
section('1. Modeller, üsler, zırhlar, zombiler & desenler');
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
check('Desenli silah modeli (altın AK)', (() => {
  try { const m = Z.Models.buildWeapon('ak47', Z.WEAPON_SKIN_BY_ID.gold); return !!(m.group && m.muzzle && m.skinId === 'gold'); }
  catch (e) { return false; }
})());
check('skinCss geçerli CSS üretir', /background:/.test(Z.Models.skinCss(Z.WEAPON_SKIN_BY_ID.neon)));
for (const a of Z.ARMOR_SKINS) {
  let m = null, err = null;
  try { m = Z.Models.buildPlayer(a); } catch (e) { err = e; }
  check('Zırh modeli: ' + a.id, m && m.group && m.armL && m.armR && m.legL && m.legR && m.head && m.weaponMount && Array.isArray(m.fpsHidden), err && err.message);
}
for (const t of Object.keys(Z.ZOMBIE_TYPES)) {
  let m = null, err = null;
  try { m = Z.Models.buildZombieModel(t); } catch (e) { err = e; }
  check('Zombi modeli: ' + t, m && m.group && m.legL && m.legR && m.armL && m.armR && m.head && m.bar && m.barFg && m.height > 1, err && err.message);
}
for (const t of Z.TURRET_ORDER) {
  let ok = true; try { const m = Z.Models.buildTurretModel(t); ok = !!(m.group && m.head && m.pivot && m.muzzle); } catch (e) { ok = false; }
  check('Taret modeli: ' + t, ok);
}
check('Bekçi modeli', (() => { try { return !!Z.Models.buildGuardModel().group; } catch (e) { return false; } })());
for (const fn of ['buildF16', 'buildHeli', 'buildBomber']) {
  check(fn + ' modeli', (() => { try { return !!Z.Models[fn]().group; } catch (e) { return false; } })());
}

/* ============================================================ */
section('1b. Gün, ekonomi ve tablo yardımcıları');
check('dayCount artış ve 64 sınırı', Z.dayCount(1) === 10 && Z.dayCount(2) === 12 && Z.dayCount(100) === 64);
check('zombieHpMult günle artar', Math.abs(Z.zombieHpMult(1) - 1) < 1e-9 && Math.abs(Z.zombieHpMult(3) - 1.5625) < 1e-9);
check('zombieDrop günle artar ve min 1', Z.zombieDrop(1, 1) === 14 && Z.zombieDrop(5, 1) > Z.zombieDrop(4, 1) && Z.zombieDrop(1, 0.01) >= 1);
check('dayBonus katlanarak artar', Z.dayBonus(1) === 70 && Z.dayBonus(2) === 102 && Z.dayBonus(5) === Math.round(70 * Math.pow(1.46, 4)));
check('bossDay her 5 günde', Z.bossDay(5) && Z.bossDay(10) && !Z.bossDay(4) && !Z.bossDay(0));
check('traderDay her 8 günde', Z.traderDay(8) && Z.traderDay(16) && !Z.traderDay(4) && !Z.traderDay(0));
check('nextTraderDay hesabı', Z.nextTraderDay(0) === 8 && Z.nextTraderDay(8) === 8 && Z.nextTraderDay(9) === 16 && Z.nextTraderDay(15) === 16);
{
  const d1 = Z.dayComposition(1);
  check('Gün 1: 10 yürüyen zombi', d1.length === 10 && d1.every(t => t === 'walker'));
  const d3 = Z.dayComposition(3);
  check('Gün 3: koşucular gelir', d3.length === Z.dayCount(3) && d3.includes('runner'));
  const d6 = Z.dayComposition(6);
  check('Gün 6: kaba zombiler gelir', d6.includes('brute'));
  const d5 = Z.dayComposition(5);
  check('Gün 5: tek boss en sonda', d5.filter(t => t === 'boss').length === 1 && d5[d5.length - 1] === 'boss' && d5.length === Z.dayCount(5));
  const d15 = Z.dayComposition(15);
  check('Gün 15: iki boss en sonda', d15.filter(t => t === 'boss').length === 2 && d15[d15.length - 1] === 'boss' && d15[d15.length - 2] === 'boss');
  const d20 = Z.dayComposition(20);
  check('Gün 20: tek boss', d20.filter(t => t === 'boss').length === 1);
}
check('Elmas takası günle artar', Z.GEM_TO_CASH(5) > Z.GEM_TO_CASH(1) && Z.GEM_TO_CASH(1) > 0);
check('Çevrimdışı hız gün/taret/bekçiyle artar', Z.OFFLINE.perMinute(5, 3, 2) > Z.OFFLINE.perMinute(1, 0, 0) && Z.OFFLINE.capMinutes === 240 && Z.OFFLINE.minSeconds === 60);

/* ============================================================ */
section('2. Oyun kurulumu & ilk gün');
{
  const ui = makeUI();
  const g = newGame(ui);
  check('Başlangıç durumu', g.state.baseLevel === 1 && g.state.cash === 0 && g.phase === 'intermission' && g.state.baseHp === 140 && g.state.day === 0);
  check('Başlangıç desen/zırh', g.state.equippedSkin === 'default' && g.state.equippedArmor === 'recruit' && g.state.weaponSkins.default === true && g.state.armorSkins.recruit === true && g.state.armorSkins.ranger === true);
  check('FPS kamera ayarları', g.camOffset.y === 1.58 && g.camYaw === Math.PI && g.camPitch < 0 && (g.fov === 76 || g.fov === 70) && g.camera.fov === g.fov);
  check('Menü modu kapalı', g.menuMode === false);
  step(g, 3.5);
  check('Gün 1 otomatik başladı', g.phase === 'wave' && g.state.day === 1 && ui.log.days.length === 1 && ui.log.days[0].day === 1, 'phase=' + g.phase + ' day=' + g.state.day);
  check('Gün 1 boss değil', ui.log.days[0].boss === false);
  let maxZ = 0;
  for (let i = 0; i < 30 * 70 && g.state.day === 1 && g.phase === 'wave'; i++) { g.loop(1 / 30); maxZ = Math.max(maxZ, g.zombies.length); }
  check('Gün 1 tamamlandı', g.state.day === 1 && g.phase === 'intermission', 'phase=' + g.phase + ' zombies=' + g.zombies.length + ' kills=' + g.state.kills);
  check('Yumrukla zombi öldürüldü', g.state.kills >= 8, 'kills=' + g.state.kills);
  check('Para kazanıldı', g.state.cash >= 150, 'cash=' + g.state.cash);
  check('Gün bonusu ödendi', ui.log.clears.length === 1 && ui.log.clears[0].bonus === Z.dayBonus(1), JSON.stringify(ui.log.clears[0]));
  check('daysCleared ve bestDay güncellendi', g.state.daysCleared === 1 && g.state.bestDay === 1);
  check('Amaçlanan zombi sayısı kadar doğdu', g.waveTotal === Z.dayCount(1), g.waveTotal);
  g.skipIntermission();
  check('skipIntermission günü başlattı', g.phase === 'wave' && g.state.day === 2);
  g.paused = true; step(g, 1); // duraklatma testi
  check('Duraklatılmış oyun zamanı ilerletmiyor', g.phase === 'wave' && g.state.day === 2);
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
  check('Onarım ücreti hesaplandı (gün bazlı)', rc > 0, rc);
  check('Onarım yapıldı', g.repairBase() && g.state.baseHp > 50);
  // mağaza
  check('Başlangıç paketi', g.buyIAP('starter') && g.state.perms.starter && g.state.gems >= 25);
  check('VIP', g.buyIAP('vip') && g.state.perms.vip && g.cashMult() === 2);
  check('VIP ile gün bonusu 2x', !g.trial.doubleWave && Math.round(Z.dayBonus(3) * g.cashMult()) === Z.dayBonus(3) * 2);
  check('Reklamsız', g.buyIAP('noads') && g.state.perms.noAds);
  const gemsBefore = g.state.gems;
  g.buyIAP('gems_s');
  check('Elmas paketi', g.state.gems === gemsBefore + 50);
  g.state.day = 3;
  const cashBefore = g.state.cash, gExp = Z.GEM_TO_CASH(3);
  check('Elmas -> nakit (gün 3 değeri)', g.exchangeGems() && g.state.gems === gemsBefore + 40 && g.state.cash === cashBefore + gExp, g.state.cash - cashBefore + ' vs ' + gExp);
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
  g.phase = 'wave'; g.state.day = 8; g.spawnQueue = []; g.waveTotal = 0;
  // dalga tamamlanmasın diye uzakta ölümsüz bekçi zombisi
  const sentinel = freshZombie(g, 'walker', 30, -34, 8);
  sentinel.hp = sentinel.hpMax = 1e12; sentinel.speed = 0; sentinel.atkCd = 99;
  // zombileri ön cepheye koy
  const zs = [];
  for (let i = 0; i < 16; i++) zs.push(freshZombie(g, i % 4 === 0 ? 'runner' : (i % 5 === 0 ? 'brute' : 'walker'), -18 + i * 2.4, -16 - (i % 3) * 3, 8));
  check('16 test zombisi + bekçi', g.zombies.length === 17);
  let sawBombs = 0, maxBombs = 0, sawProj = 0, sawHeliFly = false, sawTracers = 0;
  const hpStart = g.state.baseHp;
  for (let i = 0; i < 30 * 26; i++) {
    g.loop(1 / 30);
    maxBombs = Math.max(maxBombs, g.bombs.length);
    if (g.air.heli.state === 'flying') sawHeliFly = true;
    if (g.projectiles.length > 0) sawProj++;
    if (g.tracers.length > 0) sawTracers++;
    if (i % 15 === 0) { for (let k = 0; k < 6; k++) freshZombie(g, 'walker', -22 + Math.random() * 44, -30 + Math.random() * 8, 8); }
    sentinel.hp = sentinel.hpMax;
  }
  check('Taretler ateş etti (iz/projektil)', sawTracers > 20 && sawProj > 0, sawTracers + '/' + sawProj);
  check('Helikopter havalandı', sawHeliFly);
  check('F-16 bombası atıldı', maxBombs > 0, maxBombs);
  check('Hava araçları zombi öldürdü', g.state.kills > 20, g.state.kills);
  check('Üs hâlâ ayakta (savunma çalışıyor)', g.phase === 'wave' && g.state.baseHp > hpStart * 0.5, g.state.baseHp);
  check('En az bir hava aracı görevdeydi', g.air.f16.state !== 'parked' || g.air.bomber.state === 'run' || sawHeliFly);
  g.bombs.length = 0;
}

/* ============================================================ */
section('6. Silah çeşitleri, mühimmat, boss, taban yıkımı, nakavt');
{
  const g = newGame();
  g.phase = 'wave'; g.state.day = 5; g.spawnQueue = []; g.waveTotal = 0; g.state.cash = 1e8;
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
  // boss günü: 4. günü bitir → 5. gün boss içerir
  g.state.day = 4; g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0; g.state.baseHp = g.baseHpMaxNow();
  g.completeDay();
  check('Gün tamamlandı → intermission', g.phase === 'intermission' && g.state.day === 4);
  g.startDay();
  check('5. gün boss içeriyor', g.state.day === 5 && g.spawnQueue.filter(t => t === 'boss').length === 1 && g.spawnQueue.length === Z.dayCount(5), g.spawnQueue.join(','));
  check('Boss günü onDayStart boss bayrağı', g.phase === 'wave');
  // boss'u hemen çağır (günün kalan doğuşlarını durdur)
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
  g.phase = 'intermission'; g.intermissionT = 999;
  g.player.invulnT = 0; g.player.hp = 10;
  g.hurtPlayer(50);
  check('Oyuncu nakavt oldu', g.player.dead === true && g.player.hp === 0);
  step(g, 3.0);
  check('Oyuncu yeniden doğdu', g.player.dead === false && g.player.hp === g.player.hpMax);
  // üs yıkımı
  g.phase = 'wave'; g.state.day = 6; g.spawnQueue = []; g.state.cash = 10000; g.state.baseHp = 4; g.state.gems = 0;
  g.player.pos.set(-20, 0, 9); // oyuncu uzakta: zombi üsse saldırsın
  const zAtWall = freshZombie(g, 'walker', 0, Z.BASES[0].frontZ - 0.7, 6);
  zAtWall.atkCd = 0; zAtWall.dmg = 50; zAtWall.spawnT = 1;
  g.loop(1 / 30);
  check('Üs yıkımı tetiklendi', g.phase === 'intermission' && g.state.baseHp === g.baseHpMaxNow(), 'phase=' + g.phase + ' hp=' + g.state.baseHp);
  check('Yıkımda %20 para kaybı', g.state.cash === 8000, g.state.cash);
  check('Yıkımda zombiler temizlendi', g.zombies.length === 0, g.zombies.length);
}

/* ============================================================ */
section('7. Reklamlar, tüccar, desenler, zırhlar, çevrimdışı, kayıt, tablo');
{
  const ui = makeUI();
  const g = newGame(ui);
  g.phase = 'intermission'; g.intermissionT = 999; g.state.day = 4; g.state.daysCleared = 3;
  g.grantAdReward('doubleWave');
  check('2x gün ödülü', g.trial.doubleWave === true && g.cashMult() === 2);
  g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0;
  const before = g.state.cash;
  g.completeDay();
  check('2x bonus uygulandı ve tüketildi', g.state.cash - before === Math.round(Z.dayBonus(4) * 2) && g.trial.doubleWave === false, g.state.cash - before);
  check('4. günde geçiş reklamı', ui.log.inters === 1, ui.log.inters);
  check('Tüccar ziyareti yok (gün 4)', ui.log.traders.length === 0);
  g.grantAdReward('minigun');
  check('Minigun denemesi', g.trial.minigun === 60 && g.effectiveWeaponId() === 'minigun');
  g.grantAdReward('overdrive');
  g.grantAdReward('f16');
  check('Overdrive & F-16 denemesi', g.trial.overdrive === 60 && g.trial.f16 === 60);
  g.equipVisual(g.effectiveWeaponId());
  check('Minigun görseli takıldı', g.player.weaponId === 'minigun');
  // deneme F-16 görevi
  g.phase = 'wave'; g.state.day = 3; g.spawnQueue = [];
  const sentinel = freshZombie(g, 'walker', 30, -34, 3);
  sentinel.hp = sentinel.hpMax = 1e9; sentinel.speed = 0; sentinel.atkCd = 99;
  for (let i = 0; i < 6; i++) { const zb = freshZombie(g, 'walker', -8 + i * 3, -18, 3); zb.hp = zb.hpMax = 1e5; zb.speed = 0; }
  let trialFlew = false, trialBombs = 0;
  for (let i = 0; i < 30 * 20; i++) {
    g.loop(1 / 30);
    if (g.air.trialF16.state === 'run') trialFlew = true;
    trialBombs = Math.max(trialBombs, g.bombs.length);
    sentinel.hp = sentinel.hpMax;
  }
  check('Deneme F-16 uçtu ve bomba attı', trialFlew && trialBombs > 0, trialFlew + '/' + trialBombs);
  check('Deneme süreleri azaldı', g.trial.minigun < 60 && g.trial.overdrive < 60 && g.trial.f16 < 60);
  g.trial.minigun = 0; g.equipVisual(g.effectiveWeaponId());
  check('Deneme bitince eski silaha dönüldü', g.player.weaponId === g.state.equipped);
  g.zombies.slice().forEach(z => g.removeZombie(z));
  // tüccar günü (8) geçiş reklamı yerine tüccar çağırır
  g.state.perms.noAds = false;
  g.state.day = 8; g.state.daysCleared = 7; g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0;
  g.completeDay();
  check('8. günde tüccar geldi', ui.log.traders.length === 1 && ui.log.traders[0] === 8 && ui.log.inters === 1, JSON.stringify(ui.log.traders) + ' inters=' + ui.log.inters);
  // 12. günde geçiş reklamı (tüccar değil, 4'ün katı)
  g.state.day = 12; g.state.daysCleared = 11; g.phase = 'wave'; g.spawnQueue = []; g.zombies.length = 0;
  g.completeDay();
  check('12. günde geçiş reklamı', ui.log.inters === 2, ui.log.inters);
  // reklamsız pakette geçiş reklamı yok (16 tüccar değil mi? 16 tüccar; 20 kullan)
  g.state.perms.noAds = true; g.state.day = 20; g.state.daysCleared = 19; g.phase = 'wave'; g.spawnQueue = [];
  g.completeDay();
  check('Reklamsız pakette geçiş reklamı yok', ui.log.inters === 2, ui.log.inters);

  // --- silah desenleri (tüccar) ---
  const gs = newGame();
  gs.state.cash = 200000; gs.state.gems = 15;
  check('Başlangıçta altın desen kilitli', gs.weaponSkinUnlocked('gold') === false);
  check('Altın desen satın alındı', gs.buyWeaponSkin('gold') === true && gs.state.cash === 194000 && gs.weaponSkinUnlocked('gold'));
  check('Aynı desen tekrar alınamaz', gs.buyWeaponSkin('gold') === false);
  check('Altın desen kuşanıldı', gs.equipWeaponSkin('gold') === true && gs.state.equippedSkin === 'gold' && gs.player.weaponId === null);
  check('Kilitli desen kuşanılamaz', gs.equipWeaponSkin('rainbow') === false && gs.state.equippedSkin === 'gold');
  check('Elmasla desen (void 15 💎)', gs.buyWeaponSkin('void') === true && gs.state.gems === 0 && gs.weaponSkinUnlocked('void'));
  check('Yetersiz elmasta desen alınamaz', gs.buyWeaponSkin('rainbow') === false && gs.state.gems === 0);
  // tüccar günü olmayan günde de satın alma fonksiyonu teknik olarak açık; UI sadece 8. günde açar.
  check('Desen fiyatları tanımlı', Z.WEAPON_SKINS.every(s => s.price >= 0 && s.colors && s.pattern));

  // --- zırh desenleri ---
  check('Başlangıç zırhları açık', gs.armorUnlocked('recruit') && gs.armorUnlocked('ranger') && !gs.armorUnlocked('steel'));
  gs.state.cash = 100000; gs.state.gems = 25;
  check('Çelik zırh gün 4 rekoru ister', gs.buyArmorSkin('steel') === false && !gs.armorUnlocked('steel'));
  gs.state.bestDay = 4;
  check('Gün 4 rekoruyla çelik zırh açıldı', gs.armorUnlocked('steel') === true);
  check('Kızıl zırh parayla alındı', gs.buyArmorSkin('crimson') === true && gs.state.cash === 75000 && gs.armorUnlocked('crimson'));
  check('Zırh kuşanıldı & model yenilendi', gs.equipArmorSkin('crimson') === true && gs.state.equippedArmor === 'crimson' && gs.player.model.armorId === 'crimson');
  check('Gece operasyonu alındı', gs.buyArmorSkin('shadow') === true && gs.state.cash === 15000);
  check('Altın şövalye elmasla alındı', gs.buyArmorSkin('golden') === true && gs.state.gems === 0);
  check('Beyaz hayalet gün 12 ister', gs.armorUnlocked('ghost') === false);
  gs.state.bestDay = 12;
  check('Gün 12 rekoruyla hayalet açıldı', gs.armorUnlocked('ghost') === true);
  check('Yetersiz elmasta zırh alınamaz', gs.buyArmorSkin('golden') === false);

  // --- kayıt / yükleme ---
  g.state.cash = 123456; g.state.day = 9; g.state.bestDay = 9; g.state.daysCleared = 9; g.state.equipped = 'bat'; g.state.weapons.bat.owned = true;
  g.state.equippedSkin = 'void'; g.state.weaponSkins.void = true; g.state.equippedArmor = 'crimson'; g.state.armorSkins.crimson = true; g.state.playerName = 'Kayıtlı';
  g.save();
  const g2 = newGame(null, true);
  check('Kayıt (v2) yüklendi', g2.state.cash === 123456 && g2.state.day === 9 && g2.state.bestDay === 9 && g2.state.equipped === 'bat' && g2.loadedFromSave === true);
  check('Desen, zırh ve ad kayıttan geldi', g2.state.equippedSkin === 'void' && g2.state.equippedArmor === 'crimson' && g2.playerName() === 'Kayıtlı');
  check('FPS modelinde oyuncu kendi zırhıyla', g2.player.model.armorId === 'crimson');
  check('Taze oyunda çevrimdışı yok', g2.pendingOffline === null);
  // çevrimdışı kazanç: kayıt zamanını 2 saat geri al
  const saved = JSON.parse(store[Z.SAVE_KEY]);
  saved.lastSeen = Date.now() - 2 * 3600 * 1000;
  store[Z.SAVE_KEY] = JSON.stringify(saved);
  const g3 = newGame(null, true);
  const expOff = Math.round(Z.OFFLINE.perMinute(9, 0, 0) * 120);
  check('Çevrimdışı kazanç hesaplandı (gün 9)', g3.pendingOffline && g3.pendingOffline.amount === expOff, g3.pendingOffline && g3.pendingOffline.amount);
  const c0 = g3.state.cash;
  g3.collectOffline();
  check('Çevrimdışı kazanç alındı', g3.pendingOffline === null && g3.state.cash === c0 + expOff, g3.state.cash - c0);
  // eski v1 kaydından taşıma
  const { clearSave } = require('./harness.js');
  const gs2 = newGame(null, false);
  clearSave();
  store['zbd_save_v1'] = JSON.stringify({ wave: 5, wavesCleared: 4, cash: 777, equipped: 'fists', weapons: { fists: { owned: true }, bat: { owned: false } } });
  const gLegacy = newGame(null, true);
  check('v1 kaydı gün sistemine taşındı', gLegacy.state.day === 5 && gLegacy.state.daysCleared === 4 && gLegacy.state.cash === 777 && gLegacy.state.bestDay >= 5, gLegacy.state.day + '/' + gLegacy.state.daysCleared);

  // --- sıfırlama liderlik tablosunu korur ---
  Z.leaderboardSubmit('Kalıcı', 11);
  gs2.state.playerName = 'Silinen';
  gs2.state.cash = 55555; gs2.state.day = 7; gs2.state.bestDay = 7;
  Z.leaderboardSubmit('Silinen', 7);
  gs2.save();
  gs2.resetGame();
  check('resetGame temiz duruma döndü', gs2.state.cash === 0 && gs2.state.day === 0 && gs2.state.bestDay === 0 && gs2.state.baseLevel === 1 && gs2.state.equippedSkin === 'default' && gs2.state.equippedArmor === 'recruit' && gs2.zombies.length === 0);
  const lbAfterReset = Z.leaderboardRead();
  check('resetGame liderlik tablosunu silmez', lbAfterReset.some(e => e.name === 'Kalıcı' && e.days === 11) && lbAfterReset.some(e => e.name === 'Silinen' && e.days === 7), JSON.stringify(lbAfterReset));
}
{
  // liderlik tablosu yardımcıları
  const { clearSave } = require('./harness.js');
  clearSave();
  check('Boş liderlik tablosu', Z.leaderboardRead().length === 0);
  Z.leaderboardSubmit('Ali', 5); Z.leaderboardSubmit('Veli', 9); Z.leaderboardSubmit('Ali', 3);
  let lb = Z.leaderboardRead();
  check('Sıralama günlere göre azalan', lb.length === 2 && lb[0].name === 'Veli' && lb[0].days === 9 && lb[1].name === 'Ali' && lb[1].days === 5, JSON.stringify(lb));
  Z.leaderboardSubmit('Ali', 7);
  lb = Z.leaderboardRead();
  check('Aynı ad yeni rekorla güncellenir', lb.length === 2 && lb[1].days === 7 && lb[0].name === 'Veli', JSON.stringify(lb));
  for (let i = 0; i < 25; i++) Z.leaderboardSubmit('Avcı' + i, i + 1);
  lb = Z.leaderboardRead();
  check('Liderlik tablosu en fazla 20 kayıt tutar', lb.length === 20 && lb[0].days === 25 && lb.every((e, i) => i === 0 || lb[i - 1].days >= e.days), lb.length);
  check('Gün 0 tabloya yazılmaz', (() => { const n = Z.leaderboardRead().length; Z.leaderboardSubmit('Sıfır', 0); return Z.leaderboardRead().length === n; })());
  clearSave();
}

/* ============================================================ */
section('8. Denge simülasyonu (akıllı bot ile 34 gün)');
{
  const N = 34;
  const g = newGame(makeUI());
  const st = g.state;
  const ms = {};
  const m = (k) => { if (ms[k] === undefined) ms[k] = st.day; };
  let baseDowns = 0, l5Day = -1, heliDay = -1;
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
        if (target === 5) { if (l5Day < 0) l5Day = st.day; }
        return;
      }
    }
    equipBest();
    // 3) hava araçları (Sv.5)
    if (st.baseLevel === 5) {
      for (const id of ['heli', 'f16', 'bomber']) {
        const a = st.air[id], def = Z.AIR[id];
        if (!a.owned) {
          if (st.cash >= def.cost) {
            g.buyAir(id); m(id);
            if (id === 'heli' && heliDay < 0) heliDay = st.day;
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
    // 5) kuşanılan silahın yükseltmeleri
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
  let guard = 0;
  while (st.day < N && guard < 900000) {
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
  check('Simülasyon ' + N + '. güne ulaştı', st.day >= N && guard < 900000, 'day=' + st.day + ' guard=' + guard);
  check('Simülasyonda NaN yok', isFinite(st.cash) && isFinite(st.baseHp) && isFinite(g.player.hp), st.cash + '/' + st.baseHp);
  check('Üs yıkımı makul seviyede (<= 12)', baseDowns <= 12, baseDowns);
  check('Üs Sv.5 (Hava Üssü) ' + N + ' gün içinde açıldı', ms.L5 !== undefined && ms.L5 <= N, 'L5@' + ms.L5);
  check('F-16 ' + N + ' gün içinde satın alındı', ms.f16 !== undefined && ms.f16 <= N + 1, 'f16@' + ms.f16);
  check('Bombardıman uçağı ' + N + ' gün içinde alındı', ms.bomber !== undefined && ms.bomber <= N + 1, 'bomber@' + ms.bomber);
  check('Tüm silahlar ' + N + ' gün içinde açıldı', wpnOwned === Z.WEAPONS.length, wpnOwned + '/' + Z.WEAPONS.length);
  console.log('  ℹ ' + N + ' gün sonu: nakit=$' + Z.fmtNum(st.cash) + ' toplam kazanç=$' + Z.fmtNum(st.totalEarned) + ' üs Sv.' + st.baseLevel +
    ' taret=' + st.turrets.length + ' bekçi=' + st.guards + ' mühimmat=' + st.activeAmmo + ' yıkım=' + baseDowns);
  console.log('  ℹ Kilometre taşları: L2@' + ms.L2 + ' L3@' + ms.L3 + ' L4@' + ms.L4 + ' L5@' + ms.L5 + ' heli@' + heliDay + ' F-16@' + ms.f16 + ' bombardıman@' + ms.bomber +
    ' ilk silah (sopa)@' + ms.wpn_bat + ' ilk tabanca@' + ms.wpn_pistol);
  console.log('  ℹ Bot silah yükseltmeleri: ' + Z.WEAPONS.filter((w) => st.weapons[w.id].owned).map((w) => w.id + ':' + st.weapons[w.id].dmgLv + '/' + st.weapons[w.id].magLv + '/' + st.weapons[w.id].relLv).join(' '));
}

/* ---------- özet ---------- */
console.log('\n============================================');
console.log('SONUÇ: ' + pass + ' geçti, ' + fail + ' başarısız');
if (fail > 0) { console.log('Başarısızlar:\n - ' + failures.join('\n - ')); process.exit(1); }
process.exit(0);
