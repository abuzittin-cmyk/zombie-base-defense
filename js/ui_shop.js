/* ============================================================
   ARAYÜZ — MAĞAZA & AYARLAR İÇERİĞİ (ui_shop.js)
   ui.js içindeki Z.UI sınıfını genişletir.
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const P = Z.UI.prototype;
  const esc = Z.UI._esc;
  const fmtMoney = Z.fmtMoney, fmtNum = Z.fmtNum, fmtMoneyShort = Z.fmtMoneyShort;

  const TABS = [
    { id: 'weapons', label: '⚔️ Silahlar' },
    { id: 'base', label: '🏰 Üs' },
    { id: 'turrets', label: '🔫 Taretler' },
    { id: 'guards', label: '🪖 Askerler' },
    { id: 'air', label: '✈️ Hava' },
    { id: 'store', label: '💎 Mağaza' },
    { id: 'ads', label: '🎁 Reklam' }
  ];
  const FOOT = {
    weapons: 'Yükseltmeler kalıcıdır: Hasar +%12, Şarjör +%14, Doldurma −%6 (kademe başına).',
    base: 'Üs yükseltmeleri kalıcıdır; yeni üs anında tam dayanıklılıkla gelir.',
    turrets: 'Taretler dalga sırasında otomatik hedef seçer. Havan ve füzeler zombi kümelerini vurur.',
    guards: 'Bekçiler üssün önündeki mevzilerde durur ve menzildeki zombilere otomatik ateş eder.',
    air: 'Hava araçları Hava Üssü (Seviye 5) ile açılır ve dalga sırasında otomatik görev yapar.',
    store: 'Bu bir demodur: gerçek ödeme alınmaz, tüm satın alımlar anında tanımlanır.',
    ads: 'Reklamlar simülasyondur (5 sn). Gerçek reklam ağı bağlı değildir.'
  };
  const BASE_IC = ['🏕️', '🧱', '🏯', '🏗️', '✈️'];

  function bar(pct, cls) {
    const v = Math.max(0, Math.min(100, pct)).toFixed(1);
    return '<div class="bar-mini ' + (cls || '') + '"><i style="width:' + v + '%"></i></div>';
  }
  function priceText(cost, cash) {
    return '<span class="price' + (cash + 0.5 < cost ? ' no' : '') + '">' + fmtMoney(cost) + '</span>';
  }
  function actionBtn(label, act, data, enabled, cls) {
    let attrs = ' data-act="' + act + '"';
    for (const k in data) attrs += ' data-' + k + '="' + esc(data[k]) + '"';
    return '<button class="btn ' + (cls || 'primary') + (enabled ? '' : ' disabled') + '"' + attrs + '>' + label + '</button>';
  }

  /* ================= MAĞAZA ÇATISI ================= */
  P.buildShop = function () { this.shopTab = 'weapons'; };

  P.shopSignature = function (g) {
    const st = g.state;
    return [
      st.cash, st.gems, st.baseLevel, Math.ceil(st.baseHp), st.equipped, st.guards, st.guardLv,
      st.turrets.map(function (t) { return t.type + t.lv; }).join(','),
      (st.ammo.pierce ? 1 : 0) + '' + (st.ammo.explosive ? 1 : 0) + (st.ammo.flame ? 1 : 0), st.activeAmmo,
      Z.WEAPONS.map(function (w) { const x = st.weapons[w.id]; return (x.owned ? 1 : 0) + (x.dmgLv || 0) + '.' + (x.magLv || 0) + '.' + (x.relLv || 0); }).join('|'),
      st.air.heli.owned ? st.air.heli.lv : 0, st.air.f16.owned ? st.air.f16.lv : 0, st.air.bomber.owned ? st.air.bomber.lv : 0,
      (st.perms.vip ? 1 : 0) + '' + (st.perms.noAds ? 1 : 0) + (st.perms.starter ? 1 : 0),
      Math.ceil(g.trial.minigun), Math.ceil(g.trial.f16), Math.ceil(g.trial.overdrive), g.trial.doubleWave ? 1 : 0, st.adsSeen || 0
    ].join('~');
  };

  P.renderShop = function (keepScroll) {
    const g = this.game, st = g.state, e = this.el;
    let th = '';
    for (let i = 0; i < TABS.length; i++) {
      const t = TABS[i];
      th += '<button class="tab' + (t.id === this.shopTab ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    }
    e.shopTabs.innerHTML = th;
    e.shopCash.textContent = fmtMoney(st.cash);
    e.shopGems.textContent = fmtNum(st.gems);
    const scroll = keepScroll ? e.shopBody.scrollTop : 0;
    const fn = this['tab_' + this.shopTab];
    e.shopBody.innerHTML = fn ? fn.call(this, g, st) : '';
    e.shopFoot.textContent = FOOT[this.shopTab] || '';
    e.shopBody.scrollTop = scroll;
    this.shopSig = this.shopSignature(g);
    this.shopDirtyT = 0;
  };

  P.updateShopLive = function (dt, game) {
    this.shopDirtyT -= dt;
    if (this.shopDirtyT > 0) return;
    this.shopDirtyT = 0.35;
    const sig = this.shopSignature(game);
    if (sig !== this.shopSig) this.renderShop(true);
  };

  P.handleShopAction = function (act, ds) {
    const g = this.game;
    let closeAfter = false;
    switch (act) {
      case 'buyWeapon': g.buyWeapon(ds.id); break;
      case 'equip': g.equipWeapon(ds.id); break;
      case 'upgWeapon': g.upgradeWeapon(ds.id, ds.stat); break;
      case 'ammo': g.setAmmo(ds.id); break;
      case 'upgradeBase': if (g.upgradeBase()) closeAfter = true; break;
      case 'repair': g.repairBase(); break;
      case 'buildTurret': g.buildTurret(ds.type); break;
      case 'upgTurret': g.upgradeTurret(parseInt(ds.idx, 10)); break;
      case 'hireGuard': g.hireGuard(); break;
      case 'upgGuards': g.upgradeGuards(); break;
      case 'buyAir': g.buyAir(ds.id); break;
      case 'upgAir': g.upgradeAir(ds.id); break;
      case 'buyIAP': g.buyIAP(ds.id); break;
      case 'exchangeGems': g.exchangeGems(); break;
      case 'watchAd': this.openRewardAd(ds.id); return;
      default: break;
    }
    if (closeAfter) { this.closeShop(); return; }
    this.renderShop(true);
  };

  P.hasAffordable = function (game) {
    const g = game, st = g.state, cash = st.cash;
    if (g.cinematic) return false;
    if (st.baseLevel < 5 && cash >= Z.BASES[st.baseLevel].cost) return true;
    if (st.baseLevel === 5) {
      for (let i = 0; i < Z.AIR_ORDER.length; i++) {
        const id = Z.AIR_ORDER[i], a = st.air[id];
        if (!a.owned && cash >= Z.AIR[id].cost) return true;
      }
    }
    let cheapest = Infinity;
    for (let i = 0; i < Z.WEAPONS.length; i++) {
      const w = Z.WEAPONS[i];
      if (!st.weapons[w.id].owned && w.price < cheapest) cheapest = w.price;
    }
    if (cash >= cheapest) return true;
    const slots = Z.maxTurretSlots(st.baseLevel);
    if (st.turrets.length < slots) {
      for (let i = 0; i < Z.TURRET_ORDER.length; i++) {
        const id = Z.TURRET_ORDER[i], d = Z.TURRET_TYPES[id];
        if (st.baseLevel >= d.minBase && cash >= Z.turretBuildCost(id, st.turrets.length)) return true;
      }
    }
    if (st.guards < Z.maxGuards(st.baseLevel) && cash >= Z.guardHireCost(st.guards)) return true;
    return false;
  };

  /* ================= SEKME: SİLAHLAR ================= */
  P.tab_weapons = function (g, st) {
    let h = '';
    const ownedCount = Z.WEAPONS.filter(function (w) { return st.weapons[w.id].owned; }).length;
    h += '<div class="note">Aktif silahını <b>Kuşan</b> ile seç; <b>hasar / şarjör / doldurma</b> yükseltmeleri kalıcıdır. Tüm silahlar sınırsız mermi kullanır, sadece şarjör doldurulur.</div>';
    h += '<div class="section-title">Silahlar · ' + ownedCount + ' / ' + Z.WEAPONS.length + ' açık</div>';
    for (let i = 0; i < Z.WEAPONS.length; i++) {
      const w = Z.WEAPONS[i], ws = st.weapons[w.id];
      const stats = Z.weaponStats(w.id, ws);
      const isMelee = w.kind === 'melee';
      const equipped = st.equipped === w.id && ws.owned;
      const dps = Math.round(stats.dmg * stats.rate * (w.pellets || 1));
      let stTxt = '<span>Hasar <b>' + (w.pellets ? fmtNum(stats.dmg) + '×' + w.pellets : fmtNum(stats.dmg)) + '</b></span><span>Hız <b>' + w.rate + '/sn</b></span><span>Menzil <b>' + w.range + ' m</b></span>';
      if (isMelee) stTxt += '<span>Yakın dövüş</span>';
      else stTxt += '<span>Şarjör <b>' + stats.mag + '</b></span><span>Doldurma <b>' + stats.reload.toFixed(1) + ' sn</b></span>';
      if (w.splash) stTxt += '<span>Alan <b>' + w.splash + ' m</b></span>';
      if (w.burn) stTxt += '<span>Yakma <b>3 sn</b></span>';
      if (w.spinup) stTxt += '<span>Isınma <b>' + w.spinup + ' sn</b></span>';
      stTxt += '<span>DPS ~ <b>' + fmtNum(dps) + '</b></span>';

      const cls = 'card' + (equipped ? ' equipped' : '') + (!ws.owned && st.cash < w.price ? ' locked' : '');
      h += '<div class="' + cls + '"><div class="card-row">';
      h += '<div class="c-ic">' + w.icon + '</div><div class="c-main"><div class="c-name">' + esc(w.name) +
        ' <span class="chip">' + esc(w.tier) + '</span>' + (equipped ? ' <span class="chip green">✓ Kuşanıldı</span>' : '') +
        '</div><div class="c-desc">' + esc(w.desc) + '</div><div class="stats">' + stTxt + '</div></div>';
      h += '<div class="c-side">';
      if (!ws.owned) {
        h += priceText(w.price, st.cash) + actionBtn('🛒 Satın Al', 'buyWeapon', { id: w.id }, st.cash >= w.price, 'primary');
      } else if (!equipped) {
        h += actionBtn('✋ Kuşan', 'equip', { id: w.id }, true, 'green');
      }
      h += '</div></div>';
      if (ws.owned) {
        const ups = [['dmg', '💥 Hasar +%12', 'dmgLv']];
        if (!isMelee) { ups.push(['mag', '📦 Şarjör +%14', 'magLv']); ups.push(['rel', '⚡ Doldurma −%6', 'relLv']); }
        h += '<div class="upg-row">';
        for (let k = 0; k < ups.length; k++) {
          const stat = ups[k][0], label = ups[k][1], key = ups[k][2];
          const lv = ws[key] || 0;
          if (lv >= Z.MAX_UPG) {
            h += '<div class="upg-btn max">' + label + '<small>Sv. ' + lv + '/10</small><b>MAKS</b></div>';
          } else {
            const c = Z.weaponUpgradeCost(w.id, stat, lv);
            h += '<button class="upg-btn' + (st.cash + 0.5 < c ? ' disabled' : '') + '" data-act="upgWeapon" data-id="' + w.id + '" data-stat="' + stat + '">' +
              label + '<small>Sv. ' + lv + '/10</small><b>' + fmtMoney(c) + '</b></button>';
          }
        }
        h += '</div>';
      }
      h += '</div>';
    }

    h += '<div class="section-title">Mühimmat · silahlar ve taretler için</div><div class="ammo-grid">';
    for (let i = 0; i < Z.AMMO_ORDER.length; i++) {
      const id = Z.AMMO_ORDER[i], a = Z.AMMO_TYPES[id];
      const have = id === 'normal' || st.ammo[id];
      const active = st.activeAmmo === id;
      let cost;
      if (id === 'normal') cost = '<span class="ammo-cost">Her zaman açık</span>';
      else if (have) cost = '<span class="ammo-cost" style="color:#8dffb0">✓ Açık — seçmek için tıkla</span>';
      else cost = '<span class="ammo-cost">' + fmtMoney(a.cost) + '</span>';
      h += '<button class="ammo-btn' + (active ? ' active' : '') + (have ? '' : ' locked') + '" data-act="ammo" data-id="' + id + '">' +
        '<span class="ammo-name">' + a.icon + ' ' + esc(a.name) + (active ? ' <span class="chip gold">AKTİF</span>' : '') + '</span>' +
        '<span class="ammo-desc">' + esc(a.desc) + '</span>' + cost + '</button>';
    }
    h += '</div>';
    return h;
  };

  /* ================= SEKME: ÜS ================= */
  P.tab_base = function (g, st) {
    let h = '';
    const lvl = st.baseLevel, def = g.getBaseDef(), maxHp = g.baseHpMaxNow();
    const hpPct = Z.clamp(st.baseHp / maxHp, 0, 1) * 100;
    h += '<div class="card hl"><div class="card-row"><div class="c-ic">' + BASE_IC[lvl - 1] + '</div><div class="c-main">' +
      '<div class="c-name">' + esc(def.name) + ' <span class="chip blue">Seviye ' + lvl + ' / 5</span> <span class="chip">' + esc(def.title) + '</span></div>' +
      '<div class="c-desc">' + esc(def.desc) + '</div>' +
      '<div class="stats"><span>Dayanıklılık <b>' + fmtNum(Math.ceil(st.baseHp)) + ' / ' + fmtNum(maxHp) + '</b></span>' +
      '<span>Taret yuvası <b>' + st.turrets.length + ' / ' + def.turretSlots.length + '</b></span>' +
      '<span>Bekçi <b>' + st.guards + ' / ' + Z.maxGuards(lvl) + '</b></span>' +
      '<span>Oyuncu canı <b>' + g.player.hpMax + '</b></span></div>' + bar(hpPct, hpPct < 35 ? 'gold' : '') + '</div></div></div>';

    const rc = g.repairCost();
    if (rc > 0) {
      const healAmt = Math.round(Math.min(maxHp - st.baseHp, maxHp * 0.5));
      h += '<div class="card"><div class="card-row"><div class="c-ic">🔧</div><div class="c-main">' +
        '<div class="c-name">Üssü Onar <span class="chip orange">+' + healAmt + ' HP</span></div>' +
        '<div class="c-desc">Üssün canının %50\'sini onarır. Eksik can: %' + Math.round((1 - st.baseHp / maxHp) * 100) + '.</div></div>' +
        '<div class="c-side">' + priceText(rc, st.cash) + actionBtn('🔧 Onar', 'repair', {}, st.cash >= rc, 'green') + '</div></div></div>';
    } else {
      h += '<div class="note">✅ Üssün tam dayanıklılıkta. Dalga sonlarında üs ayrıca <b>%20 kendini onarır</b>.</div>';
    }

    if (lvl < 5) {
      const nx = Z.BASES[lvl], cost = nx.cost, can = st.cash + 0.5 >= cost;
      h += '<div class="section-title">Sıradaki üs</div>';
      h += '<div class="card hl"><div class="card-row"><div class="c-ic">' + BASE_IC[nx.level - 1] + '</div><div class="c-main">' +
        '<div class="c-name">' + esc(nx.name) + ' <span class="chip blue">Seviye ' + nx.level + '</span></div>' +
        '<div class="c-desc">' + esc(nx.desc) + '</div>' +
        '<div class="stats"><span>Dayanıklılık <b>' + def.hp + ' → ' + nx.hp + '</b></span>' +
        '<span>Taret yuvası <b>' + def.turretSlots.length + ' → ' + nx.turretSlots.length + '</b></span>' +
        '<span>Bekçi <b>' + Z.maxGuards(lvl) + ' → ' + Z.maxGuards(nx.level) + '</b></span></div>' +
        '<div class="c-desc" style="margin-top:6px;color:#ffe3a1">🎁 ' + esc(nx.upgradeBonus) + '</div></div>' +
        '<div class="c-side">' + priceText(cost, st.cash) + actionBtn('🏗️ Yükselt', 'upgradeBase', {}, can, 'primary pulse') + '</div></div></div>';
      if (!can) {
        h += '<div class="note">💡 Hedef: <b>' + fmtMoney(cost) + '</b> — eksik <b>' + fmtMoney(cost - st.cash) + '</b>. Dalga ödülleri, 2x reklam ve çevrimdışı kazançla topla.</div>';
      } else {
        h += '<div class="note">✨ Yükseltmeye hazırsın! Yükseltince kısa bir sinematik oynar ve üs anında tam onarılır.</div>';
      }
    } else {
      h += '<div class="note warn">🏆 <b>MAKSİMUM SEVİYE!</b> Hava Üssü tam kapasite çalışıyor. ✈️ Hava sekmesinden F-16 ve bombardıman uçağını filoya katabilirsin.</div>';
    }

    h += '<div class="section-title">Üs aşamaları</div>';
    for (let i = 0; i < Z.BASES.length; i++) {
      const b = Z.BASES[i];
      const cls = b.level === lvl ? 'cur' : (b.level < lvl ? 'done' : '');
      h += '<div class="stage-item ' + cls + '"><div class="stage-num">' + (b.level < lvl ? '✓' : b.level) + '</div><div><b>' + esc(b.name) + '</b> — ' + esc(b.title) +
        (b.cost ? ' · ' + fmtMoneyShort(b.cost) : ' · Ücretsiz') + '<small>' + esc(b.upgradeBonus || b.desc) + '</small></div></div>';
    }
    return h;
  };

  /* ================= SEKME: TARETLER ================= */
  P.tab_turrets = function (g, st) {
    let h = '';
    const slots = Z.maxTurretSlots(st.baseLevel), used = st.turrets.length, slotIdx = used;
    h += '<div class="note">Taretler üssün önündeki <b>yuvalara</b> kurulur ve menzildeki zombilere otomatik ateş eder. Üs seviyesi arttıkça yuva sayısı artar. <b>Şu an: ' + used + ' / ' + slots + ' yuva dolu.</b></div>';

    if (used > 0) {
      h += '<div class="section-title">Kurulu taretler</div>';
      for (let i = 0; i < used; i++) {
        const t = st.turrets[i], d = Z.TURRET_TYPES[t.type], s = Z.turretStats(t.type, t.lv);
        const maxed = t.lv >= Z.MAX_TURRET_LV;
        const cost = maxed ? 0 : Z.turretUpgradeCost(t.type, i, t.lv);
        let stTxt = '<span>Hasar <b>' + fmtNum(s.dmg) + '</b></span><span>Hız <b>' + s.rate.toFixed(1) + '/sn</b></span><span>Menzil <b>' + s.range.toFixed(1) + ' m</b></span>';
        if (s.splash) stTxt += '<span>Alan <b>' + s.splash + ' m</b></span>';
        stTxt += '<span>DPS ~ <b>' + fmtNum(Math.round(s.dmg * s.rate)) + '</b></span>';
        h += '<div class="card"><div class="card-row"><div class="c-ic">' + d.icon + '</div><div class="c-main">' +
          '<div class="c-name">' + esc(d.name) + ' <span class="chip blue">Yuva #' + (i + 1) + '</span> <span class="chip gold">Sv. ' + t.lv + ' / 10</span></div>' +
          '<div class="stats">' + stTxt + '</div></div><div class="c-side">' +
          (maxed ? '<span class="chip green">MAKS</span>' : priceText(cost, st.cash) + actionBtn('⬆️ Yükselt', 'upgTurret', { idx: i }, st.cash + 0.5 >= cost, 'primary')) +
          '</div></div></div>';
      }
    } else {
      h += '<div class="note warn">Henüz taretin yok! Aşağıdan ilk taretini kur — zombiler üsse ulaşmadan onları vurur.</div>';
    }

    if (used < slots) {
      h += '<div class="section-title">Yeni taret kur · Yuva #' + (slotIdx + 1) + '</div>';
      for (let k = 0; k < Z.TURRET_ORDER.length; k++) {
        const typeId = Z.TURRET_ORDER[k], d = Z.TURRET_TYPES[typeId];
        const locked = st.baseLevel < d.minBase;
        const cost = Z.turretBuildCost(typeId, slotIdx);
        const s = Z.turretStats(typeId, 1);
        let stTxt = '<span>Hasar <b>' + fmtNum(s.dmg) + '</b></span><span>Hız <b>' + s.rate + '/sn</b></span><span>Menzil <b>' + s.range + ' m</b></span>';
        if (s.splash) stTxt += '<span>Alan <b>' + s.splash + ' m</b></span>';
        stTxt += '<span>DPS ~ <b>' + fmtNum(Math.round(s.dmg * s.rate)) + '</b></span>';
        h += '<div class="card' + (locked ? ' locked' : '') + '"><div class="card-row"><div class="c-ic">' + (locked ? '🔒' : d.icon) + '</div><div class="c-main">' +
          '<div class="c-name">' + esc(d.name) + (locked ? ' <span class="chip red">Üs Sv. ' + d.minBase + ' gerekli</span>' : '') + '</div>' +
          '<div class="c-desc">' + esc(d.desc) + '</div><div class="stats">' + stTxt + '</div></div><div class="c-side">' +
          (locked ? '' : priceText(cost, st.cash) + actionBtn('🔨 Kur', 'buildTurret', { type: typeId }, st.cash + 0.5 >= cost, 'primary')) +
          '</div></div></div>';
      }
    } else {
      h += '<div class="note">💡 Tüm taret yuvaların dolu (' + used + '/' + slots + '). Daha fazla taret için 🏰 Üs sekmesinden üssünü yükselt.</div>';
    }
    return h;
  };

  /* ================= SEKME: ASKERLER ================= */
  P.tab_guards = function (g, st) {
    let h = '';
    const max = Z.maxGuards(st.baseLevel), owned = st.guards, lv = st.guardLv;
    const s = Z.guardStats(lv), sN = Z.guardStats(Math.min(Z.GUARDS.maxLv, lv + 1));
    h += '<div class="card hl"><div class="card-row"><div class="c-ic">🪖</div><div class="c-main">' +
      '<div class="c-name">Bekçi Askerler <span class="chip blue">' + owned + ' / ' + max + ' asker</span> <span class="chip gold">Eğitim Sv. ' + lv + ' / ' + Z.GUARDS.maxLv + '</span></div>' +
      '<div class="c-desc">Üssün önündeki mevzilerde nöbet tutarlar; menzile giren zombilere otomatik ateş ederler. Sen başka yerdeyken bile üssü korurlar.</div>' +
      '<div class="stats"><span>Hasar <b>' + s.dmg.toFixed(1) + '</b></span><span>Atış <b>' + s.rate.toFixed(1) + '/sn</b></span><span>Menzil <b>' + s.range + ' m</b></span><span>Asker başına DPS ~ <b>' + Math.round(s.dmg * s.rate) + '</b></span></div>' +
      '</div></div></div>';

    if (owned < max) {
      const cost = Z.guardHireCost(owned), can = st.cash + 0.5 >= cost;
      h += '<div class="card"><div class="card-row"><div class="c-ic">➕</div><div class="c-main">' +
        '<div class="c-name">Yeni Bekçi İşe Al</div><div class="c-desc">Üssün mevzilerine bir bekçi daha eklenir. Her üs seviyesi 1 ekstra kadro açar (şu an en fazla ' + max + ').</div></div>' +
        '<div class="c-side">' + priceText(cost, st.cash) + actionBtn('🪖 İşe Al', 'hireGuard', {}, can, 'primary') + '</div></div></div>';
    } else {
      h += '<div class="note">💡 Kadro dolu (' + owned + '/' + max + '). Daha fazla bekçi için üssünü yükselt.</div>';
    }

    if (lv >= Z.GUARDS.maxLv) {
      h += '<div class="card"><div class="card-row"><div class="c-ic">🎖️</div><div class="c-main"><div class="c-name">Bekçi Eğitimi <span class="chip green">MAKSİMUM</span></div>' +
        '<div class="c-desc">Tüm bekçiler en yüksek eğitim seviyesinde.</div></div></div></div>';
    } else {
      const cost = Z.guardLvCost(lv), can = owned > 0 && st.cash + 0.5 >= cost;
      h += '<div class="card"><div class="card-row"><div class="c-ic">🎖️</div><div class="c-main">' +
        '<div class="c-name">Bekçi Eğitimi <span class="chip gold">Sv. ' + lv + ' → ' + (lv + 1) + '</span></div>' +
        '<div class="c-desc">' + (owned > 0
          ? 'Tüm bekçilerin hasarı <b>' + s.dmg.toFixed(1) + ' → ' + sN.dmg.toFixed(1) + '</b>, atış hızı <b>' + s.rate.toFixed(1) + ' → ' + sN.rate.toFixed(1) + '/sn</b> olur.'
          : 'Önce en az 1 bekçi işe almalısın.') + '</div></div>' +
        '<div class="c-side">' + priceText(cost, st.cash) + actionBtn('🎓 Eğit', 'upgGuards', {}, can, 'primary') + '</div></div></div>';
    }
    return h;
  };

  /* ================= SEKME: HAVA ================= */
  P.tab_air = function (g, st) {
    let h = '';
    const lockedBase = st.baseLevel < 5;
    if (lockedBase) {
      h += '<div class="note warn">🔒 <b>Hava araçları Hava Üssü (Seviye 5) ile açılır.</b> Şu an üssün Seviye ' + st.baseLevel + '. Aşağıdan filoyu inceleyebilirsin.</div>';
    } else {
      h += '<div class="note">Hava araçları dalga başlayınca otomatik göreve çıkar: 🚁 helikopter üssün üzerinde tur atar, ✈️ F-16 pistten kalkıp zombileri bombalar, 🛩️ bombardıman uçağı cepheyi halı bombardımanına tutar.</div>';
    }
    for (let i = 0; i < Z.AIR_ORDER.length; i++) {
      const id = Z.AIR_ORDER[i], d = Z.AIR[id], a = st.air[id];
      const ic = id === 'heli' ? '🚁' : (id === 'f16' ? '✈️' : '🛩️');
      const lvl = a.lv, as = Z.airStats(id, lvl), asN = Z.airStats(id, Math.min(d.maxLv, lvl + 1));
      let stTxt;
      if (id === 'heli') {
        stTxt = '<span>Mermi hasarı <b>' + fmtNum(Math.round(as.dmg)) + '</b></span><span>Atış <b>' + Z.AIR.heli.rate + '/sn</b></span><span>Roket <b>' + fmtNum(Math.round(as.rocketDmg)) + '</b> / ' + Z.AIR.heli.rocketCd + ' sn</span><span>Menzil <b>' + Z.AIR.heli.range + ' m</b></span>';
      } else {
        stTxt = '<span>Bomba hasarı <b>' + fmtNum(Math.round(as.dmg)) + '</b></span><span>Bomba <b>' + d.bombs + ' adet</b></span><span>Alan <b>' + d.splash + ' m</b></span><span>Görev bekleme <b>' + d.cooldown + ' sn</b></span>';
      }
      const cls = 'card' + (a.owned ? ' hl' : '') + ((!a.owned && (lockedBase || st.cash + 0.5 < d.cost)) ? ' locked' : '');
      h += '<div class="' + cls + '"><div class="card-row"><div class="c-ic">' + (lockedBase && !a.owned ? '🔒' : ic) + '</div><div class="c-main">' +
        '<div class="c-name">' + esc(d.name) + (a.owned ? ' <span class="chip green">✓ Filoda</span> <span class="chip gold">Sv. ' + lvl + ' / ' + d.maxLv + '</span>' : '') + '</div>' +
        '<div class="c-desc">' + esc(d.desc) + '</div><div class="stats">' + stTxt + '</div>';
      if (a.owned && lvl < d.maxLv) {
        h += '<div class="c-desc" style="margin-top:6px;color:#ffe3a1">Sv. ' + (lvl + 1) + ' önizleme: ' +
          (id === 'heli' ? 'mermi ' + fmtNum(Math.round(asN.dmg)) + ', roket ' + fmtNum(Math.round(asN.rocketDmg)) : 'bomba hasarı ' + fmtNum(Math.round(asN.dmg))) + '</div>';
      }
      h += '</div><div class="c-side">';
      if (!a.owned) {
        h += priceText(d.cost, st.cash) + actionBtn(lockedBase ? '🔒 Sv.5 gerekli' : '🛒 Satın Al', 'buyAir', { id: id }, !lockedBase && st.cash + 0.5 >= d.cost, 'primary');
      } else if (lvl >= d.maxLv) {
        h += '<span class="chip green">MAKS SEVİYE</span>';
      } else {
        const c = Z.airUpgradeCost(id, lvl);
        h += priceText(c, st.cash) + actionBtn('⬆️ Yükselt', 'upgAir', { id: id }, st.cash + 0.5 >= c, 'primary');
      }
      h += '</div></div></div>';
    }
    return h;
  };

  /* ================= SEKME: MAĞAZA (IAP) ================= */
  P.tab_store = function (g, st) {
    let h = '';
    h += '<div class="note">💎 <b>Demo mağaza:</b> Gerçek ödeme alınmaz; tüm satın alımlar anında ve ücretsiz tanımlanır (simülasyon).</div>';
    h += '<div class="section-title">Özel paketler</div><div class="grid2">';
    for (let i = 0; i < Z.SHOP_ITEMS.length; i++) {
      const it = Z.SHOP_ITEMS[i];
      if (!it.once) continue;
      const owned = !!st.perms[it.id];
      h += '<div class="card ' + (owned ? 'equipped' : 'hl') + '"><div class="card-row"><div class="c-ic">' + it.icon + '</div><div class="c-main">' +
        '<div class="c-name">' + esc(it.name) + ' <span class="chip gold">' + esc(it.price) + '</span>' + (owned ? ' <span class="chip green">✓ Alındı</span>' : '') + '</div>' +
        '<div class="c-desc">' + esc(it.desc) + '</div></div></div>' +
        '<div class="btn-row">' + actionBtn(owned ? '✓ Aktif' : '🛒 Satın Al (demo)', 'buyIAP', { id: it.id }, !owned, 'primary wide') + '</div></div>';
    }
    h += '</div>';
    h += '<div class="section-title">Elmas paketleri</div><div class="grid2">';
    for (let i = 0; i < Z.SHOP_ITEMS.length; i++) {
      const it = Z.SHOP_ITEMS[i];
      if (it.once) continue;
      h += '<div class="card"><div class="card-row"><div class="c-ic">' + it.icon + '</div><div class="c-main">' +
        '<div class="c-name">' + esc(it.name) + ' <span class="chip blue">+' + it.gems + ' 💎</span></div>' +
        '<div class="c-desc">' + esc(it.desc) + '</div></div><div class="c-side"><span class="chip gold">' + esc(it.price) + '</span></div></div>' +
        '<div class="btn-row">' + actionBtn('🛒 Satın Al (demo)', 'buyIAP', { id: it.id }, true, 'primary wide') + '</div></div>';
    }
    h += '</div>';
    const amount = Z.GEM_TO_CASH(st.wave);
    h += '<div class="section-title">Elması nakde çevir</div><div class="card hl"><div class="card-row"><div class="c-ic">💎</div><div class="c-main">' +
      '<div class="c-name">10 💎 → ' + fmtMoney(amount) + '</div>' +
      '<div class="c-desc">Takas değeri mevcut dalgana göre artar. Elinde <b>' + fmtNum(st.gems) + ' 💎</b> var (en fazla ' + Math.floor(st.gems / 10) + ' takas).</div></div>' +
      '<div class="c-side">' + actionBtn('💵 Çevir', 'exchangeGems', {}, st.gems >= 10, 'green') + '</div></div></div>';
    return h;
  };

  /* ================= SEKME: REKLAM ================= */
  P.tab_ads = function (g, st) {
    let h = '';
    h += '<div class="note">🎁 <b>Ödüllü reklamlar (simülasyon):</b> Her ödül için 5 saniyelik sahte bir reklam oynatılır. Gerçek reklam ağı yoktur. Şimdiye kadar izlenen: <b>' + (st.adsSeen || 0) + '</b></div><div class="grid2">';
    for (let i = 0; i < Z.AD_ORDER.length; i++) {
      const id = Z.AD_ORDER[i], r = Z.AD_REWARDS[id];
      let status = '';
      if (id === 'doubleWave') { if (g.trial.doubleWave) status = ' <span class="chip green">AKTİF</span>'; }
      else if (g.trial[id] > 0) status = ' <span class="chip green">Kalan: ' + Math.ceil(g.trial[id]) + ' sn</span>';
      h += '<div class="card hl"><div class="card-row"><div class="c-ic">' + r.icon + '</div><div class="c-main">' +
        '<div class="c-name">' + esc(r.title) + status + '</div><div class="c-desc">' + esc(r.desc) + '</div></div></div>' +
        '<div class="btn-row">' + actionBtn('📺 İzle · 5 sn', 'watchAd', { id: id }, true, 'ad wide') + '</div></div>';
    }
    h += '</div>';
    return h;
  };

  /* ================= AYARLAR ================= */
  P.renderSettings = function () {
    const s = this.settings, e = this.el;
    const row = function (key, icon, name, desc) {
      return '<div class="set-row"><div class="c-ic" style="width:38px;height:38px;font-size:20px;border-radius:12px">' + icon + '</div>' +
        '<div class="set-info"><div class="set-name">' + name + '</div><div class="set-desc">' + desc + '</div></div>' +
        '<button class="switch' + (s[key] ? ' on' : '') + '" data-set="' + key + '" aria-label="' + name + '"></button></div>';
    };
    let h = '';
    h += row('sound', '🔊', 'Ses Efektleri', 'Silah, patlama ve arayüz sesleri (WebAudio ile sentezlenir).');
    h += row('vibrate', '📳', 'Titreşim', 'Vurulma, patlama ve satın alımlarda telefonu titretir.');
    h += row('autoFire', '🎯', 'Otomatik Ateş', 'Açıkken menzildeki zombilere otomatik ateş eder. Kapatırsan ATEŞ butonuna basılı tut.');
    h += '<div class="section-title">Kayıt</div>';
    h += '<div class="btn-row" style="margin-bottom:8px"><button class="btn green" data-act="save">💾 Şimdi Kaydet</button>' +
      '<button class="btn ' + (this.confirmReset ? 'danger pulse' : 'danger') + '" data-act="reset">' + (this.confirmReset ? '⚠️ Emin misin? Tekrar bas' : '🔄 Oyunu Sıfırla') + '</button></div>';
    h += '<div class="note">Oyun her 6 saniyede bir ve dalga sonlarında otomatik kaydedilir. Kayıt bu cihazın tarayıcı deposunda (localStorage) tutulur.</div>';
    h += '<div class="section-title">Nasıl oynanır?</div><ul class="help-list">';
    h += '<li><b>Hareket:</b> Sol joystick (dokunmatik) veya WASD / ok tuşları.</li>';
    h += '<li><b>Ateş:</b> Otomatik nişan açık — en yakın zombiye kendiliğinden ateş eder. ATEŞ butonu / boşluk tuşu da ateşler.</li>';
    h += '<li><b>Silah değiştir:</b> 🔄 butonu, Q / E / Tab tuşları veya Mağaza → Silahlar.</li>';
    h += '<li><b>Mağaza:</b> 🛒 butonu veya B tuşu. Mağaza açıkken oyun duraklar.</li>';
    h += '<li><b>Dalga arası:</b> "Hemen Başlat" veya Enter ile sıradaki dalgayı anında başlat.</li>';
    h += '<li><b>Amaç:</b> Üssünü 5 aşamaya yükselt (Baraka → Hava Üssü), F-16 ve bombardıman uçağına ulaş, sonsuz dalgalarda hayatta kal!</li>';
    h += '</ul>';
    h += '<button class="dev-btn" data-act="devCash">+$500.000 (demo)</button>';
    h += '<div class="ver-line">Zombi Üs Savunması · v1.0 · Three.js r158 · çevrimdışı çalışır</div>';
    e.settingsBody.innerHTML = h;
  };
})(window.ZBD);
