/* ============================================================
   ARAYÜZ (ui.js) — HUD, kontroller, reklamlar, sinematik, modallar
   Mağaza & ayarlar içeriği ui_shop.js içinde genişletilir.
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
    'İpucu: Dalga aralarında üs %20 kendini onarır. Yıkılırsa paranın %20\'sini kaybedersin!',
    'İpucu: 🎁 Reklam sekmesindeki 2x para ödülünü zor dalgalardan önce kullan.',
    'İpucu: Dev zombi (boss) her 5 dalgada bir gelir; onu üsse yaklaştırmadan durdur.',
    'İpucu: Çevrimdışıyken de üssün para kazanır. 4 saate kadar birikir!'
  ];
  const WAVE_TAUNTS = ['Zombiler geliyor!', 'Savunmaya geç!', 'Sürü kapıda!', 'Silahını hazırla!', 'Üssünü koru!'];

  class UI {
    constructor(game) {
      this.game = game;
      game.ui = this;
      this.settings = { sound: true, vibrate: true, autoFire: true };
      this.shopOpen = false; this.settingsOpen = false; this.offlineOpen = false;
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
      this.confirmReset = false;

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
        hurt: $('hurt-vignette'), flash: $('screen-flash'), loading: $('loading')
      };

      // dokunmatik cihaz sınıfı
      const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (touch) document.body.classList.add('touch');

      this.loadSettings();
      this.applySettings();
      this.bindStatic();
      this.bindJoystick();
      this.bindKeyboard();

      // dalga arası karta reklam butonu ekle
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
      e.btnShop.addEventListener('click', () => { this.click(); this.openShop(); });
      e.btnSettings.addEventListener('click', () => { this.click(); this.openSettings(); });
      e.shopClose.addEventListener('click', () => this.closeShop());
      e.shopModal.addEventListener('pointerdown', (ev) => { if (ev.target === e.shopModal) this.closeShop(); });
      e.settingsClose.addEventListener('click', () => this.closeSettings());
      e.settingsModal.addEventListener('pointerdown', (ev) => { if (ev.target === e.settingsModal) this.closeSettings(); });
      e.shopTabs.addEventListener('click', (ev) => {
        const t = ev.target.closest ? ev.target.closest('.tab') : null;
        if (!t) return;
        this.shopTab = t.getAttribute('data-tab');
        this.click();
        this.renderShop();
      });
      e.shopBody.addEventListener('click', (ev) => {
        const b = ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (!b) return;
        ev.preventDefault();
        this.handleShopAction(b.getAttribute('data-act'), b.dataset || {});
      });
      e.settingsBody.addEventListener('click', (ev) => {
        const sw = ev.target.closest ? ev.target.closest('[data-set]') : null;
        if (sw) { this.toggleSetting(sw.getAttribute('data-set')); return; }
        const b = ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (b) this.handleSettingsAction(b.getAttribute('data-act'));
      });
      e.btnStart.addEventListener('click', () => {
        this.click();
        g.skipIntermission();
      });
      e.btnSwap.addEventListener('click', () => this.cycleWeapon());
      e.btnAuto.addEventListener('click', () => this.toggleAuto());
      e.adClaim.addEventListener('click', () => this.claimAd());
      e.offlineCollect.addEventListener('click', () => {
        g.collectOffline();
        this.closeOffline();
      });
      e.offlineDouble.addEventListener('click', () => {
        this.click();
        this.openAd({
          mode: 'offline2x', dur: 5, cb: () => {
            if (g.pendingOffline) { g.pendingOffline.amount *= 2; g.collectOffline(); }
            this.closeOffline();
          }
        });
      });

      // FIRE butonu (basılı tut)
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
        if (c === 'Space' || c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') ev.preventDefault();
        if (ev.repeat) { if (c === 'Space') this._spaceRepeat = true; return; }
        switch (c) {
          case 'KeyW': case 'ArrowUp': k.up = true; break;
          case 'KeyS': case 'ArrowDown': k.down = true; break;
          case 'KeyA': case 'ArrowLeft': k.left = true; break;
          case 'KeyD': case 'ArrowRight': k.right = true; break;
          case 'Space': if (!this.anyModalOpen() && !this.adOpen) { k.fire = true; this._spaceRepeat = false; } break;
          case 'KeyQ': case 'KeyE': case 'Tab': if (!this.anyModalOpen() && !this.adOpen) { ev.preventDefault(); this.cycleWeapon(); } break;
          case 'Enter': if (this._interShown && !this.anyModalOpen() && !this.adOpen && !this.game.cinematic) { this.click(); this.game.skipIntermission(); } break;
          case 'KeyB': if (!this.anyModalOpen() && !this.adOpen) this.openShop(); break;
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
      const k = this.keys, j = this.joy, blocked = this.anyModalOpen() || this.adOpen;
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
      f.classList.remove('flash');
      void f.offsetWidth;
      f.classList.add('flash');
    }
    hurtVignette() {
      this.el.hurt.classList.add('show');
      this._hurtT = 0.09;
    }
    onBaseHit() {
      this.el.baseHp.classList.add('hit');
      this._baseHitT = 0.18;
    }
    onPlayerReload(sec) {
      this.reloadDur = Math.max(0.2, sec);
      this.el.reloadBar.classList.add('show');
    }

    onWaveStart(wave, isBoss) {
      const e = this.el;
      e.wbMain.textContent = 'DALGA ' + wave;
      e.wbSub.textContent = isBoss ? '💀 DEV ZOMBİ GELİYOR!' : Z.pick(WAVE_TAUNTS);
      e.banner.classList.remove('hidden', 'show', 'boss');
      void e.banner.offsetWidth;
      if (isBoss) e.banner.classList.add('boss');
      e.banner.classList.add('show');
      this._bannerT = 1.95;
      this._interKey = '';
    }
    onWaveClear(wave, bonus, info) {
      info = info || {};
      this.lastClear = { wave: wave, bonus: bonus, info: info, t: this.game.realTime };
      this._interKey = '';
      if (!info.destroyed) {
        this.toast('✅ Dalga ' + wave + ' temizlendi! +' + Z.fmtMoney(bonus) + (info.doubled ? ' (2x 💵)' : ''), 'good');
      }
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
      this.el.cineTitle.textContent = 'SEVİYE ' + c.level;
      this.el.cineName.textContent = def.name;
      this.el.cineDesc.textContent = def.desc + ' ' + def.upgradeBonus;
      this.el.cinematic.classList.remove('hidden');
      this._cineShown = true;
      // açık modalları kapat (sinematik görünsün)
      if (this.shopOpen) { this.shopOpen = false; this.el.shopModal.classList.add('hidden'); }
      if (this.settingsOpen) { this.settingsOpen = false; this.el.settingsModal.classList.add('hidden'); }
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
    anyModalOpen() { return this.shopOpen || this.settingsOpen || this.offlineOpen; }
    syncPause() {
      const g = this.game;
      g.paused = !!(this.shopOpen || this.settingsOpen || this.offlineOpen || this.adOpen);
      if (g.paused) this.clearMotion();
    }
    openShop() {
      if (this.adOpen || this.game.cinematic) return;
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
      if (this.adOpen || this.game.cinematic) return;
      if (this.shopOpen) { this.shopOpen = false; this.el.shopModal.classList.add('hidden'); }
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
      if (this.settingsOpen) this.closeSettings();
      else if (this.shopOpen) this.closeShop();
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
      this.el.btnAuto.classList.toggle('on', on);
      const sp = this.el.btnAuto.querySelector('span');
      if (sp) setText(sp, on ? 'Oto Açık' : 'Oto Kapalı');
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
        this.closeSettings();
        this.toast('🔄 Oyun sıfırlandı. İyi şanslar!', 'info');
      } else if (act === 'devCash') {
        g.addCash(500000);
        g.sfx.buy();
        this.toast('Demo: +$500.000 eklendi 💵', 'good');
      }
    }

    /* ================= KARE GÜNCELLEMESİ ================= */
    frame(dt, game) {
      this.updateInput(game);
      this.updateAd(dt);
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

      // dalga rozeti
      const inWave = game.phase === 'wave';
      const shownWave = inWave ? st.wave : st.wave + 1;
      const isBossWave = Z.bossWave(shownWave);
      setText(e.waveNum, 'Dalga ' + shownWave);
      let sub;
      if (game.cinematic) sub = 'Üs yükseltiliyor...';
      else if (inWave) {
        if (game.boss && !game.boss.dead) sub = '💀 DEV ZOMBİ';
        else sub = 'Kalan: ' + (game.zombies.length + game.spawnQueue.length);
      } else sub = 'Hazırlanıyor';
      setText(e.waveSub, sub);
      if (this._waveBossCls !== !!isBossWave) { this._waveBossCls = !!isBossWave; e.wavePill.classList.toggle('boss', !!isBossWave); }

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

      // dalga arası kartı
      this.updateIntermission(game, dt);

      // mağaza canlı güncelleme + rozet
      if (this.shopOpen) this.updateShopLive(dt, game);
      this._badgeT -= dt;
      if (this._badgeT <= 0) {
        this._badgeT = 0.6;
        const show = !this.shopOpen && !this.adOpen && this.hasAffordable(game);
        if (show !== this._badge) { this._badge = show; e.shopBadge.classList.toggle('show', show); }
      }
    }

    updateBuffs(game) {
      const tr = game.trial, st = game.state;
      const parts = [];
      if (st.perms.vip) parts.push('<span class="buff gold">👑 VIP · 2x Para</span>');
      if (tr.doubleWave) parts.push('<span class="buff gold">💵 Sonraki Dalga 2x</span>');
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
      const sig = wId + '|' + ammoTxt + '|' + (empty ? 1 : 0) + '|' + (p.reloading ? 1 : 0);
      if (sig !== this._weaponSig) {
        this._weaponSig = sig;
        setText(e.wIcon, def.icon);
        setText(e.wName, def.name + (game.trial.minigun > 0 && game.state.equipped !== 'minigun' ? ' (deneme)' : ''));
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
      const show = game.phase === 'intermission' && !game.cinematic;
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

      const next = st.wave + 1;
      const boss = Z.bossWave(next);
      const lc = this.lastClear && this.lastClear.wave === st.wave ? this.lastClear : null;
      const lvlKey = st.baseLevel;
      const key = [st.wave, boss ? 1 : 0, lc ? lc.t : 0, lvlKey, game.loadedFromSave ? 1 : 0].join('|');
      const adBtn = e.btnInterAd;
      if (adBtn) adBtn.classList.toggle('hidden', !!game.trial.doubleWave);
      if (key !== this._interKey) {
        this._interKey = key;
        let title, subHtml, hint;
        if (boss) { title = '💀 BOSS DALGASI · DALGA ' + next; }
        else if (st.wave === 0) title = 'SAVUNMAYA HAZIR MISIN?';
        else title = 'DALGA ' + next + "'E HAZIR";
        e.interTitle.textContent = title;
        e.interTitle.classList.toggle('danger', !!boss);
        if (lc && lc.info.destroyed) {
          subHtml = '💥 Üs yıkıldı! <b>−' + Z.fmtMoney(lc.info.lost) + '</b> kaybettin · Üs yeniden kuruldu.';
        } else if (lc) {
          subHtml = '✅ Dalga ' + lc.wave + ' temizlendi · <b>+' + Z.fmtMoney(lc.bonus) + '</b>' + (lc.info.doubled ? ' (2x 💵)' : '') + (lc.info.heal ? ' · 🏰 +' + lc.info.heal + ' HP' : '');
        } else {
          const cnt = Z.waveCount(next);
          const est = Math.round(Z.waveBonus(next) + Z.zombieDrop(next) * cnt);
          subHtml = 'Sıradaki dalga: <b>' + cnt + ' zombi</b> · Tahmini ödül <b>' + Z.fmtMoneyShort(est) + '</b>';
        }
        e.interSub.innerHTML = subHtml;

        if (st.wave === 0 && !game.loadedFromSave) {
          hint = '<b>👊 Otomatik nişan açık:</b> Joystick / WASD ile hareket et, <b>ATEŞ</b> (veya boşluk) ile vur. Dalga bitince <b>🛒 Mağaza</b>\'dan silah, taret ve bekçi al!';
        } else if (st.baseHp < game.baseHpMaxNow() * 0.45 && game.repairCost() > 0) {
          hint = '🏰 <b>Üs hasarı kritik!</b> Mağaza → 🏰 Üs sekmesinden onarabilirsin.';
        } else if (boss) {
          hint = '💀 Dev zombi çok dayanıklıdır ve üsse ağır hasar verir. Taretlerini ve silahını hazırla!';
        } else {
          hint = TIPS[(next + st.baseLevel + st.wavesCleared) % TIPS.length];
        }
        e.interHint.innerHTML = hint;
        e.btnStart.textContent = '▶ Hemen Başlat';
      }
    }
  }

  UI._esc = esc;
  UI._setText = setText;
  UI._setWidth = setWidth;
  Z.UI = UI;
})(window.ZBD);
