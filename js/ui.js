/* ============================================================
   ARAYÜZ (ui.js) — HUD, kontroller, reklamlar, sinematik, menü
   Mağaza, tüccar, liderlik tablosu ve zırh skinleri ui_shop.js
   içinde genişletilir.
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const $ = function (id) { return document.getElementById(id); };
  function setText(el, v) { if (el && el._t !== v) { el._t = v; el.textContent = v; } }
  function setWidth(el, pct) {
    const v = Math.round(pct * 10) / 10;
    if (el && el._w !== v) { el._w = v; el.style.width = v + '%'; }
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const TIPS = [
    'İpucu: Boş taret yuvası varsa 🛒 Mağaza → 🔫 Taretler sekmesinden taret kur.',
    'İpucu: 🪖 Bekçi askerler sen savaşırken üssün önünde otomatik ateş eder.',
    'İpucu: Mühimmatlar hem silahına hem taretlerine etki eder. Delici mermi arkadaki zombiyi de vurur.',
    'İpucu: Üs seviyesi arttıkça daha çok taret yuvası, daha çok bekçi ve daha dayanıklı duvarlar açılır.',
    'İpucu: Gün aralarında üs %20 kendini onarır. Yıkılırsa paranın %20\'sini kaybedersin!',
    'İpucu: 🎁 Reklam sekmesindeki "Günden 2x Para" ödülünü zor günlerden önce kullan.',
    'İpucu: Dev zombi (boss) her 5 günde bir gelir; onu üsse yaklaştırmadan durdur.',
    'İpucu: Her 8 günde bir gezgin tüccar gelir ve silah desenleri satar. Desenler kalıcıdır!',
    'İpucu: 🛡️ Ana menüdeki Skin bölümünden zırhını değiştirebilir, canlı önizlemesini görebilirsin.',
    'İpucu: Çevrimdışıyken de üssün para kazanır. 4 saate kadar birikir!'
  ];
  const DAY_TAUNTS = ['Zombiler geliyor!', 'Savunmaya geç!', 'Sürü kapıda!', 'Silahını hazırla!', 'Üssünü koru!', 'Ufukta toz bulutu var!'];

  class UI {
    constructor(game) {
      this.game = game;
      game.ui = this;
      this.settings = { sound: true, vibrate: true, autoFire: true };
      this.shopOpen = false; this.settingsOpen = false; this.offlineOpen = false;
      this.traderOpen = false; this.leaderboardOpen = false; this.armorOpen = false;
      this.adOpen = false; this.adOpts = null; this.adT = 0; this.adDur = 5; this.adDone = false;
      this.shopTab = 'weapons';
      this.shopSig = ''; this.shopDirtyT = 0;
      this.lastClear = null;
      this.keys = { up: false, down: false, left: false, right: false, fire: false };
      this.fireHeld = false;
      this.joy = { active: false, x: 0, y: 0 };
      this._bannerT = 0; this._hurtT = 0; this._baseHitT = 0;
      this._cineShown = false; this._interShown = false; this._prevInterT = 0; this.interMax = 8;
      this._interKey = ''; this._buffSig = ''; this._weaponSig = ''; this._badgeT = 0; this._badge = false;
      this._shopLiveT = 0;
      this._menuSig = ''; this._bestTold = 0;
      this.confirmReset = false;
      this.menuOpen = !!game.menuMode;
      this.traderDay = 0;
      this.armorPreviewId = (game.state && game.state.equippedArmor) || 'recruit';
      this.armorPreview = null;

      // --- DOM önbelleği ---
      this.el = {
        cashPill: $('cash-pill'), cashVal: $('cash-val'), gemPill: $('gem-pill'), gemVal: $('gem-val'),
        baseHp: $('base-hp'), baseFill: $('base-hp-fill'), baseText: $('base-hp-text'),
        playerHp: $('player-hp'), playerFill: $('player-hp-fill'), playerText: $('player-hp-text'),
        wavePill: $('wave-pill'), waveNum: $('wave-num'), waveSub: $('wave-sub'), buffs: $('buffs'),
        bossBar: $('boss-bar'), bossName: $('boss-name'), bossFill: $('boss-fill'), bossHpText: $('boss-hp-text'),
        inter: $('intermission'), interTitle: $('inter-title'), interSub: $('inter-sub'), interFill: $('inter-fill'),
        interHint: $('inter-hint'), interRow: document.querySelector('#intermission .inter-row'),
        btnStart: $('btn-start-wave'),
        banner: $('wave-banner'), wbMain: $('wb-main'), wbSub: $('wb-sub'),
        wIcon: $('w-icon'), wName: $('w-name'), wAmmo: $('w-ammo'), reloadBar: $('reload-bar'), reloadFill: $('reload-fill'),
        toasts: $('toasts'),
        joy: $('joystick'), joyKnob: $('joy-knob'), fire: $('btn-fire'), btnSwap: $('btn-swap'), btnAuto: $('btn-auto'),
        btnShop: $('btn-shop'), btnSettings: $('btn-settings'), shopBadge: $('shop-badge'),
        cinematic: $('cinematic'), cineTitle: $('cine-title'), cineName: $('cine-name'), cineDesc: $('cine-desc'),
        shopModal: $('modal-shop'), shopClose: $('shop-close'), shopTabs: $('shop-tabs'), shopBody: $('shop-body'),
        shopFoot: $('shop-foot'), shopCash: $('shop-cash'), shopGems: $('shop-gems'),
        settingsModal: $('modal-settings'), settingsClose: $('settings-close'), settingsBody: $('settings-body'),
        offlineModal: $('modal-offline'), offlineTime: $('offline-time'), offlineAmount: $('offline-amount'),
        offlineCollect: $('offline-collect'), offlineDouble: $('offline-double'),
        adOverlay: $('ad-overlay'), adAnim: $('ad-anim'), adTitle: $('ad-title'), adSub: $('ad-sub'),
        adFill: $('ad-progress-fill'), adClaim: $('ad-claim'),
        hurt: $('hurt-vignette'), flash: $('screen-flash'), loading: $('loading'),
        // ana menü
        menu: $('main-menu'), btnMenuPlay: $('btn-menu-play'), btnMenuLeaderboard: $('btn-menu-leaderboard'),
        btnMenuSkins: $('btn-menu-skins'), menuBest: $('menu-best'), menuName: $('menu-name'),
        menuArmorName: $('menu-armor-name'), menuCash: $('menu-cash'),
        // liderlik tablosu
        leaderboardModal: $('modal-leaderboard'), leaderboardClose: $('leaderboard-close'),
        leaderboardList: $('leaderboard-list'), leaderboardMe: $('leaderboard-me'),
        // zırh skinleri
        armorModal: $('modal-armor'), armorClose: $('armor-close'), armorBody: $('armor-body'),
        armorPreview: $('armor-preview'), armorPreviewFallback: $('armor-preview-fallback'),
        armorInfo: $('armor-info'), armorCash: $('armor-cash'), armorGems: $('armor-gems'),
        // tüccar
        traderModal: $('modal-trader'), traderClose: $('trader-close'), traderBody: $('trader-body'),
        traderDay: $('trader-day'), traderCash: $('trader-cash'), traderGems: $('trader-gems')
      };

      // dokunmatik cihaz sınıfı
      const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (touch) document.body.classList.add('touch');

      this.loadSettings();
      this.applySettings();
      this.bindStatic();
      if (this.bindMenu) this.bindMenu();
      this.bindJoystick();
      this.bindKeyboard();

      // gün arası karta reklam butonu ekle
      if (this.el.interRow) {
        const b = document.createElement('button');
        b.className = 'btn ad';
        b.id = 'btn-inter-ad';
        b.textContent = '📺 2x Para';
        this.el.interRow.appendChild(b);
        this.el.btnInterAd = b;
        b.addEventListener('click', () => { this.click(); this.openRewardAd('doubleWave'); });
      }

      this.buildShop();
      this.renderSettings();

      // ana menü görünürlüğü
      if (this.menuOpen) {
        document.body.classList.add('in-menu');
        if (this.el.menu) this.el.menu.classList.remove('hidden');
      } else {
        document.body.classList.remove('in-menu');
        if (this.el.menu) this.el.menu.classList.add('hidden');
      }
      this.updateMenuStats(true);

      this.showOfflineIfAny();
      this.syncPause();
    }

    /* ================= AYARLAR ================= */
    loadSettings() {
      try {
        const raw = window.localStorage && window.localStorage.getItem('zbd_settings_v1');
        if (raw) Object.assign(this.settings, JSON.parse(raw));
      } catch (e) { /* yok */ }
    }
    saveSettings() {
      try { if (window.localStorage) window.localStorage.setItem('zbd_settings_v1', JSON.stringify(this.settings)); } catch (e) { /* yok */ }
    }
    applySettings() {
      const g = this.game, s = this.settings;
      g.autoFire = s.autoFire !== false;
      g.settings = { vibrate: s.vibrate !== false };
      g.sfx.setEnabled(s.sound !== false);
      this.syncAuto();
    }
    click() { if (this.settings.sound !== false) this.game.sfx.click(); }

    /* ================= BAĞLAMALAR ================= */
    bindStatic() {
      const e = this.el, g = this.game;
      if (e.btnShop) e.btnShop.addEventListener('click', () => { this.click(); this.openShop(); });
      if (e.btnSettings) e.btnSettings.addEventListener('click', () => { this.click(); this.openSettings(); });
      if (e.shopClose) e.shopClose.addEventListener('click', () => this.closeShop());
      if (e.shopModal) e.shopModal.addEventListener('pointerdown', (ev) => { if (ev.target === e.shopModal) this.closeShop(); });
      if (e.settingsClose) e.settingsClose.addEventListener('click', () => this.closeSettings());
      if (e.settingsModal) e.settingsModal.addEventListener('pointerdown', (ev) => { if (ev.target === e.settingsModal) this.closeSettings(); });
      if (e.shopTabs) e.shopTabs.addEventListener('click', (ev) => {
        const t = ev.target.closest ? ev.target.closest('.tab') : null;
        if (!t) return;
        this.shopTab = t.getAttribute('data-tab');
        this.click();
        this.renderShop();
      });
      if (e.shopBody) e.shopBody.addEventListener('click', (ev) => {
        const b = ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (!b) return;
        ev.preventDefault();
        this.handleShopAction(b.getAttribute('data-act'), b.dataset || {});
      });
      if (e.settingsBody) e.settingsBody.addEventListener('click', (ev) => {
        const sw = ev.target.closest ? ev.target.closest('[data-set]') : null;
        if (sw) { this.toggleSetting(sw.getAttribute('data-set')); return; }
        const b = ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (b) this.handleSettingsAction(b.getAttribute('data-act'));
      });
      if (e.btnStart) e.btnStart.addEventListener('click', () => {
        this.click();
        g.skipIntermission();
      });
      if (e.btnSwap) e.btnSwap.addEventListener('click', () => this.cycleWeapon());
      if (e.btnAuto) e.btnAuto.addEventListener('click', () => this.toggleAuto());
      if (e.adClaim) e.adClaim.addEventListener('click', () => this.claimAd());
      if (e.offlineCollect) e.offlineCollect.addEventListener('click', () => {
        g.collectOffline();
        this.closeOffline();
      });
      if (e.offlineDouble) e.offlineDouble.addEventListener('click', () => {
        this.click();
        this.openAd({
          mode: 'offline2x', dur: 5, cb: () => {
            if (g.pendingOffline) { g.pendingOffline.amount *= 2; g.collectOffline(); }
            this.closeOffline();
          }
        });
      });

      // FIRE butonu (basılı tut)
      if (e.fire) {
        const fireDown = (ev) => {
          ev.preventDefault();
          this.fireHeld = true;
          e.fire.classList.add('down');
          try { e.fire.setPointerCapture(ev.pointerId); } catch (err) { /* yok */ }
          if (g.autoFire) this.maybeFireHint();
        };
        const fireUp = () => { this.fireHeld = false; e.fire.classList.remove('down'); };
        e.fire.addEventListener('pointerdown', fireDown);
        e.fire.addEventListener('pointerup', fireUp);
        e.fire.addEventListener('pointercancel', fireUp);
        e.fire.addEventListener('lostpointercapture', fireUp);
        e.fire.addEventListener('contextmenu', (ev) => ev.preventDefault());
      }

      document.addEventListener('contextmenu', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('#joystick, #btn-fire, #controls')) ev.preventDefault();
      });
      // tıklanan butonların odakta kalıp boşluk tuşuyla tekrar tetiklenmesini önle
      document.addEventListener('click', (ev) => {
        const b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (b && b.blur) b.blur();
      });
    }

    maybeFireHint() {
      if (this._fireHintShown) return;
      this._fireHintShown = true;
      if (this.game.autoFire) this.toast('🎯 Otomatik ateş açık — istersen kapatıp ATEŞ ile kendin bas', 'info');
    }

    bindJoystick() {
      const joy = this.el.joy, knob = this.el.joyKnob;
      if (!joy || !knob) return;
      let pid = null, cx = 0, cy = 0, R = 36;
      const setKnob = (x, y) => { knob.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; };
      const update = (ev) => {
        let dx = ev.clientX - cx, dy = ev.clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = dx / d * R; dy = dy / d * R; }
        setKnob(dx, dy);
        this.joy.x = dx / R; this.joy.y = dy / R;
      };
      joy.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        const r = joy.getBoundingClientRect();
        cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width * 0.30;
        pid = ev.pointerId;
        this.joy.active = true;
        try { joy.setPointerCapture(pid); } catch (err) { /* yok */ }
        update(ev);
      });
      joy.addEventListener('pointermove', (ev) => {
        if (!this.joy.active || ev.pointerId !== pid) return;
        ev.preventDefault();
        update(ev);
      });
      const end = (ev) => {
        if (pid === null || (ev && ev.pointerId !== undefined && ev.pointerId !== pid)) return;
        pid = null; this.joy.active = false; this.joy.x = 0; this.joy.y = 0;
        setKnob(0, 0);
      };
      joy.addEventListener('pointerup', end);
      joy.addEventListener('pointercancel', end);
      joy.addEventListener('lostpointercapture', end);
    }

    bindKeyboard() {
      window.addEventListener('keydown', (ev) => {
        const c = ev.code, k = this.keys;
        const tag = ev.target && ev.target.tagName ? String(ev.target.tagName).toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) {
          if (c === 'Escape' && ev.target.blur) ev.target.blur();
          return;
        }
        if (c === 'Space' || c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') ev.preventDefault();
        if (ev.repeat) { if (c === 'Space') this._spaceRepeat = true; return; }
        switch (c) {
          case 'KeyW': case 'ArrowUp': k.up = true; break;
          case 'KeyS': case 'ArrowDown': k.down = true; break;
          case 'KeyA': case 'ArrowLeft': k.left = true; break;
          case 'KeyD': case 'ArrowRight': k.right = true; break;
          case 'Space': if (!this.anyModalOpen() && !this.adOpen && !this.menuOpen) { k.fire = true; this._spaceRepeat = false; } break;
          case 'KeyQ': case 'KeyE': case 'Tab': if (!this.anyModalOpen() && !this.adOpen && !this.menuOpen) { ev.preventDefault(); this.cycleWeapon(); } break;
          case 'Enter':
            if (this.menuOpen && !this.anyModalOpen() && !this.adOpen) { this.click(); this.startGame(); }
            else if (this._interShown && !this.anyModalOpen() && !this.adOpen && !this.game.cinematic) { this.click(); this.game.skipIntermission(); }
            break;
          case 'KeyB': if (!this.anyModalOpen() && !this.adOpen && !this.menuOpen) this.openShop(); break;
          case 'Escape': this.closeTop(); break;
          default: break;
        }
      });
      window.addEventListener('keyup', (ev) => {
        const c = ev.code, k = this.keys;
        switch (c) {
          case 'KeyW': case 'ArrowUp': k.up = false; break;
          case 'KeyS': case 'ArrowDown': k.down = false; break;
          case 'KeyA': case 'ArrowLeft': k.left = false; break;
          case 'KeyD': case 'ArrowRight': k.right = false; break;
          case 'Space': k.fire = false; break;
          default: break;
        }
      });
      window.addEventListener('blur', () => this.clearMotion());
    }

    clearMotion() {
      const k = this.keys;
      k.up = k.down = k.left = k.right = k.fire = false;
      this.fireHeld = false;
      this.joy.active = false; this.joy.x = 0; this.joy.y = 0;
      if (this.el.joyKnob) this.el.joyKnob.style.transform = 'translate(0px,0px)';
      if (this.el.fire) this.el.fire.classList.remove('down');
      const g = this.game;
      if (g && g.input) { g.input.mx = 0; g.input.mz = 0; g.input.firing = false; }
    }

    updateInput(game) {
      const k = this.keys, j = this.joy, blocked = this.anyModalOpen() || this.adOpen || this.menuOpen || game.menuMode;
      let mx = 0, mz = 0;
      if (!blocked) {
        mx = (k.right ? 1 : 0) - (k.left ? 1 : 0) + j.x;
        mz = (k.down ? 1 : 0) - (k.up ? 1 : 0) + j.y;
        const l = Math.hypot(mx, mz);
        if (l > 1) { mx /= l; mz /= l; }
        if (l < 0.08) { mx = 0; mz = 0; }
      }
      game.input.mx = mx; game.input.mz = mz;
      game.input.firing = blocked ? false : (this.fireHeld || k.fire);
    }

    /* ================= ANA MENÜ ================= */
    startGame() {
      if (!this.menuOpen && !this.game.menuMode) return;
      this.menuOpen = false;
      this.game.menuMode = false;
      if (this.el.menu) this.el.menu.classList.add('hidden');
      if (document.body) document.body.classList.remove('in-menu');
      this.game.camYaw = Math.PI;
      this.game.camPitch = -0.03;
      try { this.game.sfx.init(); this.game.sfx.resume(); } catch (e) { /* yok */ }
      this.click();
      this._interKey = '';
      this._interShown = false;
      this.clearMotion();
      this.syncPause();
    }
    openMainMenu() {
      if (this.adOpen) return;
      if (this.shopOpen) { this.shopOpen = false; if (this.el.shopModal) this.el.shopModal.classList.add('hidden'); }
      if (this.settingsOpen) { this.settingsOpen = false; if (this.el.settingsModal) this.el.settingsModal.classList.add('hidden'); }
      if (this.traderOpen) { this.traderOpen = false; if (this.el.traderModal) this.el.traderModal.classList.add('hidden'); }
      if (this.leaderboardOpen) { this.leaderboardOpen = false; if (this.el.leaderboardModal) this.el.leaderboardModal.classList.add('hidden'); }
      if (this.armorOpen) { this.armorOpen = false; if (this.el.armorModal) this.el.armorModal.classList.add('hidden'); }
      this.menuOpen = true;
      this.game.menuMode = true;
      this.game.save();
      if (document.body) document.body.classList.add('in-menu');
      if (this.el.menu) this.el.menu.classList.remove('hidden');
      this.clearMotion();
      this.updateMenuStats(true);
      this.syncPause();
    }

    /* ================= OYUN GERİ BİLDİRİMLERİ ================= */
    toast(msg, kind) {
      const box = this.el.toasts;
      if (!box) return;
      while (box.children.length >= 3) box.removeChild(box.firstChild);
      const d = document.createElement('div');
      d.className = 'toast ' + (kind || '');
      d.textContent = msg;
      box.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
    }
    bump(el) {
      if (!el) return;
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
    onCash() {
      // art arda para toplanırken gereksiz reflow olmasın diye ~7 kez/sn sınırla
      const t = Date.now();
      if (this._cashBumpAt && t - this._cashBumpAt < 140) return;
      this._cashBumpAt = t;
      this.bump(this.el.cashPill);
    }
    onGems() { this.bump(this.el.gemPill); }
    flashScreen() {
      const f = this.el.flash;
      if (!f) return;
      f.classList.remove('flash');
      void f.offsetWidth;
      f.classList.add('flash');
    }
    hurtVignette() {
      if (!this.el.hurt) return;
      this.el.hurt.classList.add('show');
      this._hurtT = 0.09;
    }
    onBaseHit() {
      if (!this.el.baseHp) return;
      this.el.baseHp.classList.add('hit');
      this._baseHitT = 0.18;
    }
    onPlayerReload(sec) {
      this.reloadDur = Math.max(0.2, sec);
      if (this.el.reloadBar) this.el.reloadBar.classList.add('show');
    }

    onDayStart(day, isBoss) {
      const e = this.el;
      setText(e.wbMain, 'GÜN ' + day);
      const trader = !isBoss && Z.traderDay(day);
      setText(e.wbSub, isBoss ? '💀 DEV ZOMBİ GELİYOR!' : (trader ? '🛒 Gün sonunda tüccar geliyor!' : Z.pick(DAY_TAUNTS)));
      e.banner.classList.remove('hidden', 'show', 'boss');
      void e.banner.offsetWidth;
      if (isBoss) e.banner.classList.add('boss');
      e.banner.classList.add('show');
      this._bannerT = 1.95;
      this._interKey = '';
    }
    onWaveStart(day, isBoss) { this.onDayStart(day, isBoss); }

    onDayClear(day, bonus, info) {
      info = info || {};
      this.lastClear = { day: day, wave: day, bonus: bonus, info: info, t: this.game.realTime };
      this._interKey = '';
      this._menuSig = '';
      if (!info.destroyed) {
        this.toast('✅ Gün ' + day + ' tamamlandı! +' + Z.fmtMoney(bonus) + (info.doubled ? ' (2x 💵)' : '') + (info.heal ? ' · 🏰 +' + info.heal + ' HP' : ''), 'good');
      }
    }
    onWaveClear(day, bonus, info) { this.onDayClear(day, bonus, info); }

    onDayBest(day) {
      if (day > (this._bestTold || 0)) {
        if (day > 1) this.toast('🏆 Yeni rekor: Gün ' + day + '!', 'good');
        this._bestTold = day;
      }
      this._menuSig = '';
    }

    onTraderVisit(day) {
      if (this.openTrader) this.openTrader(day);
    }

    onBossSpawn() {
      this.toast('💀 DEV ZOMBİ yaklaşıyor!', 'bad');
      this._buffSig = '';
    }
    onBossDefeated() {
      this.toast('💀 DEV ZOMBİ alt edildi!', 'good');
      this._buffSig = '';
    }
    onBaseUpgraded(lvl) {
      this.toast('🏰 Üs seviye ' + lvl + ': ' + Z.BASES[lvl - 1].name, 'good');
      this._buffSig = '';
    }
    onCinematicStart() {
      const c = this.game.cinematic;
      if (!c) return;
      const def = Z.BASES[c.level - 1];
      setText(this.el.cineTitle, 'SEVİYE ' + c.level);
      setText(this.el.cineName, def.name);
      setText(this.el.cineDesc, def.desc + ' ' + def.upgradeBonus);
      this.el.cinematic.classList.remove('hidden');
      this._cineShown = true;
      // açık modalları kapat (sinematik görünsün)
      if (this.shopOpen) { this.shopOpen = false; this.el.shopModal.classList.add('hidden'); }
      if (this.settingsOpen) { this.settingsOpen = false; this.el.settingsModal.classList.add('hidden'); }
      if (this.traderOpen) { this.traderOpen = false; this.el.traderModal.classList.add('hidden'); }
      this.syncPause();
    }

    /* ================= REKLAMLAR (SİMÜLE) ================= */
    openRewardAd(rewardId) {
      if (this.adOpen) return;
      if (this.game.cinematic) return;
      const r = Z.AD_REWARDS[rewardId];
      if (!r) return;
      this.click();
      this.openAd({
        mode: 'reward', dur: 5, rewardId: rewardId,
        cb: () => {
          this.game.grantAdReward(rewardId);
          this._buffSig = '';
          if (this.shopOpen) this.renderShop(true);
        }
      });
    }
    showInterstitial(cb) {
      // oyun tarafından çağrılır: game.paused zaten true yapıldı
      this.openAd({ mode: 'interstitial', dur: 3.5, cb: cb });
    }
    openAd(opts) {
      const e = this.el;
      this.adOpen = true; this.adOpts = opts; this.adT = 0; this.adDur = opts.dur || 5; this.adDone = false;
      let anim = '🎬', title = 'Reklam arası', sub = 'Kısa bir reklam molası (demo).';
      if (opts.mode === 'reward') {
        const r = Z.AD_REWARDS[opts.rewardId];
        anim = r.icon; title = r.title; sub = r.desc;
      } else if (opts.mode === 'offline2x') {
        anim = '🌙'; title = '2x Çevrimdışı Kazanç'; sub = 'Reklamdan sonra bekleyen kazancın iki katını alacaksın.';
      }
      e.adAnim.textContent = anim;
      e.adTitle.textContent = title;
      e.adSub.textContent = sub;
      setWidth(e.adFill, 0);
      e.adClaim.disabled = true;
      e.adClaim.classList.remove('pulse', 'ready');
      e.adClaim.textContent = 'Reklam oynatılıyor... (' + Math.ceil(this.adDur) + ')';
      e.adOverlay.classList.remove('hidden');
      this.syncPause();
    }
    updateAd(dt) {
      if (!this.adOpen || this.adDone) return;
      const e = this.el;
      this.adT += dt;
      const k = Math.min(1, this.adT / this.adDur);
      e.adFill.style.width = (k * 100).toFixed(1) + '%';
      const left = Math.max(0, Math.ceil(this.adDur - this.adT));
      e.adClaim.textContent = 'Reklam oynatılıyor... (' + left + ')';
      if (k >= 1) {
        this.adDone = true;
        e.adClaim.disabled = false;
        e.adClaim.classList.add('pulse');
        e.adClaim.textContent = this.adOpts.mode === 'interstitial' ? 'Devam Et ▶' : '🎁 Ödülü Al';
        if (this.settings.sound !== false) this.game.sfx.click();
      }
    }
    claimAd() {
      if (!this.adOpen || !this.adDone) return;
      const o = this.adOpts;
      this.adOpen = false; this.adOpts = null;
      this.el.adOverlay.classList.add('hidden');
      this.el.adClaim.classList.remove('pulse', 'ready');
      this.click();
      if (o.mode === 'interstitial') {
        if (o.cb) o.cb();
      } else if (o.mode === 'reward') {
        if (o.cb) o.cb();
      } else if (o.cb) {
        o.cb();
      }
      this.syncPause();
    }

    /* ================= ÇEVRİMDIŞI KAZANÇ ================= */
    showOfflineIfAny() {
      const off = this.game.pendingOffline;
      if (!off) return;
      const capped = (off.seconds / 60) > Z.OFFLINE.capMinutes + 0.5;
      this.el.offlineTime.textContent = 'Yaklaşık ' + Z.fmtDuration(off.seconds) + ' uzaktaydın' + (capped ? ' (4 saatlik sınır)' : '');
      this.el.offlineAmount.textContent = Z.fmtMoney(off.amount);
      this.el.offlineModal.classList.remove('hidden');
      this.offlineOpen = true;
      this.syncPause();
    }
    closeOffline() {
      if (!this.offlineOpen) return;
      this.offlineOpen = false;
      this.el.offlineModal.classList.add('hidden');
      this.syncPause();
    }

    /* ================= MODAL DURUMU ================= */
    anyModalOpen() {
      return this.shopOpen || this.settingsOpen || this.offlineOpen || this.traderOpen || this.leaderboardOpen || this.armorOpen;
    }
    syncPause() {
      const g = this.game;
      const blocked = !!(this.anyModalOpen() || this.menuOpen || this.adOpen);
      g.paused = blocked;
      if (blocked) this.clearMotion();
    }
    openShop() {
      if (this.adOpen || this.game.cinematic || this.menuOpen || this.traderOpen || this.armorOpen || this.leaderboardOpen) return;
      if (this.settingsOpen) { this.settingsOpen = false; this.el.settingsModal.classList.add('hidden'); }
      this.shopOpen = true;
      this.el.shopModal.classList.remove('hidden');
      this.renderShop();
      this.syncPause();
    }
    closeShop() {
      if (!this.shopOpen) return;
      this.shopOpen = false;
      this.el.shopModal.classList.add('hidden');
      this.click();
      this.syncPause();
    }
    openSettings() {
      if (this.adOpen || this.game.cinematic || this.menuOpen) return;
      if (this.shopOpen) { this.shopOpen = false; this.el.shopModal.classList.add('hidden'); }
      if (this.traderOpen) { this.traderOpen = false; this.el.traderModal.classList.add('hidden'); }
      this.settingsOpen = true;
      this.confirmReset = false;
      this.renderSettings();
      this.el.settingsModal.classList.remove('hidden');
      this.syncPause();
    }
    closeSettings() {
      if (!this.settingsOpen) return;
      this.settingsOpen = false;
      this.el.settingsModal.classList.add('hidden');
      this.click();
      this.syncPause();
    }
    closeTop() {
      if (this.traderOpen) { this.closeTrader(); return; }
      if (this.leaderboardOpen) { this.closeLeaderboard(); return; }
      if (this.armorOpen) { this.closeArmor(); return; }
      if (this.settingsOpen) { this.closeSettings(); return; }
      if (this.shopOpen) { this.closeShop(); return; }
    }
    toggleSetting(key) {
      const s = this.settings, g = this.game;
      if (key === 'autoFire') { this.toggleAuto(); return; }
      s[key] = !s[key];
      this.saveSettings();
      this.applySettings();
      this.click();
      if (key === 'sound') this.toast('Ses efektleri: ' + (s.sound ? 'Açık 🔊' : 'Kapalı 🔇'), 'info');
      if (key === 'vibrate') { this.toast('Titreşim: ' + (s.vibrate ? 'Açık 📳' : 'Kapalı'), 'info'); if (s.vibrate) g.vibrate(30); }
      this.renderSettings();
    }
    toggleAuto(force) {
      const g = this.game;
      g.autoFire = force !== undefined ? !!force : !g.autoFire;
      this.settings.autoFire = g.autoFire;
      this.saveSettings();
      this.syncAuto();
      this.click();
      this.toast('Otomatik ateş: ' + (g.autoFire ? 'AÇIK 🎯' : 'KAPALI — ATEŞ butonuna basılı tut'), g.autoFire ? 'good' : 'info');
      if (this.settingsOpen) this.renderSettings();
    }
    syncAuto() {
      const on = !!this.game.autoFire;
      if (this.el.btnAuto) {
        this.el.btnAuto.classList.toggle('on', on);
        const sp = this.el.btnAuto.querySelector ? this.el.btnAuto.querySelector('span') : null;
        if (sp) setText(sp, on ? 'Oto Açık' : 'Oto Kapalı');
      }
    }
    cycleWeapon() {
      const st = this.game.state;
      const owned = Z.WEAPONS.filter(function (w) { return st.weapons[w.id].owned; });
      if (owned.length <= 1) { this.toast('Başka silahın yok — 🛒 Mağaza → Silahlar', 'info'); return; }
      let idx = 0;
      for (let i = 0; i < owned.length; i++) if (owned[i].id === st.equipped) idx = i;
      const next = owned[(idx + 1) % owned.length];
      this.game.equipWeapon(next.id);
      this.toast(next.icon + ' ' + next.name, 'info');
      this._weaponSig = '';
    }
    handleSettingsAction(act) {
      const g = this.game;
      if (act === 'save') {
        g.save();
        this.click();
        this.toast('💾 Oyun kaydedildi.', 'good');
      } else if (act === 'reset') {
        if (!this.confirmReset) {
          this.confirmReset = true;
          this.renderSettings();
          setTimeout(() => { if (this.confirmReset) { this.confirmReset = false; if (this.settingsOpen) this.renderSettings(); } }, 3500);
          return;
        }
        this.confirmReset = false;
        g.resetGame();
        g.loadedFromSave = false;
        this.lastClear = null;
        this._interKey = '';
        this._bestTold = 0;
        this.armorPreviewId = 'recruit';
        this._menuSig = '';
        this.closeSettings();
        this.toast('🔄 Oyun sıfırlandı. İyi şanslar!', 'info');
      } else if (act === 'mainMenu') {
        this.closeSettings();
        this.openMainMenu();
      }
    }

    /* ================= KARE GÜNCELLEMESİ ================= */
    frame(dt, game) {
      this.updateInput(game);
      this.updateAd(dt);

      // ana menüdeyken HUD'u güncelleme, sadece menü ve önizleme çalışsın
      if (this.menuOpen || game.menuMode) {
        if (this.updateMenuStats) this.updateMenuStats();
        if (this.updateArmorPreview) this.updateArmorPreview(dt);
        // geçici HUD sınıflarını yine de söndür
        if (this._hurtT > 0) { this._hurtT -= dt; if (this._hurtT <= 0 && this.el.hurt) this.el.hurt.classList.remove('show'); }
        if (this._bannerT > 0) { this._bannerT -= dt; if (this._bannerT <= 0 && this.el.banner) this.el.banner.classList.add('hidden'); }
        return;
      }

      const e = this.el, st = game.state, p = game.player;

      // geçici sınıflar
      if (this._hurtT > 0) { this._hurtT -= dt; if (this._hurtT <= 0) e.hurt.classList.remove('show'); }
      if (this._baseHitT > 0) { this._baseHitT -= dt; if (this._baseHitT <= 0) e.baseHp.classList.remove('hit'); }
      if (this._bannerT > 0) { this._bannerT -= dt; if (this._bannerT <= 0) e.banner.classList.add('hidden'); }

      // sinematik kapanışı
      if (this._cineShown && !game.cinematic) {
        this._cineShown = false;
        e.cinematic.classList.add('hidden');
        this._buffSig = ''; this._weaponSig = '';
      }

      // para / elmas
      setText(e.cashVal, Z.fmtMoney(st.cash));
      setText(e.gemVal, Z.fmtNum(st.gems));

      // üs sağlığı
      const bMax = game.baseHpMaxNow(), bFrac = Z.clamp(st.baseHp / bMax, 0, 1);
      setWidth(e.baseFill, bFrac * 100);
      setText(e.baseText, Math.ceil(st.baseHp) + '/' + bMax);
      if (this._baseLow !== (bFrac < 0.3)) { this._baseLow = bFrac < 0.3; e.baseHp.classList.toggle('low', this._baseLow); }

      // oyuncu sağlığı
      const pFrac = Z.clamp(p.hp / p.hpMax, 0, 1);
      setWidth(e.playerFill, pFrac * 100);
      setText(e.playerText, Math.ceil(p.hp) + '/' + p.hpMax);
      if (this._playerLow !== (pFrac < 0.35)) { this._playerLow = pFrac < 0.35; e.playerHp.classList.toggle('low', this._playerLow); }

      // gün rozeti
      const inWave = game.phase === 'wave';
      const shownDay = inWave ? st.day : st.day + 1;
      const isBossDay = Z.bossDay(shownDay);
      setText(e.waveNum, 'Gün ' + shownDay);
      let sub;
      if (game.cinematic) sub = 'Üs yükseltiliyor...';
      else if (inWave) {
        if (game.boss && !game.boss.dead) sub = '💀 DEV ZOMBİ';
        else if (Z.traderDay(shownDay)) sub = 'Tüccar günü · Kalan: ' + (game.zombies.length + game.spawnQueue.length);
        else sub = 'Kalan: ' + (game.zombies.length + game.spawnQueue.length);
      } else if (Z.traderDay(shownDay)) sub = '🛒 Tüccar günü';
      else sub = 'Hazırlanıyor';
      setText(e.waveSub, sub);
      if (this._waveBossCls !== !!isBossDay) { this._waveBossCls = !!isBossDay; e.wavePill.classList.toggle('boss', !!isBossDay); }

      // boss çubuğu
      const boss = game.boss && !game.boss.dead ? game.boss : null;
      if (this._bossShown !== !!boss) { this._bossShown = !!boss; e.bossBar.classList.toggle('hidden', !boss); }
      if (boss) {
        setWidth(e.bossFill, Z.clamp(boss.hp / boss.hpMax, 0, 1) * 100);
        setText(e.bossName, boss.def.name);
        setText(e.bossHpText, Z.fmtNum(Math.max(0, Math.ceil(boss.hp))) + ' / ' + Z.fmtNum(Math.ceil(boss.hpMax)));
      }

      // güçlendirmeler / denemeler
      this.updateBuffs(game);

      // silah HUD
      this.updateWeaponHud(game);

      // gün arası kartı
      this.updateIntermission(game, dt);

      // mağaza canlı güncelleme + rozet
      if (this.shopOpen) this.updateShopLive(dt, game);
      this._badgeT -= dt;
      if (this._badgeT <= 0) {
        this._badgeT = 0.6;
        const show = !this.shopOpen && !this.adOpen && !this.traderOpen && this.hasAffordable(game);
        if (show !== this._badge) { this._badge = show; e.shopBadge.classList.toggle('show', show); }
      }
    }

    updateBuffs(game) {
      const tr = game.trial, st = game.state;
      const parts = [];
      if (st.perms.vip) parts.push('<span class="buff gold">👑 VIP · 2x Para</span>');
      if (tr.doubleWave) parts.push('<span class="buff gold">💵 Sonraki Gün 2x</span>');
      if (tr.minigun > 0) parts.push('<span class="buff violet">🌀 Minigun · ' + Math.ceil(tr.minigun) + ' sn</span>');
      if (tr.f16 > 0) parts.push('<span class="buff blue">✈️ F-16 Desteği · ' + Math.ceil(tr.f16) + ' sn</span>');
      if (tr.overdrive > 0) parts.push('<span class="buff pink">⚡ Taret 2x · ' + Math.ceil(tr.overdrive) + ' sn</span>');
      const sig = parts.join('');
      if (sig !== this._buffSig) {
        this._buffSig = sig;
        this.el.buffs.innerHTML = sig;
      }
    }

    updateWeaponHud(game) {
      const e = this.el, p = game.player;
      const wId = game.effectiveWeaponId();
      const def = Z.WEAPON_BY_ID[wId];
      const stats = Z.weaponStats(wId, game.state.weapons[wId]);
      const isMelee = def.kind === 'melee';
      let ammoTxt, empty = false;
      if (isMelee) ammoTxt = '∞';
      else if (p.reloading) ammoTxt = 'Dolduruluyor…';
      else { ammoTxt = (p.magId === wId ? p.magLeft : stats.mag) + ' / ' + stats.mag; empty = (p.magId === wId && p.magLeft <= 0); }
      const sig = wId + '|' + ammoTxt + '|' + (empty ? 1 : 0) + '|' + (p.reloading ? 1 : 0) + '|' + (game.state.equippedSkin || '');
      if (sig !== this._weaponSig) {
        this._weaponSig = sig;
        setText(e.wIcon, def.icon);
        const sk = Z.WEAPON_SKIN_BY_ID[game.state.equippedSkin];
        setText(e.wName, def.name + (game.trial.minigun > 0 && game.state.equipped !== 'minigun' ? ' (deneme)' : '') + (sk && sk.id !== 'default' ? ' · ' + sk.name : ''));
        setText(e.wAmmo, ammoTxt);
        e.wAmmo.classList.toggle('empty', empty);
      }
      if (p.reloading && !isMelee) {
        e.reloadBar.classList.add('show');
        const dur = this.reloadDur || 1;
        setWidth(e.reloadFill, Z.clamp(1 - p.reloadT / dur, 0, 1) * 100);
      } else if (e.reloadBar.classList.contains('show')) {
        e.reloadBar.classList.remove('show');
      }
      if (this._fireReloadCls !== !!p.reloading) {
        this._fireReloadCls = !!p.reloading;
        e.fire.classList.toggle('reloading', this._fireReloadCls);
      }
    }

    updateIntermission(game, dt) {
      const e = this.el, st = game.state;
      const show = game.phase === 'intermission' && !game.cinematic && !game.menuMode && !this.menuOpen;
      if (show !== this._interShown) {
        this._interShown = show;
        e.inter.classList.toggle('hidden', !show);
        if (show) this._interKey = '';
      }
      const T = game.intermissionT;
      if (!show) { this._prevInterT = T; return; }
      if (T > this._prevInterT + 0.25 || this._prevInterT <= 0) this.interMax = Math.max(T, 0.1);
      this._prevInterT = T;
      setWidth(e.interFill, Z.clamp(T / this.interMax, 0, 1) * 100);

      const next = st.day + 1;
      const boss = Z.bossDay(next);
      const traderNext = Z.traderDay(next);
      // sıradaki tüccar günü (mevcut günden kesinlikle sonra)
      let traderIn = Z.nextTraderDay(st.day);
      if (traderIn <= st.day) traderIn += Z.TRADER_INTERVAL;
      const lc = this.lastClear && this.lastClear.day === st.day ? this.lastClear : null;
      const lvlKey = st.baseLevel;
      const key = [st.day, boss ? 1 : 0, traderNext ? 1 : 0, traderIn, lc ? lc.t : 0, lvlKey, game.loadedFromSave ? 1 : 0].join('|');
      const adBtn = e.btnInterAd;
      if (adBtn) adBtn.classList.toggle('hidden', !!game.trial.doubleWave);
      if (key !== this._interKey) {
        this._interKey = key;
        let title, subHtml, hint;
        if (boss) title = '💀 BOSS GÜNÜ · GÜN ' + next;
        else if (traderNext) title = '🛒 TÜCCAR GÜNÜ · GÜN ' + next;
        else if (st.day === 0) title = 'GÜN 1 · SAVUNMAYA HAZIR MISIN?';
        else title = 'GÜN ' + next + ' · HAZIR';
        e.interTitle.textContent = title;
        e.interTitle.classList.toggle('danger', !!boss);
        if (lc && lc.info.destroyed) {
          subHtml = '💥 Üs yıkıldı! <b>−' + Z.fmtMoney(lc.info.lost) + '</b> kaybettin · Üs yeniden kuruldu.';
        } else if (lc) {
          subHtml = '✅ Gün ' + lc.day + ' tamamlandı · <b>+' + Z.fmtMoney(lc.bonus) + '</b>' + (lc.info.doubled ? ' (2x 💵)' : '') + (lc.info.heal ? ' · 🏰 +' + lc.info.heal + ' HP' : '');
        } else {
          const cnt = Z.dayCount(next);
          const est = Math.round(Z.dayBonus(next) + Z.zombieDrop(next, 1) * cnt);
          subHtml = 'Sıradaki gün: <b>' + cnt + ' zombi</b> · Tahmini ödül <b>' + Z.fmtMoneyShort(est) + '</b>';
        }
        if (traderNext) subHtml += ' · 🛒 Tüccar bugün geliyor!';
        else subHtml += ' · 🛒 Tüccar: Gün ' + traderIn;
        e.interSub.innerHTML = subHtml;

        if (st.day === 0 && !game.loadedFromSave) {
          hint = '<b>👊 Otomatik nişan açık:</b> Joystick / WASD ile hareket et, <b>ATEŞ</b> (veya boşluk) ile vur. Günü tamamlayınca ödülünü al, <b>🛒 Mağaza</b>\'dan güçlen. Her <b>8 günde bir</b> tüccar silah deseni satar!';
        } else if (st.baseHp < game.baseHpMaxNow() * 0.45 && game.repairCost() > 0) {
          hint = '🏰 <b>Üs hasarı kritik!</b> Mağaza → 🏰 Üs sekmesinden onarabilirsin.';
        } else if (boss) {
          hint = '💀 Dev zombi çok dayanıklıdır ve üsse ağır hasar verir. Taretlerini ve silahını hazırla!';
        } else if (traderNext) {
          hint = '🛒 <b>Bugün tüccar günü!</b> Günü tamamlayınca gezgin tüccar gelir; biriken paranla silah deseni alabilirsin.';
        } else {
          hint = TIPS[(next + st.baseLevel + (st.daysCleared || 0)) % TIPS.length];
        }
        e.interHint.innerHTML = hint;
        e.btnStart.textContent = '▶ Günü Başlat';
        e.wavePill.classList.toggle('boss', !!boss);
      }
    }
  }

  UI._esc = esc;
  UI._setText = setText;
  UI._setWidth = setWidth;
  Z.UI = UI;
})(window.ZBD);
