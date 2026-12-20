/* ============================================================
   OYUN ÇEKİRDEĞİ (game.js)
   Durum, kayıt, sahne, kamera, üs evrimi, ekonomi, parçacıklar
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const T = THREE;
  Z.ZOMBIE_BASE_HP = 26;

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui || {};
      this.sfx = new Z.SFX();
      this.input = { mx: 0, mz: 0, firing: false };
      this.autoFire = true;
      this.paused = false;
      this.hiddenPaused = false;
      this.time = 0;
      this.realTime = 0;
      this.phase = 'intermission';
      this.intermissionT = 3.0;
      this.cinematic = null;
      this.zombies = [];
      this.zombieId = 0;
      this.spawnQueue = [];
      this.spawnTimer = 0;
      this.waveKills = 0;
      this.waveEarnedBase = 0;
      this.lastWaveResult = null;
      this.boss = null;
      this.trial = { doubleWave: false, minigun: 0, f16: 0, overdrive: 0 };
      this.menuMode = false;
      this.turretRuntimes = [];
      this.guardRuntimes = [];
      this.coins = []; this.coinPool = [];
      this.gems = []; this.gemPool = [];
      this.bombs = [];
      this.projectiles = [];
      this.particles = []; this.particlePool = [];
      this.tracers = []; this.tracerPool = [];
      this.explosions = []; this.explosionPool = [];
      this.floats = []; this.floatPool = [];
      this.shakeT = 0; this.shakeMag = 0;
      this._lastVib = 0;
      this._hudT = 0;
      this._saveT = 0;
      this.pendingOffline = null;
      this.v1 = new T.Vector3(); this.v2 = new T.Vector3(); this.v3 = new T.Vector3();
      this.camTarget = new T.Vector3(0, 0, -6);
      this._q = new T.Quaternion(); this._q2 = new T.Quaternion();
      this._yAxis = new T.Vector3(0, 1, 0);
      this.camOffset = new T.Vector3(0, 1.58, 0);
      this.camYaw = Math.PI; this.camPitch = -0.03;
      this.fov = 72;
      this.loadState();
      this.initScene();
      this.initWorld();
    }

    /* ================= DURUM & KAYIT ================= */
    newState() {
      const weapons = {};
      Z.WEAPONS.forEach(function (w) { weapons[w.id] = { owned: w.id === 'fists', dmgLv: 0, magLv: 0, relLv: 0 }; });
      const weaponSkins = { default: true };
      const armorSkins = { recruit: true, ranger: true };
      return {
        v: 2, cash: 0, gems: 0, day: 0, bestDay: 0, baseLevel: 1, baseHp: Z.BASES[0].hp, equipped: 'fists',
        weapons: weapons, turrets: [], guards: 0, guardLv: 0,
        ammo: { pierce: false, explosive: false, flame: false }, activeAmmo: 'normal',
        air: { heli: { owned: false, lv: 1 }, f16: { owned: false, lv: 1 }, bomber: { owned: false, lv: 1 } },
        perms: { vip: false, noAds: false, starter: false },
        weaponSkins: weaponSkins, equippedSkin: 'default',
        armorSkins: armorSkins, equippedArmor: 'recruit',
        lastSeen: Date.now(), kills: 0, totalEarned: 0, daysCleared: 0, adsSeen: 0, playerName: 'Avcı'
      };
    }

    loadState() {
      let saved = null;
      try {
        let raw = window.localStorage ? window.localStorage.getItem(Z.SAVE_KEY) : null;
        if (!raw && window.localStorage) raw = window.localStorage.getItem('zbd_save_v1');
        if (raw) saved = JSON.parse(raw);
      } catch (e) { saved = null; }
      const fresh = this.newState();
      if (saved && typeof saved === 'object') {
        const st = fresh;
        ['cash', 'gems', 'day', 'bestDay', 'baseLevel', 'equipped', 'guards', 'guardLv', 'kills', 'totalEarned', 'adsSeen', 'equippedSkin', 'equippedArmor', 'playerName'].forEach(function (k) {
          if (saved[k] !== undefined) st[k] = saved[k];
        });
        // eski v1 kayıtlarını gün sistemine taşı
        if (saved.day === undefined && saved.wave !== undefined) st.day = saved.wave;
        if (saved.daysCleared !== undefined) st.daysCleared = saved.daysCleared;
        else if (saved.wavesCleared !== undefined) st.daysCleared = saved.wavesCleared;
        st.day = Math.max(0, Math.round(st.day || 0));
        st.daysCleared = Math.max(0, Math.round(st.daysCleared || 0));
        st.bestDay = Math.max(Math.round(st.bestDay || 0), st.daysCleared, st.day > 0 && this.phase === 'intermission' ? st.day : 0);
        st.baseLevel = Z.clamp(Math.round(st.baseLevel), 1, 5);
        st.baseHp = saved.baseHp !== undefined ? saved.baseHp : Z.baseHpMax(st.baseLevel);
        st.baseHp = Z.clamp(st.baseHp, 0, Z.baseHpMax(st.baseLevel));
        if (saved.weapons) Object.keys(st.weapons).forEach(function (id) { if (saved.weapons[id]) Object.assign(st.weapons[id], saved.weapons[id]); });
        if (!Z.WEAPON_BY_ID[st.equipped] || !st.weapons[st.equipped] || !st.weapons[st.equipped].owned) st.equipped = 'fists';
        if (Array.isArray(saved.turrets)) {
          st.turrets = saved.turrets.filter(function (t) { return t && Z.TURRET_TYPES[t.type]; })
            .slice(0, Z.maxTurretSlots(st.baseLevel))
            .map(function (t) { return { type: t.type, lv: Z.clamp(t.lv || 1, 1, Z.MAX_TURRET_LV) }; });
        }
        st.guards = Z.clamp(saved.guards || 0, 0, Z.maxGuards(st.baseLevel));
        st.guardLv = Z.clamp(saved.guardLv || 0, 0, Z.GUARDS.maxLv);
        if (saved.ammo) {
          st.ammo.pierce = !!saved.ammo.pierce; st.ammo.explosive = !!saved.ammo.explosive; st.ammo.flame = !!saved.ammo.flame;
          st.activeAmmo = (saved.activeAmmo && (saved.activeAmmo === 'normal' || st.ammo[saved.activeAmmo])) ? saved.activeAmmo : 'normal';
        }
        if (saved.air) ['heli', 'f16', 'bomber'].forEach(function (id) {
          if (saved.air[id]) { st.air[id].owned = !!saved.air[id].owned; st.air[id].lv = Z.clamp(saved.air[id].lv || 1, 1, Z.AIR[id].maxLv); }
        });
        if (saved.perms) { st.perms.vip = !!saved.perms.vip; st.perms.noAds = !!saved.perms.noAds; st.perms.starter = !!saved.perms.starter; }
        if (saved.weaponSkins) Z.WEAPON_SKINS.forEach(function (s) { if (saved.weaponSkins[s.id]) st.weaponSkins[s.id] = true; });
        if (saved.armorSkins) Z.ARMOR_SKINS.forEach(function (a) { if (saved.armorSkins[a.id]) st.armorSkins[a.id] = true; });
        if (!Z.WEAPON_SKIN_BY_ID[st.equippedSkin] || !st.weaponSkins[st.equippedSkin]) st.equippedSkin = 'default';
        if (!Z.ARMOR_BY_ID[st.equippedArmor]) st.equippedArmor = 'recruit';
        // çevrimdışı kazanç
        const now = Date.now();
        const elapsed = Math.max(0, (now - (saved.lastSeen || now)) / 1000);
        if (elapsed >= Z.OFFLINE.minSeconds) {
          const mins = Math.min(elapsed / 60, Z.OFFLINE.capMinutes);
          const amount = Math.round(Z.OFFLINE.perMinute(st.day, st.turrets.length, st.guards) * mins);
          if (amount > 0) this.pendingOffline = { seconds: elapsed, amount: amount, minutes: mins };
        }
        st.lastSeen = now;
        this.state = st;
        this.loadedFromSave = true;
      } else {
        this.state = fresh;
        this.loadedFromSave = false;
      }
    }

    playerName() { return (this.state && this.state.playerName) || 'Avcı'; }

    recordBestDay() {
      const st = this.state;
      if (st.day > (st.bestDay || 0)) {
        st.bestDay = st.day;
        Z.leaderboardSubmit(this.playerName(), st.bestDay);
      }
    }

    save() {
      try {
        this.state.lastSeen = Date.now();
        if (window.localStorage) window.localStorage.setItem(Z.SAVE_KEY, JSON.stringify(this.state));
      } catch (e) { /* depolama kapalı olabilir */ }
    }

    resetGame() {
      try { if (window.localStorage) window.localStorage.removeItem(Z.SAVE_KEY); } catch (e) { /* yok */ }
      if (this.cinematic) this.cinematic = null;
      // dünyayı temizle
      this.zombies.forEach(function (z) { if (z.model && z.model.group.parent) z.model.group.parent.remove(z.model.group); });
      this.zombies = []; this.spawnQueue = []; this.boss = null;
      this.coins.forEach(function (c) { if (c.mesh.parent) c.mesh.parent.remove(c.mesh); });
      this.gems.forEach(function (c) { if (c.mesh.parent) c.mesh.parent.remove(c.mesh); });
      this.coins = []; this.gems = [];
      this.bombs.forEach(function (b) { if (b.mesh.parent) b.mesh.parent.remove(b.mesh); });
      this.bombs = [];
      this.explosions.forEach(function (e) { if (e.mesh.parent) e.mesh.parent.remove(e.mesh); });
      this.explosions = [];
      this.projectiles.forEach(function (p) { if (p.mesh.parent) p.mesh.parent.remove(p.mesh); });
      this.projectiles = [];
      this.state = this.newState();
      this.trial = { doubleWave: false, minigun: 0, f16: 0, overdrive: 0 };
      this.phase = 'intermission';
      this.intermissionT = 3.0;
      this.swapBase(1, false);
      this.resetAirRuntime();
      this.rebuildPlayerModel();
      this.respawnPlayer(true);
      this.player.hp = this.player.hpMax;
      this.save();
    }

    /* ================= SAHNE ================= */
    initScene() {
      const renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      if ('outputColorSpace' in renderer) renderer.outputColorSpace = T.SRGBColorSpace;
      if ('toneMapping' in renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; }
      if (renderer.shadowMap) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; }
      this.renderer = renderer;
      this.scene = new T.Scene();
      this.scene.background = Z.ModelsBase.skyTexture();
      this.scene.fog = new T.Fog(0xc8dff2, 58, 132);
      this.camera = new T.PerspectiveCamera(72, 1, 0.08, 300);
      this.camera.position.set(0, 1.58, -9.5);
      this.camera.lookAt(0, 1.5, -20);
      this.scene.add(this.camera);
      const hemi = new T.HemisphereLight(0xdcecff, 0x71845a, 0.88);
      this.scene.add(hemi);
      const sun = new T.DirectionalLight(0xfff0cf, 1.45);
      sun.position.set(22, 38, 16);
      sun.castShadow = true;
      if (sun.shadow) {
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.camera.left = -38; sun.shadow.camera.right = 38;
        sun.shadow.camera.top = 34; sun.shadow.camera.bottom = -34;
        sun.shadow.camera.near = 4; sun.shadow.camera.far = 110;
        sun.shadow.bias = -0.0007;
      }
      this.scene.add(sun);
      this.scene.add(new T.AmbientLight(0x9fb8dd, 0.22));
      // karşı dolgu ışığı (gölgeleri yumuşatır)
      const rim = new T.DirectionalLight(0x8fc8ff, 0.34);
      rim.position.set(-18, 14, -24);
      this.scene.add(rim);
      Z.ModelsBase.buildEnv(this.scene);
      this.scene.traverse(function (o) {
        if (o.isMesh && o.name !== 'blob') { o.castShadow = o.castShadow !== false; o.receiveShadow = true; }
      });
      this.floatLayer = document.getElementById('float-layer');
      this.resize();
    }

    resize() {
      const w = window.innerWidth || 800, h = window.innerHeight || 600;
      const asp = w / h;
      this.camera.aspect = asp;
      this.fov = asp < 1.0 ? 76 : 70;
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
      this.viewW = w; this.viewH = h;
    }

    initWorld() {
      this.swapBase(this.state.baseLevel, false);
      this.player = this.createPlayer();
      this.respawnPlayer(true);
      this.player.hpMax = Z.playerHpMax(this.state.baseLevel);
      this.player.hp = Math.min(this.player.hp, this.player.hpMax);
      this.initAirRuntime();
      this.camTarget.set(0, 0, -6);
      this.phase = 'intermission';
      this.intermissionT = 3.0;
      this.camYaw = this.player.rotY;
    }

    createPlayer() {
      const armorDef = Z.ARMOR_BY_ID[this.state.equippedArmor] || Z.ARMOR_BY_ID.recruit;
      const model = Z.Models.buildPlayer(armorDef);
      this.scene.add(model.group);
      return {
        pos: new T.Vector3(0, 0, -9), rotY: Math.PI, speed: 7.6, hp: 100, hpMax: 100,
        dead: false, deadT: 0, invulnT: 0, lastHurtT: -99, hurtFlashT: 0,
        model: model, weaponId: null, weapon: null,
        target: null, fireCd: 0, reloadT: 0, reloading: false, magLeft: 0, magId: null,
        aimHold: 0, swingT: 0, recoil: 0, walkPhase: 0, armRX: -0.95, armLX: 0, spinT: 0,
        moving: false, stepT: 0
      };
    }

    rebuildPlayerModel() {
      const p = this.player;
      if (!p) return;
      if (p.model && p.model.group && p.model.group.parent) p.model.group.parent.remove(p.model.group);
      const armorDef = Z.ARMOR_BY_ID[this.state.equippedArmor] || Z.ARMOR_BY_ID.recruit;
      const model = Z.Models.buildPlayer(armorDef);
      model.group.position.copy(p.pos);
      model.group.rotation.set(0, p.rotY, 0);
      model.group.visible = true;
      if (model.fpsHidden) for (let i = 0; i < model.fpsHidden.length; i++) model.fpsHidden[i].visible = false;
      this.scene.add(model.group);
      p.model = model;
      model.legL.rotation.x = 0; model.legR.rotation.x = 0;
      // görünüm silahını yeniden kur
      if (p.weapon && p.weapon.group && p.weapon.group.parent) p.weapon.group.parent.remove(p.weapon.group);
      p.weapon = null; p.weaponId = null;
    }

    respawnPlayer(initial) {
      const def = this.getBaseDef();
      const p = this.player;
      p.pos.set(0, 0, def.frontZ - (initial ? 5.5 : 5.0));
      p.rotY = Math.PI;
      p.dead = false; p.deadT = 0; p.hp = p.hpMax; p.invulnT = 1.5; p.lastHurtT = -99;
      p.model.group.position.copy(p.pos);
      p.model.group.rotation.set(0, Math.PI, 0);
      p.model.group.visible = true;
      if (p.model.fpsHidden) for (let i = 0; i < p.model.fpsHidden.length; i++) p.model.fpsHidden[i].visible = false;
      this.camYaw = Math.PI;
      this.camPitch = -0.03;
    }

    getBaseDef() { return Z.BASES[this.state.baseLevel - 1]; }
    baseHpMaxNow() { return Z.baseHpMax(this.state.baseLevel); }
    cashMult() { return (this.state.perms.vip ? 2 : 1) * (this.trial.doubleWave ? 2 : 1); }

    /* ================= ÜS ================= */
    swapBase(level, animate) {
      if (this.base && this.base.group) this.scene.remove(this.base.group);
      const res = Z.ModelsBase.build(level);
      this.base = { group: res.group, refs: res.refs || {}, def: Z.BASES[level - 1], buildParts: [], buildT: -1 };
      this.scene.add(res.group);
      this.state.baseLevel = level;
      this.startBuildAnim(animate);
      this.syncTurrets(animate, -1);
      this.syncGuards(animate);
      if (this.air) this.bindAirModels();
      if (this.player) this.player.hpMax = Z.playerHpMax(level);
    }

    startBuildAnim(animate) {
      const parts = [];
      const grp = this.base.group;
      grp.updateMatrixWorld(true);
      const wp = this.v1;
      let idx = 0;
      grp.traverse(function (o) {
        if (o.isMesh && !o.userData.noAnim) {
          o.getWorldPosition(wp);
          parts.push({
            mesh: o, y0: o.position.y, sx: o.scale.x, sy: o.scale.y, sz: o.scale.z,
            delay: Z.clamp((wp.y - 0.4) / 7.5, 0, 1) * 1.15 + (idx % 5) * 0.025 + (animate ? Math.random() * 0.06 : 0)
          });
          idx++;
        }
      });
      if (!animate) {
        this.base.buildParts = [];
        this.base.buildT = -1;
        return;
      }
      // hepsi gizli başlasın
      parts.forEach(function (p) { p.mesh.visible = false; });
      this.base.buildParts = parts;
      this.base.buildT = 0;
    }

    updateBaseAnim(dt) {
      const b = this.base, refs = b.refs;
      const t = this.realTime;
      // inşa animasyonu
      if (b.buildT >= 0) {
        b.buildT += dt;
        const T0 = b.buildT;
        const parts = b.buildParts;
        let done = true;
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (T0 < p.delay) { done = false; continue; }
          const k = (T0 - p.delay) / 0.36;
          if (k >= 1) {
            p.mesh.visible = true;
            p.mesh.scale.set(p.sx, p.sy, p.sz);
            p.mesh.position.y = p.y0;
          } else {
            done = false;
            const s = Z.easeOutBack(Math.max(0.001, k));
            p.mesh.visible = true;
            p.mesh.scale.set(p.sx * s, p.sy * s, p.sz * s);
            p.mesh.position.y = p.y0 - (1 - Z.easeOutCubic(k)) * 2.0;
          }
        }
        if (done) { b.buildT = -1; b.buildParts = []; }
      }
      // dinamik parçalar
      if (refs.radarDish) refs.radarDish.rotation.y += dt * 1.4;
      if (refs.beacon) refs.beacon.visible = (Math.sin(t * 4.2) > -0.2);
      if (refs.flags) for (let i = 0; i < refs.flags.length; i++) {
        const f = refs.flags[i];
        f.rotation.y = Math.sin(t * 3 + i * 1.7) * 0.35;
        f.skewY = 0;
      }
      if (refs.flames) for (let i = 0; i < refs.flames.length; i++) {
        const fl = refs.flames[i];
        const s = 0.85 + Math.sin(t * 11 + fl.phase) * 0.14 + Math.sin(t * 23 + fl.phase * 2) * 0.06;
        fl.mesh.scale.set(s, s * (1.05 + Math.sin(t * 17 + fl.phase) * 0.12), s);
        if (fl.inner) fl.inner.scale.set(s, s, s);
      }
    }

    /* ---- sinematik: üs seviye atlama ---- */
    startCinematic(newLevel) {
      this.cinematic = { t: 0, dur: 3.8, swapped: false, level: newLevel };
      if (this.ui.onCinematicStart) this.ui.onCinematicStart();
    }

    updateCinematic(dt) {
      const c = this.cinematic;
      c.t += dt;
      const swapAt = 1.0;
      if (!c.swapped && c.t >= swapAt) {
        c.swapped = true;
        const newLvl = c.level;
        const oldHpFrac = 0;
        this.swapBase(newLvl, true);
        this.state.baseHp = this.baseHpMaxNow();
        this.respawnPlayer(false);
        this.player.hp = this.player.hpMax;
        this.sfx.upgrade(); this.sfx.build(); this.sfx.explosion(true);
        this.addShake(0.7); this.vibrate(120);
        this.screenFlash();
        // altın dalga + konfeti
        const def = this.getBaseDef();
        this.spawnBurst(0, 1.5, def.frontZ + 1, { color: 0xffd23f, count: 40, speed: 9, size: 0.3, life: 1.1, up: 9, grav: 10 });
        this.spawnBurst(0, 1.5, def.frontZ + 1, { color: 0x7fe0ff, count: 20, speed: 7, size: 0.24, life: 1.0, up: 7, grav: 8 });
        this.floatText(0, 6.5, 0, 'SEVİYE ' + newLvl + '!', 'big');
        if (this.ui.onBaseUpgraded) this.ui.onBaseUpgraded(newLvl);
      }
      if (c.t >= c.dur) this.cinematic = null;
    }

    /* ================= TARET & BEKÇİ GÖRSELLERİ ================= */
    syncTurrets(pop, popIndex) {
      const def = this.getBaseDef();
      for (let i = 0; i < this.turretRuntimes.length; i++) this.scene.remove(this.turretRuntimes[i].group);
      this.turretRuntimes = [];
      for (let i = 0; i < this.state.turrets.length; i++) {
        const t = this.state.turrets[i];
        const slot = def.turretSlots[i];
        if (!slot) continue;
        const m = Z.Models.buildTurretModel(t.type);
        m.group.position.set(slot[0], slot[1], slot[2]);
        this.scene.add(m.group);
        const doPop = pop && (popIndex === -1 || popIndex === i);
        m.group.scale.setScalar(doPop ? 0.01 : 1);
        this.turretRuntimes.push({
          type: t.type, group: m.group, head: m.head, pivot: m.pivot, muzzle: m.muzzle,
          pos: m.group.position.clone(), cd: 0.5 + i * 0.15, yaw: 0, pitch: 0.25,
          pop: doPop ? 0.001 : 1, flashT: 0
        });
      }
    }

    syncGuards(pop) {
      const def = this.getBaseDef();
      for (let i = 0; i < this.guardRuntimes.length; i++) this.scene.remove(this.guardRuntimes[i].group);
      this.guardRuntimes = [];
      for (let i = 0; i < this.state.guards; i++) {
        const p = def.guardPosts[i] || def.guardPosts[def.guardPosts.length - 1];
        const m = Z.Models.buildGuardModel();
        m.group.position.set(p[0], p[1], p[2]);
        m.group.rotation.y = Math.PI;
        this.scene.add(m.group);
        m.group.scale.setScalar(pop ? 0.01 : 0.88);
        this.guardRuntimes.push({ group: m.group, model: m, post: p, cd: Math.random() * 0.6, pop: pop ? 0.001 : 1, yaw: Math.PI });
      }
    }

    /* ================= EKONOMİ & SATIN ALMA ================= */
    addCash(n, opts) {
      const v = Math.round(n);
      if (v <= 0) return;
      this.state.cash += v;
      this.state.totalEarned += v;
      if (this.ui.onCash) this.ui.onCash(v);
    }

    spend(n) {
      if (this.state.cash + 0.5 < n) return false;
      this.state.cash -= n;
      if (this.state.cash < 0) this.state.cash = 0;
      return true;
    }

    deny() { this.sfx.denied(); if (this.ui.toast) this.ui.toast('Yeterli paran yok!', 'bad'); }

    buyWeapon(id) {
      const d = Z.WEAPON_BY_ID[id], ws = this.state.weapons[id];
      if (!d || ws.owned) return false;
      if (!this.spend(d.price)) { this.deny(); return false; }
      ws.owned = true;
      this.equipWeapon(id);
      this.sfx.buy(); this.vibrate(25);
      if (this.ui.toast) this.ui.toast(d.name + ' satın alındı!', 'good');
      this.save();
      return true;
    }

    equipWeapon(id) {
      const ws = this.state.weapons[id];
      if (!ws || !ws.owned) return false;
      this.state.equipped = id;
      this.sfx.click();
      this.save();
      return true;
    }

    upgradeWeapon(id, stat) {
      const ws = this.state.weapons[id];
      if (!ws || !ws.owned) return false;
      const key = stat + 'Lv';
      if (ws[key] >= Z.MAX_UPG) return false;
      const cost = Z.weaponUpgradeCost(id, stat, ws[key]);
      if (!this.spend(cost)) { this.deny(); return false; }
      ws[key]++;
      this.sfx.upgrade();
      if (this.ui.toast) this.ui.toast(Z.WEAPON_BY_ID[id].name + ' güçlendi!', 'good');
      this.save();
      return true;
    }

    upgradeBase() {
      const lvl = this.state.baseLevel;
      if (lvl >= 5 || this.cinematic) return false;
      const next = Z.BASES[lvl];
      if (!this.spend(next.cost)) { this.deny(); return false; }
      this.startCinematic(lvl + 1);
      this.save();
      return true;
    }

    repairCost() {
      const missing = 1 - this.state.baseHp / this.baseHpMaxNow();
      if (missing < 0.02) return 0;
      return Z.roundNice(Z.zombieDrop(Math.max(1, this.state.day), 1) * 7 * missing);
    }

    repairBase() {
      const cost = this.repairCost();
      if (cost <= 0) return false;
      if (!this.spend(cost)) { this.deny(); return false; }
      this.state.baseHp = Math.min(this.baseHpMaxNow(), this.state.baseHp + this.baseHpMaxNow() * 0.5);
      this.sfx.build(); this.sfx.buy();
      const def = this.getBaseDef();
      this.spawnBurst(0, 2, def.frontZ - 1, { color: 0x7dffb0, count: 16, speed: 3, size: 0.22, life: 0.7, up: 4 });
      if (this.ui.toast) this.ui.toast('Üs onarıldı!', 'good');
      this.save();
      return true;
    }

    buildTurret(typeId) {
      const def = Z.TURRET_TYPES[typeId];
      const slotIdx = this.state.turrets.length;
      if (!def || slotIdx >= Z.maxTurretSlots(this.state.baseLevel) || this.state.baseLevel < def.minBase) return false;
      const cost = Z.turretBuildCost(typeId, slotIdx);
      if (!this.spend(cost)) { this.deny(); return false; }
      this.state.turrets.push({ type: typeId, lv: 1 });
      this.syncTurrets(true, slotIdx);
      this.sfx.build(); this.sfx.buy(); this.vibrate(25);
      if (this.ui.toast) this.ui.toast(def.name + ' kuruldu!', 'good');
      this.save();
      return true;
    }

    upgradeTurret(index) {
      const t = this.state.turrets[index];
      if (!t || t.lv >= Z.MAX_TURRET_LV) return false;
      const cost = Z.turretUpgradeCost(t.type, index, t.lv);
      if (!this.spend(cost)) { this.deny(); return false; }
      t.lv++;
      const rt = this.turretRuntimes[index];
      if (rt) { rt.pop = 0.001; this.spawnBurst(rt.pos.x, rt.pos.y + 0.8, rt.pos.z, { color: 0xffd23f, count: 10, speed: 3, size: 0.16, life: 0.5, up: 4 }); }
      this.sfx.upgrade();
      if (this.ui.toast) this.ui.toast(Z.TURRET_TYPES[t.type].name + ' Sv.' + t.lv + '!', 'good');
      this.save();
      return true;
    }

    setAmmo(typeId) {
      if (typeId === 'normal') { this.state.activeAmmo = 'normal'; this.sfx.click(); this.save(); return true; }
      if (!Z.AMMO_TYPES[typeId]) return false;
      if (this.state.ammo[typeId]) {
        this.state.activeAmmo = typeId; this.sfx.click(); this.save(); return true;
      }
      const cost = Z.AMMO_TYPES[typeId].cost;
      if (!this.spend(cost)) { this.deny(); return false; }
      this.state.ammo[typeId] = true;
      this.state.activeAmmo = typeId;
      this.sfx.buy(); this.sfx.upgrade();
      if (this.ui.toast) this.ui.toast(Z.AMMO_TYPES[typeId].name + ' aktif!', 'good');
      this.save();
      return true;
    }

    hireGuard() {
      const owned = this.state.guards;
      if (owned >= Z.maxGuards(this.state.baseLevel)) return false;
      const cost = Z.guardHireCost(owned);
      if (!this.spend(cost)) { this.deny(); return false; }
      this.state.guards++;
      this.syncGuards(true);
      this.sfx.build(); this.sfx.buy(); this.vibrate(25);
      if (this.ui.toast) this.ui.toast('Bekçi asker göreve başladı!', 'good');
      this.save();
      return true;
    }

    upgradeGuards() {
      const lv = this.state.guardLv;
      if (lv >= Z.GUARDS.maxLv || this.state.guards <= 0) return false;
      const cost = Z.guardLvCost(lv);
      if (!this.spend(cost)) { this.deny(); return false; }
      this.state.guardLv++;
      this.guardRuntimes.forEach(function (g) { g.pop = 0.001; });
      this.sfx.upgrade();
      if (this.ui.toast) this.ui.toast('Bekçiler eğitildi (Sv.' + this.state.guardLv + ')!', 'good');
      this.save();
      return true;
    }

    buyAir(id) {
      const a = this.state.air[id], def = Z.AIR[id];
      if (!def || a.owned || this.state.baseLevel < 5) return false;
      if (!this.spend(def.cost)) { this.deny(); return false; }
      a.owned = true; a.lv = 1;
      this.bindAirModels();
      if (id === 'f16') this.air.f16.cd = 2.0;
      if (id === 'bomber') this.air.bomber.cd = 3.0;
      if (id === 'heli') this.air.heli.ang = 0;
      this.sfx.buy(); this.sfx.victory(); this.vibrate(60);
      if (this.ui.toast) this.ui.toast(def.name + ' filoya katıldı!', 'good');
      this.save();
      return true;
    }

    upgradeAir(id) {
      const a = this.state.air[id], def = Z.AIR[id];
      if (!a.owned || a.lv >= def.maxLv) return false;
      const cost = Z.airUpgradeCost(id, a.lv);
      if (!this.spend(cost)) { this.deny(); return false; }
      a.lv++;
      this.sfx.upgrade();
      if (this.ui.toast) this.ui.toast(def.name + ' güçlendirildi (Sv.' + a.lv + ')!', 'good');
      this.save();
      return true;
    }

    buyIAP(id) {
      const st = this.state;
      if (id === 'starter') {
        if (st.perms.starter) return false;
        st.perms.starter = true;
        st.weapons.pistol.owned = true; st.weapons.shotgun.owned = true;
        this.addCash(5000); st.gems += 25;
        if (st.equipped === 'fists') st.equipped = 'shotgun';
      } else if (id === 'vip') {
        if (st.perms.vip) return false;
        st.perms.vip = true;
      } else if (id === 'noads') {
        if (st.perms.noAds) return false;
        st.perms.noAds = true;
      } else {
        const item = Z.SHOP_ITEMS.filter(function (i) { return i.id === id; })[0];
        if (!item || !item.gems) return false;
        st.gems += item.gems;
      }
      this.sfx.victory();
      if (this.ui.toast) this.ui.toast('Satın alma tamamlandı (demo)!', 'good');
      this.save();
      return true;
    }

    exchangeGems() {
      if (this.state.gems < 10) { this.deny(); return false; }
      this.state.gems -= 10;
      const amount = Z.GEM_TO_CASH(this.state.day);
      this.addCash(amount);
      this.sfx.buy();
      if (this.ui.toast) this.ui.toast('10 💎 → ' + Z.fmtMoney(amount), 'good');
      this.save();
      return true;
    }

    grantAdReward(id) {
      this.state.adsSeen++;
      if (id === 'doubleWave') { this.trial.doubleWave = true; if (this.ui.toast) this.ui.toast('Sonraki günde 2x para aktif!', 'good'); }
      else if (id === 'minigun') { this.trial.minigun = 60; if (this.ui.toast) this.ui.toast('60 saniye Minigun denemesi!', 'good'); }
      else if (id === 'f16') {
        if (this.air.f16.state === 'parked' || this.air.f16.state === 'off') this.air.f16.cd = Math.min(this.air.f16.cd, 1.5);
        this.trial.f16 = 60;
        if (this.ui.toast) this.ui.toast('60 saniye F-16 desteği!', 'good');
      } else if (id === 'overdrive') { this.trial.overdrive = 60; if (this.ui.toast) this.ui.toast('Taretlere 60 saniye 2x ateş hızı!', 'good'); }
      this.sfx.victory();
      this.save();
    }

    /* ================= SİLAH DESENLERİ (TÜCCAR) ================= */
    weaponSkinUnlocked(id) {
      if (id === 'default') return true;
      return !!(this.state.weaponSkins && this.state.weaponSkins[id]);
    }
    buyWeaponSkin(id) {
      const def = Z.WEAPON_SKIN_BY_ID[id];
      if (!def || this.weaponSkinUnlocked(id)) return false;
      if (def.currency === 'gems') {
        if (this.state.gems < def.price) { this.sfx.denied(); if (this.ui.toast) this.ui.toast('Yeterli elmasın yok!', 'bad'); return false; }
        this.state.gems -= def.price;
      } else {
        if (!this.spend(def.price)) { this.deny(); return false; }
      }
      this.state.weaponSkins[id] = true;
      this.sfx.buy(); this.vibrate(30);
      if (this.ui.toast) this.ui.toast('🎨 ' + def.name + ' deseni açıldı!', 'good');
      this.save();
      return true;
    }
    equipWeaponSkin(id) {
      if (!Z.WEAPON_SKIN_BY_ID[id] || !this.weaponSkinUnlocked(id)) return false;
      this.state.equippedSkin = id;
      const p = this.player;
      if (p && p.weapon && p.weapon.group && p.weapon.group.parent) p.weapon.group.parent.remove(p.weapon.group);
      if (p) { p.weapon = null; p.weaponId = null; }
      this.sfx.click();
      this.save();
      return true;
    }

    /* ================= ZIRH SKİNLERİ (ANA MENÜ) ================= */
    armorUnlocked(id) {
      const def = Z.ARMOR_BY_ID[id];
      if (!def) return false;
      const u = def.unlock || { type: 'free' };
      if (u.type === 'free') return true;
      if (u.type === 'days') return (this.state.bestDay || 0) >= u.n;
      return !!(this.state.armorSkins && this.state.armorSkins[id]);
    }
    buyArmorSkin(id) {
      const def = Z.ARMOR_BY_ID[id];
      if (!def || this.armorUnlocked(id)) return false;
      const u = def.unlock || {};
      if (u.type === 'cash') {
        if (!this.spend(u.n)) { this.deny(); return false; }
      } else if (u.type === 'gems') {
        if (this.state.gems < u.n) { this.sfx.denied(); if (this.ui.toast) this.ui.toast('Yeterli elmasın yok!', 'bad'); return false; }
        this.state.gems -= u.n;
      } else return false;
      this.state.armorSkins[id] = true;
      this.sfx.buy(); this.vibrate(30);
      if (this.ui.toast) this.ui.toast('🛡️ ' + def.name + ' zırhı açıldı!', 'good');
      this.save();
      return true;
    }
    equipArmorSkin(id) {
      if (!Z.ARMOR_BY_ID[id] || !this.armorUnlocked(id)) return false;
      this.state.equippedArmor = id;
      this.rebuildPlayerModel();
      this.sfx.click();
      this.save();
      return true;
    }

    collectOffline() {
      if (!this.pendingOffline) return;
      const amt = this.pendingOffline.amount;
      this.addCash(amt);
      this.pendingOffline = null;
      this.sfx.buy(); this.sfx.victory();
      this.save();
    }

    /* ================= ZAMANLAYICILAR ================= */
    updateTimers(dt) {
      const tr = this.trial;
      if (tr.minigun > 0) tr.minigun = Math.max(0, tr.minigun - dt);
      if (tr.f16 > 0) tr.f16 = Math.max(0, tr.f16 - dt);
      if (tr.overdrive > 0) tr.overdrive = Math.max(0, tr.overdrive - dt);
      const p = this.player;
      if (p.invulnT > 0) p.invulnT -= dt;
      if (p.hurtFlashT > 0) p.hurtFlashT -= dt;
    }

    /* ================= OYUNCU (hareket + animasyon) ================= */
    updatePlayer(dt) {
      const p = this.player, m = p.model;
      if (p.dead) {
        p.deadT -= dt;
        const k = Math.min(1, (2.4 - p.deadT) / 0.4);
        m.group.rotation.z = k * 1.4;
        m.group.position.y = 0;
        if (p.deadT <= 0) { this.respawnPlayer(false); this.sfx.click(); }
        return;
      }
      // iyileşme
      if (p.hp < p.hpMax && this.time - p.lastHurtT > 4) p.hp = Math.min(p.hpMax, p.hp + 6 * dt);

      // hareket (kameranın baktığı yöne göre)
      const def = this.getBaseDef();
      let ix = this.input.mx, iz = this.input.mz;
      const il = Math.hypot(ix, iz);
      if (il > 1) { ix /= il; iz /= il; }
      p.moving = il > 0.08;
      const cy = this.camYaw;
      const scy = Math.sin(cy), ccy = Math.cos(cy);
      // sağ = (-cos, sin), ileri = (sin, cos)
      const wx = -ccy * ix - scy * iz;
      const wz = scy * ix - ccy * iz;
      if (p.moving) {
        p.pos.x += wx * p.speed * dt;
        p.pos.z += wz * p.speed * dt;
        // dünya sınırları
        p.pos.x = Z.clamp(p.pos.x, -26, 26);
        p.pos.z = Z.clamp(p.pos.z, -33.5, 10.5);
        // üs alanına giremez
        const hw = def.hw + 0.75, fz = def.frontZ - 0.75, bz = def.backZ + 0.75;
        if (Math.abs(p.pos.x) < hw && p.pos.z > fz && p.pos.z < bz) {
          const dFront = p.pos.z - fz, dBack = bz - p.pos.z, dLeft = p.pos.x + hw, dRight = hw - p.pos.x;
          const dMin = Math.min(dFront, dBack, dLeft, dRight);
          if (dMin === dFront) p.pos.z = fz;
          else if (dMin === dBack) p.pos.z = bz;
          else if (dMin === dLeft) p.pos.x = -hw;
          else p.pos.x = hw;
        }
      }

      this.updatePlayerCombat(dt);

      // yön (hedefe ya da harekete dön)
      const wId = this.effectiveWeaponId();
      const wdef = Z.WEAPON_BY_ID[wId];
      let faceX = 0, faceZ = 0, wantFace = false;
      if (p.target && (p.aimHold > 0 || p.swingT > 0)) {
        faceX = p.target.model.group.position.x - p.pos.x;
        faceZ = p.target.model.group.position.z - p.pos.z;
        wantFace = Math.hypot(faceX, faceZ) > 0.15;
      } else if (p.moving) { faceX = wx; faceZ = wz; wantFace = true; }
      if (wantFace) {
        const want = Math.atan2(faceX, faceZ);
        let d = want - p.rotY;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        p.rotY += d * Math.min(1, 14 * dt);
      }
      // FPS kamera yönü oyuncunun baktığı yöne yumuşakça döner
      {
        let dy = p.rotY - this.camYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        this.camYaw += dy * Math.min(1, 12 * dt);
      }

      // animasyon
      const speedFrac = p.moving ? 1 : 0;
      p.walkPhase += dt * (p.moving ? 11 : 3);
      const sw = Math.sin(p.walkPhase) * 0.75 * speedFrac;
      m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
      m.group.position.set(p.pos.x, Math.abs(Math.sin(p.walkPhase)) * 0.05 * speedFrac, p.pos.z);
      m.group.rotation.y = p.rotY;
      m.group.rotation.z = 0;
      // birinci şahıs: gövde görünmez, silah görünür kalır
      if (m.fpsHidden) for (let fi = 0; fi < m.fpsHidden.length; fi++) m.fpsHidden[fi].visible = false;
      m.group.visible = true;

      // kollar
      const isMelee = wdef.kind === 'melee';
      let targetArmRX;
      if (isMelee) {
        if (p.swingT > 0) {
          p.swingT -= dt;
          const prog = 1 - Math.max(0, p.swingT) / 0.26;
          targetArmRX = -0.3 - Math.sin(prog * Math.PI) * 2.3;
          p.armLX = -0.5 - Math.sin(prog * Math.PI) * 0.8;
        } else {
          targetArmRX = 0.12 + Math.sin(p.walkPhase) * 0.45 * speedFrac + (p.aimHold > 0 ? -0.5 : 0);
          p.armLX = -Math.sin(p.walkPhase) * 0.6 * speedFrac;
        }
      } else {
        p.armLX = -1.15 + Math.sin(p.walkPhase) * 0.08 * speedFrac; // sol kol destek
        if (p.aimHold > 0 && p.target) {
          const tz = p.target.model.group.position;
          const hd = Math.hypot(tz.x - p.pos.x, tz.z - p.pos.z);
          const ty = 1.15 * p.target.def.scale;
          targetArmRX = -Math.PI / 2 - Math.atan2(ty - 1.5, Math.max(0.5, hd));
        } else {
          targetArmRX = -0.92 + Math.sin(p.walkPhase) * 0.06 * speedFrac;
        }
        if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 7);
        targetArmRX -= p.recoil * 0.35;
      }
      p.armRX = Z.damp(p.armRX, targetArmRX, 22, dt);
      m.armR.rotation.x = p.armRX;
      m.armL.rotation.x = Z.damp(m.armL.rotation.x, p.armLX, 18, dt);
      // minigun namlu dönüşü
      if (p.weapon && p.weapon.spin && !isMelee) {
        const spinning = p.aimHold > 0 && p.fireCd > 0 ? 1 : (p.aimHold > 0 ? 1 : 0);
        p.weapon.spin.rotation.z += dt * 26 * (spinning ? 1 : 0) * (0.3 + Math.min(1, p.spinT / 0.7));
      }
      m.group.rotation.y = p.rotY; // (güncel)
    }

    effectiveWeaponId() {
      return this.trial.minigun > 0 ? 'minigun' : this.state.equipped;
    }

    equipVisual(wId) {
      const p = this.player;
      if (p.weaponId === wId) return;
      if (p.weapon && p.weapon.group.parent) p.weapon.group.parent.remove(p.weapon.group);
      const skinDef = Z.WEAPON_SKIN_BY_ID[this.state.equippedSkin] || (Z.WEAPON_SKIN_BY_ID && Z.WEAPON_SKIN_BY_ID.default);
      const wp = Z.Models.buildWeapon(wId, skinDef);
      wp.group.position.set(0, -0.8, 0.02);
      wp.group.rotation.x = Math.PI / 2;
      const big = wId === 'rocket' || wId === 'minigun' || wId === 'lmg';
      wp.group.scale.setScalar(big ? 0.92 : 1);
      p.model.armR.add(wp.group);
      p.weapon = wp; p.weaponId = wId;
    }

    /* ================= PARÇACIK, İZ, PATLAMA, YAZI ================= */
    addShake(mag) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeT = Math.max(this.shakeT, 0.28);
    }

    vibrate(ms) {
      if (!this.settings || this.settings.vibrate !== false) {
        const t = this.realTime;
        if (t - this._lastVib > 0.05 && navigator.vibrate) { this._lastVib = t; try { navigator.vibrate(ms); } catch (e) { /* yok */ } }
      }
    }

    screenFlash() {
      if (this.ui.flashScreen) this.ui.flashScreen();
    }

    spawnBurst(x, y, z, o) {
      o = o || {};
      const color = o.color !== undefined ? o.color : 0xffffff;
      const count = o.count || 6, size = o.size || 0.18, speed = o.speed !== undefined ? o.speed : 4;
      const cap = o.max || 240;
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= cap) break;
        let m = this.particlePool.pop();
        if (!m) m = new T.Mesh(new T.BoxGeometry(1, 1, 1), Z.Models.basic(0xffffff));
        m.material = Z.Models.basic(color);
        m.visible = true;
        this.scene.add(m);
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        const s = size * (0.6 + Math.random() * 0.7);
        m.position.set(x + (Math.random() - 0.5) * (o.spread || 0.3), y + (Math.random() - 0.5) * (o.yspread || 0.3), z + (Math.random() - 0.5) * (o.spread || 0.3));
        m.scale.setScalar(s);
        m.rotation.set(Math.random() * 3, Math.random() *3, Math.random() * 3);
        const life = (o.life || 0.55) * (0.6 + Math.random() * 0.6);
        this.particles.push({
          mesh: m, vx: Math.cos(a) * sp + (o.vx || 0), vy: (o.up !== undefined ? o.up : 2.5) * (0.5 + Math.random()) + (o.vy || 0),
          vz: Math.sin(a) * sp + (o.vz || 0), life: life, max: life, grav: o.grav !== undefined ? o.grav : 12, size: s, spin: (Math.random() - 0.5) * 9
        });
      }
    }

    updateParticles(dt) {
      const arr = this.particles;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.scene.remove(p.mesh); p.mesh.visible = false;
          this.particlePool.push(p.mesh);
          arr[i] = arr[arr.length - 1]; arr.pop();
          continue;
        }
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= p.grav * dt;
        if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy = -p.vy * 0.35; p.vx *= 0.6; p.vz *= 0.6; }
        p.mesh.rotation.x += p.spin * dt; p.mesh.rotation.y += p.spin * dt;
        const k = 0.25 + 0.75 * (p.life / p.max);
        p.mesh.scale.setScalar(p.size * k);
      }
    }

    spawnTracer(from, to, color, width, life) {
      if (this.tracers.length >= 56) return;
      let m = this.tracerPool.pop();
      if (!m) m = new T.Mesh(new T.BoxGeometry(1, 1, 1), Z.Models.basic(0xffffff));
      m.material = Z.Models.basic(color);
      m.visible = true;
      this.scene.add(m);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.lookAt(to);
      const len = Math.max(0.1, from.distanceTo(to));
      m.scale.set(width, width, len);
      this.tracers.push({ mesh: m, t: 0, life: life || 0.07, w: width });
    }

    updateTracers(dt) {
      const arr = this.tracers;
      for (let i = arr.length - 1; i >= 0; i--) {
        const tr = arr[i];
        tr.t += dt;
        if (tr.t >= tr.life) {
          this.scene.remove(tr.mesh); tr.mesh.visible = false;
          this.tracerPool.push(tr.mesh);
          arr[i] = arr[arr.length - 1]; arr.pop();
          continue;
        }
        const k = 1 - tr.t / tr.life;
        tr.mesh.scale.x = tr.w * (0.3 + 0.7 * k);
        tr.mesh.scale.y = tr.w * (0.3 + 0.7 * k);
      }
    }

    spawnExplosionVisual(x, y, z, r) {
      let e = this.explosionPool.pop();
      if (!e) {
        const mat = new T.MeshBasicMaterial({ color: 0xffa02b, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
        e = new T.Mesh(new T.SphereGeometry(1, 12, 8), mat);
      }
      e.material.opacity = 0.85;
      e.material.color.setHex(0xffa02b);
      e.visible = true;
      e.position.set(x, y, z);
      e.scale.setScalar(r * 0.25);
      this.scene.add(e);
      this.explosions.push({ mesh: e, t: 0, dur: 0.42, r: r });
    }

    updateExplosions(dt) {
      const arr = this.explosions;
      for (let i = arr.length - 1; i >= 0; i--) {
        const ex = arr[i];
        ex.t += dt;
        const p = ex.t / ex.dur;
        if (p >= 1) {
          this.scene.remove(ex.mesh); ex.mesh.visible = false;
          this.explosionPool.push(ex.mesh);
          arr[i] = arr[arr.length - 1]; arr.pop();
          continue;
        }
        const s = ex.r * (0.3 + 0.75 * Z.easeOutCubic(p));
        ex.mesh.scale.setScalar(s);
        ex.mesh.material.opacity = 0.8 * (1 - p) * (1 - p);
        ex.mesh.material.color.setHex(p < 0.35 ? 0xffe27a : 0xff7a1f);
      }
    }

    /* ---- ekran üstü uçan yazılar (DOM) ---- */
    floatText(x, y, z, text, cls) {
      if (!this.floatLayer) return;
      if (this.floats.length >= 30) return;
      let el = this.floatPool.pop();
      if (!el) { el = document.createElement('div'); this.floatLayer.appendChild(el); }
      el.textContent = text;
      el.className = 'float ' + (cls || '');
      el.style.display = 'block';
      el.style.opacity = '1';
      this.floats.push({ el: el, x: x, y: y, z: z, t: 0, life: cls === 'big' ? 1.6 : 0.85, rise: cls === 'big' ? 0.6 : 1.6, drift: (Math.random() - 0.5) * 0.8 });
    }

    updateFloats(dt) {
      const arr = this.floats, cam = this.camera, v = this.v1;
      const w = this.viewW || 800, h = this.viewH || 600;
      for (let i = arr.length - 1; i >= 0; i--) {
        const f = arr[i];
        f.t += dt;
        if (f.t >= f.life) {
          f.el.style.display = 'none';
          this.floatPool.push(f.el);
          arr[i] = arr[arr.length - 1]; arr.pop();
          continue;
        }
        const k = f.t / f.life;
        v.set(f.x + f.drift * k, f.y + f.rise * k, f.z).project(cam);
        const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
        const sc = f.el.className.indexOf('big') >= 0 ? (0.8 + Math.min(1, k * 4) * 0.35) : (1 - k * 0.25);
        f.el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-50%) scale(' + sc.toFixed(3) + ')';
        f.el.style.opacity = String(k > 0.65 ? (1 - (k - 0.65) / 0.35) : 1);
      }
    }

    /* ================= KAMERA ================= */
    updateCamera(dt) {
      const cam = this.camera;
      if (this.cinematic) {
        const c = this.cinematic;
        const k = Z.clamp(c.t / c.dur, 0, 1);
        const e = Z.easeInOut(k);
        const ang = -0.62 + e * 1.05;
        const R = 27 - Math.sin(k * Math.PI) * 2.5;
        const H = 15 - Math.sin(e * Math.PI) * 1.5;
        const cz = this.state.baseLevel >= 5 ? -2.5 : -1.5;
        cam.position.set(Math.sin(ang) * R, H, cz + Math.cos(ang) * R);
        cam.lookAt(0, 1.6, cz - 1.2);
        cam.rotation.order = 'XYZ';
        return;
      }
      const p = this.player;
      if (this.menuMode) {
        // ana menü: üssün önünde yavaş sinematik tur
        const t = this.realTime * 0.16;
        const R = 17.5 + Math.sin(t * 0.6) * 1.5;
        const ang = 0.5 + Math.sin(t) * 0.72;
        const def = this.getBaseDef();
        const cz = def.frontZ - 2.6;
        cam.rotation.order = 'XYZ';
        cam.position.set(Math.sin(ang) * R, 5.4 + Math.sin(t * 1.3) * 0.7, cz + Math.cos(ang) * R);
        cam.lookAt(0, 2.3, cz - 2.2);
        return;
      }
      // birinci şahıs (FPS) sabit göz hizası kamera
      const eyeY = 1.58;
      const bob = p.moving ? Math.sin(p.walkPhase * 2) * 0.032 : 0;
      const bobX = p.moving ? Math.cos(p.walkPhase) * 0.018 : 0;
      let shakeX = 0, shakeY = 0, shakeRoll = 0;
      if (this.shakeT > 0) {
        this.shakeT -= dt;
        const m = this.shakeMag * Math.min(1, this.shakeT / 0.25);
        shakeX = (Math.random() - 0.5) * m * 0.35;
        shakeY = (Math.random() - 0.5) * m * 0.3;
        shakeRoll = (Math.random() - 0.5) * m * 0.12;
        if (this.shakeT <= 0) this.shakeMag = 0;
      }
      const scy = Math.sin(this.camYaw), ccy = Math.cos(this.camYaw);
      cam.rotation.order = 'YXZ';
      cam.position.set(
        p.pos.x + scy * 0.02 + (-ccy) * bobX + shakeX,
        eyeY + bob + shakeY,
        p.pos.z + ccy * 0.02 + scy * bobX
      );
      const pitch = this.camPitch - (p.recoil || 0) * 0.035 + (this.shakeT > 0 ? this.shakeMag * 0.03 : 0);
      cam.rotation.set(pitch, this.camYaw + Math.PI, shakeRoll + (p.moving ? (p.input ? p.input.mx : 0) * -0.012 : 0));
    }

    /* ================= ANA DÖNGÜ ================= */
    loop(dt) {
      dt = Math.min(dt || 0.016, 0.05);
      this.realTime += dt;
      const active = !this.paused && !this.hiddenPaused && !this.menuMode;
      if (active) {
        this.time += dt;
        if (this.cinematic) {
          this.updateCinematic(dt);
        } else {
          this.updateTimers(dt);
          if (this.updateDays) this.updateDays(dt); else this.updateWaves(dt);
          this.updatePlayer(dt);
          this.updateZombies(dt);
          this.updateTurrets(dt);
          this.updateGuards(dt);
          this.updateAir(dt);
          this.updateCoins(dt);
          this.updateProjectiles(dt);
          this.updateBombs(dt);
          this._saveT += dt;
          if (this._saveT >= 6) { this._saveT = 0; this.save(); }
        }
        this.updateParticles(dt);
        this.updateTracers(dt);
        this.updateExplosions(dt);
        this.updateBaseAnim(dt);
        this.updateFloats(dt);
      }
      this.updateCamera(dt);
      if (this.ui && this.ui.frame) this.ui.frame(dt, this);
      this.renderer.render(this.scene, this.camera);
    }
  }

  Z.Game = Game;
})(window.ZBD);
