/* ============================================================
   ARAYÜZ — MAĞAZA, AYARLAR, MENÜ, LİDERLİK, ZIRHLAR & TÜCCAR
   (ui_shop.js) ui.js içindeki Z.UI sınıfını genişletir.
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
    weapons: 'Yükseltmeler kalıcıdır: Hasar +%12, Şarjör +%14, Doldurma −%6 (kademe başına). Silah desenleri tüccardan alınır.',
    base: 'Üs yükseltmeleri kalıcıdır; yeni üs anında tam dayanıklılıkla gelir.',
    turrets: 'Taretler gün içinde otomatik hedef seçer. Havan ve füzeler zombi kümelerini vurur.',
    guards: 'Bekçiler üssün önündeki mevzilerde durur ve menzildeki zombilere otomatik ateş eder.',
    air: 'Hava araçları Hava Üssü (Seviye 5) ile açılır ve gün içinde otomatik görev yapar.',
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
  function cssHex(c) {
    return '#' + ('000000' + ((c >>> 0) & 0xffffff).toString(16)).slice(-6);
  }
  function rarityCls(r) {
    switch (r) {
      case 'Nadir': return 'blue';
      case 'Destansı': return 'violet';
      case 'Efsanevi': case 'Mitik': return 'gold';
      default: return '';
    }
  }
  function armorUnlockText(def) {
    const u = def.unlock || { type: 'free' };
    if (u.type === 'free') return 'Ücretsiz';
    if (u.type === 'days') return 'Gün ' + u.n + ' hayatta kalma ödülü';
    if (u.type === 'cash') return fmtMoney(u.n);
    if (u.type === 'gems') return u.n + ' 💎';
    return '';
  }
  function armorSwatchStyle(def) {
    const c = def.colors;
    return 'background:linear-gradient(135deg,' + cssHex(c.armor) + ' 0 32%,' + cssHex(c.shirt) + ' 32% 58%,' + cssHex(c.pants) + ' 58% 82%,' + cssHex(c.cap) + ' 82% 100%);';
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
      st.equippedSkin || 'default', Object.keys(st.weaponSkins || {}).sort().join(','),
      st.equippedArmor || 'recruit', Object.keys(st.armorSkins || {}).sort().join(','),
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
    this.updateMenuStats(true);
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
    const sk = Z.WEAPON_SKIN_BY_ID[st.equippedSkin] || Z.WEAPON_SKIN_BY_ID.default;
    const sw = Z.Models.skinCss ? Z.Models.skinCss(sk) : 'background:#333;';
    h += '<div class="note">Aktif silahını <b>Kuşan</b> ile seç; yükseltmeler kalıcıdır. ' +
      '<div class="skin-inline"><span class="skin-dot" style="' + sw + '"></span> Aktif desen: <b>' + esc(sk.name) + '</b> · 🧳 Tüccar her 8 günde bir yeni desenlerle gelir.</div></div>';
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
      h += '<div class="note">✅ Üssün tam dayanıklılıkta. Gün sonlarında üs ayrıca <b>%20 kendini onarır</b>.</div>';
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
        h += '<div class="note">💡 Hedef: <b>' + fmtMoney(cost) + '</b> — eksik <b>' + fmtMoney(cost - st.cash) + '</b>. Gün ödülleri, 2x reklam ve çevrimdışı kazançla topla.</div>';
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
      h += '<div class="note">Hava araçları gün başlayınca otomatik göreve çıkar: 🚁 helikopter üssün üzerinde tur atar, ✈️ F-16 pistten kalkıp zombileri bombalar, 🛩️ bombardıman uçağı cepheyi halı bombardımanına tutar.</div>';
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
    const amount = Z.GEM_TO_CASH(st.day);
    h += '<div class="section-title">Elması nakde çevir</div><div class="card hl"><div class="card-row"><div class="c-ic">💎</div><div class="c-main">' +
      '<div class="c-name">10 💎 → ' + fmtMoney(amount) + '</div>' +
      '<div class="c-desc">Takas değeri mevcut gününe göre artar. Elinde <b>' + fmtNum(st.gems) + ' 💎</b> var (en fazla ' + Math.floor(st.gems / 10) + ' takas).</div></div>' +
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

  /* ================= ANA MENÜ / İSTATİSTİK ================= */
  P.updateMenuStats = function (force) {
    const g = this.game, st = g && g.state;
    if (!st) return;
    const best = Math.max(st.bestDay || 0, st.daysCleared || 0, 0);
    const armorDef = Z.ARMOR_BY_ID[st.equippedArmor] || Z.ARMOR_BY_ID.recruit;
    const sig = [best, st.day || 0, st.daysCleared || 0, st.cash, g.playerName(), armorDef.id,
      Object.keys(st.weaponSkins || {}).sort().join(','), Object.keys(st.armorSkins || {}).sort().join(','),
      this.menuOpen ? 1 : 0, g.menuMode ? 1 : 0].join('|');
    if (!force && sig === this._menuSig) return;
    this._menuSig = sig;
    const e = this.el;
    if (e.menuBest) e.menuBest.textContent = 'Gün ' + fmtNum(best);
    if (e.menuArmorName) e.menuArmorName.textContent = armorDef.name;
    if (e.menuCash) e.menuCash.textContent = fmtMoney(st.cash);
    if (e.menuName && document.activeElement !== e.menuName) e.menuName.value = g.playerName();
  };

  P.bindMenu = function () {
    const e = this.el, g = this.game;
    const on = function (el, ev, fn) { if (el && el.addEventListener) el.addEventListener(ev, fn); };
    on(e.btnMenuPlay, 'click', () => { this.click(); this.startGame(); });
    on(e.btnMenuLeaderboard, 'click', () => { this.click(); this.openLeaderboard(); });
    on(e.btnMenuSkins, 'click', () => { this.click(); this.openArmor(); });

    on(e.leaderboardClose, 'click', () => this.closeLeaderboard());
    on(e.leaderboardModal, 'pointerdown', (ev) => { if (ev.target === e.leaderboardModal) this.closeLeaderboard(); });

    on(e.armorClose, 'click', () => this.closeArmor());
    on(e.armorModal, 'pointerdown', (ev) => { if (ev.target === e.armorModal) this.closeArmor(); });
    on(e.armorBody, 'click', (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-armor-act]') : null;
      if (!b) return;
      if (ev.preventDefault) ev.preventDefault();
      this.handleArmorAction(b.getAttribute('data-armor-act'), b.dataset || {});
    });

    on(e.traderClose, 'click', () => this.closeTrader());
    on(e.traderModal, 'pointerdown', (ev) => { if (ev.target === e.traderModal) this.closeTrader(); });
    on(e.traderBody, 'click', (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-trader-act]') : null;
      if (!b) return;
      if (ev.preventDefault) ev.preventDefault();
      this.handleTraderAction(b.getAttribute('data-trader-act'), b.dataset || {});
    });

    if (e.menuName) {
      const commit = () => {
        const raw = String(e.menuName.value || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18) || 'Avcı';
        if (raw !== g.playerName()) {
          g.state.playerName = raw;
          if ((g.state.bestDay || 0) > 0) Z.leaderboardSubmit(raw, g.state.bestDay);
          g.save();
        }
        e.menuName.value = g.playerName();
        this._menuSig = '';
        this.updateMenuStats(true);
      };
      on(e.menuName, 'change', commit);
      on(e.menuName, 'blur', commit);
      on(e.menuName, 'keydown', (ev) => {
        const c = ev.code || ev.key;
        if (c === 'Enter' || c === 'NumpadEnter') {
          if (ev.preventDefault) ev.preventDefault();
          if (ev.target && ev.target.blur) ev.target.blur();
          commit();
        } else if (c === 'Escape') {
          if (ev.target && ev.target.blur) ev.target.blur();
          e.menuName.value = g.playerName();
        }
        if (ev.stopPropagation) ev.stopPropagation();
      });
    }
  };

  /* ================= LİDERLİK TABLOSU ================= */
  P.renderLeaderboard = function () {
    const g = this.game, st = g.state;
    const me = g.playerName();
    const myBest = Math.max(st.bestDay || 0, st.daysCleared || 0, 0);
    if (myBest > 0) Z.leaderboardSubmit(me, myBest);
    const list = Z.leaderboardRead().slice(0, Z.LEADERBOARD_MAX);
    let h = '';
    if (!list.length) {
      h = '<div class="lb-empty"><div class="lb-empty-ic">🏁</div><b>Henüz rekor yok</b><span>İlk günü tamamla ve tabloya adını yazdır!</span></div>';
    } else {
      for (let i = 0; i < list.length; i++) {
        const it = list[i], rank = i + 1;
        const medal = rank === 1 ? '🥇' : (rank === 2 ? '🥈' : (rank === 3 ? '🥉' : ('#' + rank)));
        const mine = it.name === me;
        h += '<div class="lb-row lb-r' + rank + (rank <= 3 ? ' top' : '') + (mine ? ' me' : '') + '">' +
          '<div class="lb-rank">' + medal + '</div>' +
          '<div class="lb-name">' + esc(it.name) + (mine ? ' <span class="chip blue">SEN</span>' : '') + '</div>' +
          '<div class="lb-days"><b>Gün ' + fmtNum(it.days) + '</b><small>hayatta kaldı</small></div></div>';
      }
    }
    if (this.el.leaderboardList) this.el.leaderboardList.innerHTML = h;
    if (this.el.leaderboardMe) this.el.leaderboardMe.innerHTML = 'Senin rekorun: <b>' + (myBest > 0 ? 'Gün ' + fmtNum(myBest) : 'Henüz yok') + '</b> · ' + esc(me);
  };

  P.openLeaderboard = function () {
    if (this.adOpen || this.game.cinematic) return;
    this.leaderboardOpen = true;
    this.renderLeaderboard();
    if (this.el.leaderboardModal) this.el.leaderboardModal.classList.remove('hidden');
    this.click();
    this.syncPause();
  };
  P.closeLeaderboard = function () {
    if (!this.leaderboardOpen) return;
    this.leaderboardOpen = false;
    if (this.el.leaderboardModal) this.el.leaderboardModal.classList.add('hidden');
    this.click();
    this.syncPause();
  };

  /* ================= ZIRH SKİNLERİ ================= */
  P.initArmorPreview = function () {
    if (this.armorPreview) return this.armorPreview;
    if (this._armorPreviewFailed) return null;
    const canvas = this.el.armorPreview;
    if (!canvas || typeof THREE === 'undefined') { this._armorPreviewFailed = true; return null; }
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
      if (renderer.setPixelRatio) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; }
      if (renderer.setClearColor) renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 0.8, 0.1, 40);
      camera.position.set(0.15, 1.38, 4.5);
      camera.lookAt(0, 1.02, 0);
      scene.add(new THREE.HemisphereLight(0xdbeeff, 0x27303f, 1.15));
      const key = new THREE.DirectionalLight(0xfff1d0, 1.55);
      key.position.set(3.2, 5, 4.2);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x7fd0ff, 1.0);
      rim.position.set(-4, 3.2, -3.5);
      scene.add(rim);
      if (THREE.CylinderGeometry && THREE.MeshLambertMaterial) {
        const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.14, 0.14, 28), new THREE.MeshLambertMaterial({ color: 0x141d2d, emissive: 0x0a1220 }));
        platform.position.y = -0.08;
        scene.add(platform);
      }
      let ring = null;
      if (THREE.TorusGeometry) {
        ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.028, 8, 44), new THREE.MeshBasicMaterial({ color: 0x5fdcff }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.015;
        scene.add(ring);
      }
      const res = { renderer: renderer, scene: scene, camera: camera, model: null, armorId: null, ring: ring, t: 0, canvas: canvas, w: 0, h: 0 };
      this.armorPreview = res;
      return res;
    } catch (e) {
      this._armorPreviewFailed = true;
      this.armorPreview = null;
      return null;
    }
  };

  P.setArmorPreviewModel = function (id) {
    const p = this.armorPreview || this.initArmorPreview();
    if (!p) return;
    if (p.model && p.model.group && p.scene && p.scene.remove) p.scene.remove(p.model.group);
    const def = Z.ARMOR_BY_ID[id] || Z.ARMOR_BY_ID.recruit;
    let model = null;
    try { model = Z.Models.buildPlayer(def); } catch (e) { model = null; }
    if (!model) return;
    model.group.visible = true;
    if (model.fpsHidden) for (let i = 0; i < model.fpsHidden.length; i++) model.fpsHidden[i].visible = true;
    model.group.position.set(0, 0, 0);
    model.group.rotation.set(0, 0.45, 0);
    model.group.scale.setScalar(0.98);
    if (model.armR) model.armR.rotation.x = -0.82;
    if (model.armL) model.armL.rotation.x = -0.14;
    try {
      const st = this.game.state;
      const wId = Z.WEAPON_BY_ID[st.equipped] ? st.equipped : 'pistol';
      const ws = Z.WEAPON_SKIN_BY_ID[st.equippedSkin] || Z.WEAPON_SKIN_BY_ID.default;
      const wp = Z.Models.buildWeapon(wId, ws);
      wp.group.position.set(0, -0.8, 0.02);
      wp.group.rotation.x = Math.PI / 2;
      const big = wId === 'rocket' || wId === 'minigun' || wId === 'lmg';
      wp.group.scale.setScalar(big ? 0.8 : 0.86);
      if (model.armR) model.armR.add(wp.group);
    } catch (e) { /* silah görünmezse sorun değil */ }
    if (p.scene && p.scene.add) p.scene.add(model.group);
    p.model = model;
    p.armorId = def.id;
    p.t = 0;
  };

  P.updateArmorPreview = function (dt) {
    if (!this.armorOpen || !this.armorPreview) return;
    const p = this.armorPreview;
    if (!p.model) return;
    p.t += dt || 0.016;
    p.model.group.rotation.y = 0.35 + Math.sin(p.t * 0.85) * 0.52;
    p.model.group.position.y = 0.015 + Math.sin(p.t * 1.7) * 0.018;
    if (p.model.armL) p.model.armL.rotation.x = -0.14 + Math.sin(p.t * 1.4) * 0.05;
    if (p.ring) p.ring.rotation.z += (dt || 0.016) * 0.5;
    const cw = p.canvas.clientWidth || 240, ch = p.canvas.clientHeight || 320;
    if (p.w !== cw || p.h !== ch) {
      p.w = cw; p.h = ch;
      if (p.camera) { p.camera.aspect = cw / Math.max(1, ch); if (p.camera.updateProjectionMatrix) p.camera.updateProjectionMatrix(); }
      if (p.renderer && p.renderer.setSize) p.renderer.setSize(cw, ch, false);
    }
    if (p.renderer && p.renderer.render) p.renderer.render(p.scene, p.camera);
  };

  P.renderArmor = function () {
    const g = this.game, st = g.state;
    const def = Z.ARMOR_BY_ID[this.armorPreviewId] || Z.ARMOR_BY_ID.recruit;
    this.armorPreviewId = def.id;
    const e = this.el;
    if (e.armorCash) e.armorCash.textContent = fmtMoney(st.cash);
    if (e.armorGems) e.armorGems.textContent = fmtNum(st.gems);
    if (e.armorInfo) {
      const u = def.unlock || { type: 'free' };
      let statusHtml;
      if (g.armorUnlocked(def.id)) statusHtml = st.equippedArmor === def.id ? '<span class="chip green">✓ Kuşanıldı</span>' : '<span class="chip green">✓ Açık</span>';
      else statusHtml = '<span class="chip red">🔒 Kilitli</span>';
      const dots = ['shirt', 'pants', 'armor', 'trim', 'cap', 'visor'].map(function (k) {
        return '<i style="background:' + cssHex(def.colors[k]) + '"></i>';
      }).join('');
      e.armorInfo.innerHTML = '<div class="armor-info-name">' + def.icon + ' ' + esc(def.name) + '</div>' +
        '<div class="armor-info-tags"><span class="chip ' + rarityCls(def.rarity) + '">' + esc(def.rarity) + '</span>' + statusHtml + '</div>' +
        '<div class="armor-info-desc">' + esc(def.desc) + '</div>' +
        '<div class="armor-palette">' + dots + '<small>Renk paleti</small></div>' +
        '<div class="armor-info-unlock">' + (u.type === 'free' ? 'Başlangıç zırhı — ücretsiz.' : 'Açılış: <b>' + esc(armorUnlockText(def)) + '</b>') + '</div>';
    }
    const prev = this.initArmorPreview();
    if (prev) {
      if (e.armorPreview) e.armorPreview.classList.add('ready');
      if (e.armorPreviewFallback) e.armorPreviewFallback.style.display = 'none';
      if (prev.armorId !== def.id) this.setArmorPreviewModel(def.id);
    } else if (e.armorPreviewFallback) {
      e.armorPreviewFallback.style.display = 'flex';
      e.armorPreviewFallback.style.cssText = 'display:flex;' + armorSwatchStyle(def);
      e.armorPreviewFallback.textContent = def.icon + ' ' + def.name;
    }

    let h = '';
    h += '<div class="armor-tip">Bir zırha tıkla → yandaki canlı 3B önizlemede gör. Açtığın zırhları hemen kuşanabilirsin.</div>';
    for (let i = 0; i < Z.ARMOR_ORDER.length; i++) {
      const id = Z.ARMOR_ORDER[i], a = Z.ARMOR_BY_ID[id], u = a.unlock || { type: 'free' };
      const unlocked = g.armorUnlocked(id);
      const equipped = st.equippedArmor === id;
      const selected = this.armorPreviewId === id;
      const cls = 'armor-card' + (selected ? ' selected' : '') + (equipped ? ' equipped' : '') + (unlocked ? '' : ' locked');
      h += '<div class="' + cls + '" data-armor-act="preview" data-id="' + id + '">' +
        '<div class="armor-swatch" style="' + armorSwatchStyle(a) + '"><span>' + (a.helmet ? '🪖' : '🧢') + '</span></div>' +
        '<div class="armor-main"><div class="armor-name">' + a.icon + ' ' + esc(a.name) +
          ' <span class="chip ' + rarityCls(a.rarity) + '">' + esc(a.rarity) + '</span>' +
          (equipped ? ' <span class="chip green">✓ Kuşanıldı</span>' : '') +
          (unlocked ? '' : ' <span class="chip red">🔒 Kilitli</span>') + '</div>' +
        '<div class="armor-desc">' + esc(a.desc) + '</div>' +
        '<div class="armor-unlock">';
      if (unlocked) h += '<span class="armor-ok">✓ Açık</span>';
      else if (u.type === 'days') h += '<span class="armor-need">🔒 Gün ' + u.n + ' gerekli · En iyi: Gün ' + (st.bestDay || 0) + '</span>';
      else if (u.type === 'cash') h += '<span class="armor-need">Fiyat: ' + fmtMoney(u.n) + '</span>';
      else if (u.type === 'gems') h += '<span class="armor-need">Fiyat: ' + u.n + ' 💎</span>';
      h += '</div></div><div class="armor-actions">';
      if (unlocked) {
        if (!equipped) h += '<button class="btn green small" data-armor-act="equip" data-id="' + id + '">✋ Kuşan</button>';
        else h += '<span class="chip green">Aktif</span>';
      } else if (u.type === 'cash') {
        const can = st.cash + 0.5 >= u.n;
        h += '<button class="btn primary small' + (can ? '' : ' disabled') + '" data-armor-act="buy" data-id="' + id + '">🛒 ' + fmtMoney(u.n) + '</button>';
      } else if (u.type === 'gems') {
        const can = st.gems >= u.n;
        h += '<button class="btn primary small' + (can ? '' : ' disabled') + '" data-armor-act="buy" data-id="' + id + '">💎 ' + u.n + '</button>';
      } else {
        h += '<span class="chip">Gün ödülü</span>';
      }
      h += '</div></div>';
    }
    if (e.armorBody) e.armorBody.innerHTML = h;
  };

  P.openArmor = function () {
    if (this.adOpen || this.game.cinematic) return;
    this.armorOpen = true;
    this.armorPreviewId = this.game.state.equippedArmor || 'recruit';
    this.renderArmor();
    if (this.el.armorModal) this.el.armorModal.classList.remove('hidden');
    this.click();
    this.syncPause();
  };
  P.closeArmor = function () {
    if (!this.armorOpen) return;
    this.armorOpen = false;
    if (this.el.armorModal) this.el.armorModal.classList.add('hidden');
    this.click();
    this.syncPause();
  };
  P.handleArmorAction = function (act, ds) {
    const g = this.game, id = ds && ds.id, def = Z.ARMOR_BY_ID[id];
    if (!def) return;
    if (act === 'preview') {
      this.armorPreviewId = id;
      this.click();
      this.renderArmor();
    } else if (act === 'equip') {
      if (g.equipArmorSkin(id)) {
        this.armorPreviewId = id;
        this.toast('🛡️ ' + def.name + ' kuşanıldı!', 'good');
      }
      this.renderArmor();
      this.updateMenuStats(true);
    } else if (act === 'buy') {
      if (g.buyArmorSkin(id)) {
        this.armorPreviewId = id;
        g.equipArmorSkin(id);
      }
      this.renderArmor();
      this.updateMenuStats(true);
    }
  };

  /* ================= TÜCCAR (HER 8 GÜNDE BİR) ================= */
  P.renderTrader = function () {
    const g = this.game, st = g.state, e = this.el;
    if (e.traderDay) e.traderDay.textContent = String(this.traderDay || st.day || 0);
    if (e.traderCash) e.traderCash.textContent = fmtMoney(st.cash);
    if (e.traderGems) e.traderGems.textContent = fmtNum(st.gems);
    let h = '';
    h += '<div class="note trader-note">🧳 <b>Gezgin Tüccar:</b> Sadece her 8 günde bir uğrar. Desenler tüm silahlarda görünür ve satın aldığın desen kalıcıdır.</div>';
    for (let i = 0; i < Z.WEAPON_SKIN_ORDER.length; i++) {
      const sid = Z.WEAPON_SKIN_ORDER[i], s = Z.WEAPON_SKIN_BY_ID[sid];
      const unlocked = g.weaponSkinUnlocked(sid);
      const equipped = st.equippedSkin === sid;
      const canAfford = s.currency === 'gems' ? st.gems >= s.price : st.cash + 0.5 >= s.price;
      const sw = Z.Models.skinCss ? Z.Models.skinCss(s) : 'background:#333;';
      h += '<div class="skin-card' + (equipped ? ' equipped' : '') + (unlocked ? '' : ' locked') + '">' +
        '<div class="skin-swatch" style="' + sw + '"><span class="skin-swatch-ic">' + s.icon + '</span></div>' +
        '<div class="skin-main"><div class="skin-name">' + esc(s.name) +
          ' <span class="chip ' + rarityCls(s.rarity) + '">' + esc(s.rarity) + '</span>' +
          (equipped ? ' <span class="chip green">✓ Kuşanıldı</span>' : (unlocked ? ' <span class="chip gold">Açık</span>' : '')) + '</div>' +
        '<div class="skin-desc">' + esc(s.desc) + '</div></div>' +
        '<div class="skin-side">';
      if (equipped) h += '<span class="chip green">Aktif Desen</span>';
      else if (unlocked) h += '<button class="btn green small" data-trader-act="equip" data-id="' + sid + '">✋ Kuşan</button>';
      else {
        const priceTxt = s.currency === 'gems' ? (s.price + ' 💎') : fmtMoney(s.price);
        h += '<span class="price' + (canAfford ? '' : ' no') + '">' + priceTxt + '</span>' +
          '<button class="btn primary small' + (canAfford ? '' : ' disabled') + '" data-trader-act="buy" data-id="' + sid + '">🛒 Satın Al</button>';
      }
      h += '</div></div>';
    }
    if (e.traderBody) e.traderBody.innerHTML = h;
  };

  P.openTrader = function (day) {
    if (this.adOpen || this.game.cinematic) return;
    this.traderDay = day || this.traderDay || this.game.state.day || 0;
    this.traderOpen = true;
    this.renderTrader();
    if (this.el.traderModal) this.el.traderModal.classList.remove('hidden');
    this.click();
    this.syncPause();
  };
  P.closeTrader = function () {
    if (!this.traderOpen) return;
    this.traderOpen = false;
    if (this.el.traderModal) this.el.traderModal.classList.add('hidden');
    this.click();
    if (this.shopOpen) this.renderShop(true);
    this.syncPause();
  };
  P.handleTraderAction = function (act, ds) {
    const g = this.game, id = ds && ds.id, s = Z.WEAPON_SKIN_BY_ID[id];
    if (!s) return;
    if (act === 'buy') {
      if (g.buyWeaponSkin(id)) {
        g.equipWeaponSkin(id);
        this._weaponSig = '';
      }
    } else if (act === 'equip') {
      if (g.equipWeaponSkin(id)) {
        this.toast('🎨 ' + s.name + ' kuşanıldı!', 'info');
        this._weaponSig = '';
      }
    }
    this.renderTrader();
    this.updateMenuStats(true);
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
      '<button class="btn" data-act="mainMenu">🏠 Ana Menü</button></div>';
    h += '<div class="btn-row" style="margin-bottom:8px"><button class="btn ' + (this.confirmReset ? 'danger pulse' : 'danger') + '" data-act="reset">' + (this.confirmReset ? '⚠️ Emin misin? Tekrar bas' : '🔄 Oyunu Sıfırla') + '</button></div>';
    h += '<div class="note">Oyun her 6 saniyede bir ve gün sonlarında otomatik kaydedilir. Kayıt ve liderlik tablosu bu cihazın tarayıcı deposunda (localStorage) tutulur.</div>';
    h += '<div class="section-title">Nasıl oynanır?</div><ul class="help-list">';
    h += '<li><b>Hareket:</b> Sol joystick (dokunmatik) veya WASD / ok tuşları. Kamera sabit birinci şahıs görünümdedir.</li>';
    h += '<li><b>Ateş:</b> Otomatik nişan açık — en yakın zombiye kendiliğinden ateş eder. ATEŞ butonu / boşluk tuşu da ateşler.</li>';
    h += '<li><b>Silah değiştir:</b> 🔄 butonu, Q / E / Tab tuşları veya Mağaza → Silahlar.</li>';
    h += '<li><b>Mağaza:</b> 🛒 butonu veya B tuşu. Mağaza açıkken oyun duraklar.</li>';
    h += '<li><b>Günler:</b> Her günü zombileri temizleyerek bitir. Gün arasında "Günü Başlat" veya Enter ile sıradaki güne geç.</li>';
    h += '<li><b>Tüccar:</b> Her 8 günde bir gün sonunda gelir; silah desenleri satar (altın, kamuflaj, neon, buz, alev ve daha fazlası).</li>';
    h += '<li><b>Amaç:</b> Üssünü 5 aşamaya yükselt (Baraka → Hava Üssü), F-16 ve bombardıman uçağına ulaş, günlerce hayatta kal ve liderlik tablosuna adını yazdır!</li>';
    h += '</ul>';
    h += '<div class="ver-line">Zombi Üs Savunması · v2.0 · Three.js r158 · çevrimdışı çalışır</div>';
    e.settingsBody.innerHTML = h;
  };
})(window.ZBD);
