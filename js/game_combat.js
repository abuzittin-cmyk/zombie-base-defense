/* ============================================================
   OYUN SAVAŞ SİSTEMİ (game_combat.js)
   Dalgalar, zombiler, para/elmas düşüşleri, oyuncu ateşi, hasar
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const T = THREE;
  const G = Z.Game.prototype;

  /* ================= GÜNLER (eski dalga akışı) ================= */
  G.updateDays = function (dt) {
    if (this.cinematic) return;
    if (this.phase === 'intermission') {
      this.intermissionT -= dt;
      if (this.intermissionT <= 0) this.startDay();
      return;
    }
    if (this.phase !== 'wave') return;
    // doğuş kuyruğu
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        if (this.zombies.length < 34) {
          const typeId = this.spawnQueue.shift();
          this.spawnZombie(typeId);
          this.waveSpawned++;
          const iv = Z.clamp(1.0 - 0.015 * this.state.day, 0.42, 1.0);
          this.spawnTimer = iv * Z.rand(0.7, 1.25);
          if (this.spawnQueue.length === 0) this.spawnTimer = 0.5;
        } else {
          this.spawnTimer = 0.15;
        }
      }
    } else if (this.zombies.length === 0) {
      this.completeDay();
    }
  };
  G.updateWaves = G.updateDays;

  G.startDay = function () {
    const day = Math.max(0, this.state.day || 0) + 1;
    this.state.day = day;
    this.recordBestDay();
    this.phase = 'wave';
    this.spawnQueue = Z.dayComposition(day);
    this.waveTotal = this.spawnQueue.length;
    this.waveSpawned = 0;
    this.waveKills = 0;
    this.spawnTimer = 0.35;
    this.boss = null;
    this.sfx.waveStart();
    const isBoss = Z.bossDay(day);
    if (isBoss) this.sfx.alarm();
    if (this.ui.onDayStart) this.ui.onDayStart(day, isBoss);
    else if (this.ui.onWaveStart) this.ui.onWaveStart(day, isBoss);
    this.save();
  };
  G.startWave = G.startDay;

  G.skipIntermission = function () {
    if (this.phase !== 'intermission' || this.cinematic) return;
    this.intermissionT = 0;
    this.startDay();
  };

  G.completeDay = function () {
    const day = Math.max(1, this.state.day || 1);
    const doubled = this.trial.doubleWave;
    const bonus = Math.round(Z.dayBonus(day) * this.cashMult());
    this.addCash(bonus);
    this.state.daysCleared = (this.state.daysCleared || 0) + 1;
    if (this.state.bestDay < day) { this.state.bestDay = day; }
    if (this.ui && this.ui.onDayBest) this.ui.onDayBest(day);
    this.trial.doubleWave = false;
    // üs onarımı (+%20)
    const maxHp = this.baseHpMaxNow();
    const heal = Math.round(maxHp * 0.20);
    this.state.baseHp = Math.min(maxHp, this.state.baseHp + heal);
    this.phase = 'intermission';
    this.intermissionT = 8.0;
    this.boss = null;
    const def = this.getBaseDef();
    this.floatText(0, 5.2, def.frontZ + 2.2, '+$' + Z.fmtNum(bonus) + (doubled ? ' (2x!)' : ''), 'bonus');
    this.spawnBurst(0, 2.2, def.frontZ + 1.5, { color: 0x7dffb0, count: 18, speed: 5, size: 0.2, life: 0.8, up: 7 });
    this.sfx.victory();
    if (this.ui.onDayClear) this.ui.onDayClear(day, bonus, { destroyed: false, heal: heal, doubled: doubled });
    else if (this.ui.onWaveClear) this.ui.onWaveClear(day, bonus, { destroyed: false, heal: heal, doubled: doubled });
    // gün sonu liderlik tablosuna işle
    Z.leaderboardSubmit(this.playerName(), this.state.bestDay || day);
    this.save();
    const trader = Z.traderDay(day);
    if (trader) {
      if (this.ui.onTraderVisit) this.ui.onTraderVisit(day);
    } else if (!this.state.perms.noAds && this.state.daysCleared % 4 === 0 && this.ui.showInterstitial) {
      // geçiş reklamı (4 günde bir)
      const self = this;
      this.paused = true;
      this.ui.showInterstitial(function () { self.paused = false; });
    }
  };
  G.completeWave = G.completeDay;

  G.destroyBase = function () {
    const def = this.getBaseDef();
    const lost = Math.round(this.state.cash * 0.2);
    this.state.cash -= lost;
    this.sfx.alarm(); this.sfx.explosion(true);
    this.addShake(1.3); this.screenFlash();
    // büyük patlama görseli
    for (let i = 0; i < 4; i++) {
      const px = -def.hw * 0.6 + i * (def.hw * 0.4);
      this.spawnExplosionVisual(px, 2.2, def.frontZ + 1.2, 3.2 + Math.random() * 1.6);
      this.spawnBurst(px, 2.2, def.frontZ + 1.2, { color: i % 2 ? 0xff7a1f : 0xffd23f, count: 18, speed: 10, size: 0.34, life: 1.0, up: 10 });
    }
    // tüm zombileri yok et (para vermez)
    const list = this.zombies.slice();
    for (let i = 0; i < list.length; i++) this.removeZombie(list[i]);
    this.zombies = [];
    this.spawnQueue = [];
    this.boss = null;
    // üssü yeniden kur
    this.state.baseHp = this.baseHpMaxNow();
    this.phase = 'intermission';
    this.intermissionT = 9.0;
    if (this.ui.onDayClear) this.ui.onDayClear(this.state.day, 0, { destroyed: true, lost: lost });
    else if (this.ui.onWaveClear) this.ui.onWaveClear(this.state.day, 0, { destroyed: true, lost: lost });
    if (this.ui.toast) this.ui.toast('Üs yıkıldı! $' + Z.fmtNum(lost) + ' kaybettin.', 'bad');
    this.save();
  };

  /* ================= ZOMBİ SPAN & HEDEFLER ================= */
  G.spawnZombie = function (typeId) {
    const def = Z.ZOMBIE_TYPES[typeId];
    const day = Math.max(1, this.state.day || 1);
    const m = Z.Models.buildZombieModel(typeId);
    const x = Z.rand(-26, 26), z = Z.rand(-34, -27);
    m.group.position.set(x, -0.9, z);
    m.group.rotation.y = 0;
    m.bar.visible = false;
    this.scene.add(m.group);
    const hp = Z.ZOMBIE_BASE_HP * Z.zombieHpMult(day) * def.hpMult;
    const z2 = {
      id: ++this.zombieId, type: typeId, def: def, model: m,
      pos: m.group.position, hp: hp, hpMax: hp,
      speed: Z.rand(def.speed[0], def.speed[1]),
      dmg: def.dmg, atkInt: def.atkInt, atkCd: 0.5 + Math.random() * 0.6,
      radius: def.radius, dead: false,
      aggroT: 0, burnT: 0, burnDps: 0, burnAcc: 0, slowT: 0,
      barT: 0, walkPhase: Math.random() * 6, yaw: 0,
      spawnT: 0, baseScale: def.scale * 0.88, attacking: false, attackKind: 'base'
    };
    m.group.scale.setScalar(0.01);
    this.zombies.push(z2);
    if (typeId === 'boss') {
      this.boss = z2;
      this.sfx.bossRoar();
      this.addShake(0.45);
      z2.aggroT = 0;
      if (this.ui.onBossSpawn) this.ui.onBossSpawn(z2);
      this.floatText(x, 6.5, z, 'DEV ZOMBİ!', 'danger');
    }
    return z2;
  };

  G.removeZombie = function (z) {
    if (!z) return;
    z.dead = true;
    if (z.model && z.model.group.parent) z.model.group.parent.remove(z.model.group);
    const i = this.zombies.indexOf(z);
    if (i >= 0) this.zombies.splice(i, 1);
    if (this.boss === z) this.boss = null;
  };

  // En yakın (ya da alan silahı için en kalabalık) zombiyi bul
  G.pickTarget = function (x, z, range, opts) {
    opts = opts || {};
    let best = null, bestScore = -Infinity;
    const splash = opts.splash || 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const t = this.zombies[i];
      if (t.dead) continue;
      const dx = t.pos.x - x, dz = t.pos.z - z;
      const d = Math.sqrt(dx * dx + dz * dz) - t.radius * 0.5;
      if (d > range) continue;
      let score;
      if (splash > 0) {
        // küme yoğunluğu + yakınlık + boss önceliği
        let n = 0;
        for (let j = 0; j < this.zombies.length; j++) {
          const o = this.zombies[j];
          if (o.dead) continue;
          const ddx = o.pos.x - t.pos.x, ddz = o.pos.z - t.pos.z;
          if (ddx * ddx + ddz * ddz < splash * splash * 0.64) n++;
        }
        score = 1 + Math.min(n, 10) * 0.9 + (t.type === 'boss' ? 2.5 : 0) + (t.type === 'brute' ? 0.8 : 0) - d / range * 2.5;
      } else {
        score = -d + (t.type === 'boss' ? 0.6 : 0);
      }
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  };

  /* ================= ZOMBİ YAPAY ZEKÂSI ================= */
  G.updateZombies = function (dt) {
    const list = this.zombies, p = this.player, def = this.getBaseDef();
    if (list.length === 0) return;
    const pAlive = !p.dead;
    const outside = !(Math.abs(p.pos.x) < def.hw + 1.1 && p.pos.z > def.frontZ - 1.1 && p.pos.z < def.backZ + 1.1);
    const wallHw = def.hw - 0.25;
    const wallZ = def.frontZ - 0.55;
    for (let i = list.length - 1; i >= 0; i--) {
      const z = list[i];
      if (z.dead) continue;
      const m = z.model, pos = z.pos;
      // --- durum etkileri ---
      if (z.burnT > 0) {
        z.burnT -= dt;
        z.burnAcc += z.burnDps * dt;
        if (Math.random() < dt * 6) {
          this.spawnBurst(pos.x + Z.rand(-0.3, 0.3), 1.2 * z.def.scale, pos.z + Z.rand(-0.3, 0.3), { color: Math.random() < 0.5 ? 0xff8a1f : 0xffd23f, count: 1, speed: 0.6, size: 0.16, life: 0.4, up: 2.2, grav: -2 });
        }
        if (z.burnAcc >= 6) {
          const d = z.burnAcc; z.burnAcc = 0;
          this.damageZombie(z, d, { silent: true, aggro: 0, noAmmo: true });
          if (z.dead) continue;
        }
        if (z.burnT <= 0) { z.burnT = 0; z.burnDps = 0; }
      }
      if (z.barT > 0) { z.barT -= dt; if (z.barT <= 0) m.bar.visible = false; }
      // --- doğuş animasyonu ---
      if (z.spawnT < 0.45) {
        z.spawnT += dt;
        const k = Math.min(1, z.spawnT / 0.45);
        m.group.scale.setScalar(z.baseScale * (0.3 + 0.7 * Z.easeOutBack(k)));
        pos.y = -0.9 * (1 - Z.easeOutCubic(k));
      } else { pos.y = 0; m.group.scale.setScalar(z.baseScale); }

      // --- hedef seçimi ---
      const pdx = p.pos.x - pos.x, pdz = p.pos.z - pos.z;
      const dp = Math.sqrt(pdx * pdx + pdz * pdz);
      if (z.aggroT > 0) z.aggroT -= dt;
      const chase = pAlive && outside && (dp < 6.5 || z.aggroT > 0) && dp < 18;
      let tx, tz;
      if (chase) { tx = p.pos.x; tz = p.pos.z; }
      else {
        tx = Z.clamp(pos.x, -wallHw, wallHw);
        tz = wallZ - z.radius * 0.3;
      }
      const dx = tx - pos.x, dz = tz - pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      let attacking = false;
      const reach = chase ? (1.05 + z.radius * 0.9) : (0.3 + z.radius * 0.25);
      if (dist <= reach) attacking = true;

      if (z.spawnT >= 0.4) {
        if (attacking) {
          // saldırı
          z.atkCd -= dt;
          if (z.atkCd <= 0) {
            z.atkCd = z.atkInt;
            if (chase) {
              this.hurtPlayer(z.dmg);
            } else {
              this.damageBase(z.dmg);
              if (this.phase !== 'wave') break;
              const bx = Z.clamp(pos.x, -def.hw, def.hw);
              this.spawnBurst(bx, Z.rand(0.4, 1.4), def.frontZ - 0.1, { color: 0xffd23f, count: 3, speed: 2.5, size: 0.12, life: 0.35, up: 3 });
            }
          }
          // yön
          if (chase) z.yaw = Math.atan2(pdx, pdz);
          else z.yaw = Math.atan2(dx, dz);
        } else {
          // yürü
          const sp = z.speed * (z.slowT > 0 ? 0.55 : 1);
          if (z.slowT > 0) z.slowT -= dt;
          let step = sp * dt;
          if (step > dist) step = dist;
          if (dist > 0.0001) {
            pos.x += dx / dist * step;
            pos.z += dz / dist * step;
            z.yaw = Math.atan2(dx, dz);
          }
          z.walkPhase += dt * sp * 2.6;
        }
      }
      z.attacking = attacking;

      // --- animasyon ---
      const ph = z.walkPhase;
      if (attacking) {
        z.walkPhase += dt * 7;
        const sw = Math.sin(z.walkPhase);
        m.armL.rotation.x = -1.75 + sw * 0.65;
        m.armR.rotation.x = -1.75 - sw * 0.65;
        m.legL.rotation.x = sw * 0.18; m.legR.rotation.x = -sw * 0.18;
        pos.y = (z.spawnT >= 0.45 ? 1 : pos.y);
        if (z.spawnT >= 0.45) pos.y = 0;
      } else {
        const amp = z.type === 'boss' || z.type === 'brute' ? 0.55 : 0.7;
        const sw = Math.sin(ph) * amp;
        m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
        m.armL.rotation.x = -1.25 + Math.sin(ph * 0.5) * 0.14;
        m.armR.rotation.x = -1.15 - Math.sin(ph * 0.5) * 0.14;
        if (z.spawnT >= 0.45) pos.y = Math.abs(Math.sin(ph)) * 0.045;
      }
      // yumuşak dönüş
      let dyaw = z.yaw - m.group.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      m.group.rotation.y += dyaw * Math.min(1, 9 * dt);
      // can barı kameraya dönsün
      if (m.bar.visible) {
        m.bar.lookAt(this.camera.position);
        const frac = Z.clamp(z.hp / z.hpMax, 0, 1);
        m.barFg.scale.x = Math.max(0.001, frac);
        if (z.hp / z.hpMax > 0.5) m.barFg.material.color.setHex(z.type === 'boss' ? 0xff3b30 : 0x7dff5a);
        else if (z.hp / z.hpMax > 0.25) m.barFg.material.color.setHex(0xffb02e);
      }
    }

    // --- ayrışma (üst üste binmeyi önle) ---
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = (a.radius + b.radius) * 0.86;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d;
          const wa = a.type === 'boss' ? 0.08 : (b.type === 'boss' ? 0.92 : 0.5);
          const wb = 1 - wa;
          a.pos.x -= dx * push * wa; a.pos.z -= dz * push * wa;
          b.pos.x += dx * push * wb; b.pos.z += dz * push * wb;
        }
      }
    }
  };

  /* ================= HASAR & ÖLÜM ================= */
  G.damageZombie = function (z, dmg, opts) {
    if (!z || z.dead) return 0;
    opts = opts || {};
    if (dmg <= 0) return 0;
    z.hp -= dmg;
    if (!opts.silent) {
      z.aggroT = opts.aggro !== undefined ? opts.aggro : (this.player.dead ? 0 : 4);
      if (z.type === 'boss' || z.type === 'brute') { z.barT = 2.6; z.model.bar.visible = true; }
      if (opts.num) this.floatText(z.pos.x + Z.rand(-0.3, 0.3), 2.3 * z.def.scale, z.pos.z, Z.fmtShort(Math.round(dmg)), opts.big ? 'dmg big' : 'dmg');
    }
    if (z.hp <= 0) this.killZombie(z);
    return dmg;
  };

  G.killZombie = function (z) {
    if (!z || z.dead) return;
    const pos = z.pos;
    const cx = pos.x, cy = 1.1 * z.def.scale, cz = pos.z;
    const type = z.type;
    this.removeZombie(z);
    this.state.kills++;
    this.waveKills++;
    // para ödülü
    let drop = Z.zombieDrop(Math.max(1, this.state.day || 1), z.def.dropMult) * this.cashMult();
    drop = Math.round(drop);
    if (drop > 0) {
      const n = type === 'boss' ? 8 : (type === 'brute' ? 4 : (drop >= 45 ? 2 : 1));
      let each = Math.floor(drop / n), rem = drop - each * n;
      for (let i = 0; i < n; i++) {
        const v = each + (i === 0 ? rem : 0);
        if (v > 0) this.spawnCoin(cx, cy, cz, v);
      }
    }
    // elmas
    let gems = z.def.gems || 0;
    if (type === 'brute' && Math.random() < 0.25) gems += 1;
    else if ((type === 'walker' || type === 'runner') && Math.random() < 0.012) gems += 1;
    for (let i = 0; i < gems; i++) this.spawnGem(cx, cy + 0.2, cz);
    // görsel & ses
    const big = type === 'boss' || type === 'brute';
    this.spawnBurst(cx, cy, cz, { color: 0x7ec850, count: big ? 16 : 7, speed: big ? 6 : 3.5, size: big ? 0.24 : 0.16, life: 0.55, up: 4 });
    this.spawnBurst(cx, cy, cz, { color: 0x4a8a3a, count: big ? 8 : 3, speed: 3, size: 0.14, life: 0.5, up: 3 });
    this.sfx.zdie(big);
    if (type === 'boss') {
      this.addShake(0.9);
      this.sfx.bossRoar();
      this.spawnExplosionVisual(cx, cy + 0.6, cz, 3.4);
      this.floatText(cx, 6.2, cz, 'DEV ZOMBİ YENİLDİ!', 'big good');
      this.vibrate(120);
      if (this.ui.onBossDefeated) this.ui.onBossDefeated();
    } else if (type === 'brute') {
      this.addShake(0.3);
    }
  };

  G.damageArea = function (x, y, z, radius, dmg, opts) {
    opts = opts || {};
    const list = this.zombies.slice();
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.dead) continue;
      if (opts.exclude && opts.exclude === t) continue;
      const dx = t.pos.x - x, dz = t.pos.z - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d <= radius + t.radius * 0.6) {
        const fall = 1 - 0.5 * Z.clamp(d / radius, 0, 1);
        this.damageZombie(t, dmg * fall, { noAmmo: true, aggro: opts.aggro, num: opts.num, big: opts.big });
        if (opts.burn) this.applyBurn(t, opts.burn);
        hits++;
      }
    }
    return hits;
  };

  G.applyBurn = function (z, dps, dur) {
    if (!z || z.dead) return;
    z.burnT = Math.max(z.burnT, dur || 3);
    z.burnDps = Math.max(z.burnDps, dps);
  };

  // Mühimmat etkileri (oyuncu silahları + taretler)
  G.applyAmmoHit = function (target, dmg, fromX, fromZ, opts) {
    opts = opts || {};
    const ammo = this.state.activeAmmo;
    if (ammo === 'normal' || opts.noAmmo || !target || target.dead) return;
    const tx = target.pos.x, tz = target.pos.z;
    if (ammo === 'pierce' && !opts.noPierce) {
      // hedefin arkasındaki zombiyi bul
      let nx = tx - fromX, nz = tz - fromZ;
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      let best = null, bestProj = 9;
      for (let i = 0; i < this.zombies.length; i++) {
        const o = this.zombies[i];
        if (o.dead || o === target) continue;
        const vx = o.pos.x - tx, vz = o.pos.z - tz;
        const proj = vx * nx + vz * nz;
        if (proj < 0.3 || proj > bestProj) continue;
        const perp = Math.abs(vx * nz - vz * nx);
        if (perp < 0.95 + o.radius) { bestProj = proj; best = o; }
      }
      if (best) {
        const hx = tx, hy = 1.15 * target.def.scale, hz = tz;
        this.spawnTracer(this.v2.set(hx, hy, hz), this.v3.set(best.pos.x, 1.15 * best.def.scale, best.pos.z), 0xffc14d, 0.07, 0.09);
        this.damageZombie(best, dmg * 0.6, { noAmmo: true, noPierce: true, aggro: 2 });
        this.spawnBurst(best.pos.x, 1.15 * best.def.scale, best.pos.z, { color: 0xffc14d, count: 3, speed: 2, size: 0.12, life: 0.3, up: 2 });
      }
    } else if (ammo === 'explosive') {
      this.damageArea(tx, 1, tz, 2.6, dmg * 0.4, { noAmmo: true, exclude: target, aggro: 2 });
      this.spawnBurst(tx, 1.0 * target.def.scale, tz, { color: 0xff9a2e, count: 5, speed: 3.2, size: 0.16, life: 0.35, up: 3 });
    } else if (ammo === 'flame') {
      this.applyBurn(target, dmg * 0.35, 3);
    }
  };

  G.hurtPlayer = function (dmg) {
    const p = this.player;
    if (p.dead || p.invulnT > 0 || this.cinematic) return;
    p.hp -= dmg;
    p.lastHurtT = this.time;
    p.hurtFlashT = 0.35;
    p.invulnT = Math.max(p.invulnT, 0.18);
    this.sfx.hurt();
    this.vibrate(35);
    this.addShake(0.22);
    if (this.ui.hurtVignette) this.ui.hurtVignette();
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; p.deadT = 2.4;
      this.sfx.denied();
      this.sfx.zdie(true);
      this.floatText(p.pos.x, 2.6, p.pos.z, 'NAKAVT!', 'danger');
      if (this.ui.toast) this.ui.toast('Nakavt oldun! Kısa süre sonra döneceksin.', 'bad');
    }
  };

  G.damageBase = function (dmg) {
    if (this.phase !== 'wave') return;
    const maxHp = this.baseHpMaxNow();
    this.state.baseHp -= dmg;
    this.sfx.baseHit();
    if (this.ui.onBaseHit) this.ui.onBaseHit();
    this.addShake(Math.min(0.3, 0.06 + dmg / 180));
    if (this.state.baseHp <= 0) {
      this.state.baseHp = 0;
      this.destroyBase();
    }
  };

  /* ================= PARA & ELMAS ================= */
  G.makeCoinMesh = function () {
    const g = new T.Group();
    const m = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 0.06, 10), Z.Models.basic(0xffc928));
    m.rotation.x = Math.PI / 2;
    g.add(m);
    const m2 = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.075, 8), Z.Models.basic(0xfff1a8));
    m2.rotation.x = Math.PI / 2;
    g.add(m2);
    return g;
  };

  G.spawnCoin = function (x, y, z, value) {
    if (this.coins.length >= 110) {
      // çok fazla para varsa en eskisini doğrudan topla
      const old = this.coins.shift();
      this.scene.remove(old.mesh); this.coinPool.push(old.mesh);
      this.addCash(value);
      return;
    }
    let mesh = this.coinPool.pop();
    if (!mesh) mesh = this.makeCoinMesh();
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(1);
    this.scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = Z.rand(1.6, 4.2);
    this.coins.push({
      mesh: mesh, value: value, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: Z.rand(4.5, 7.5),
      age: 0, homing: false, speed: 0, spin: Math.random() * 6, phase: 0.34 + Math.random() * 0.1
    });
  };

  G.spawnGem = function (x, y, z) {
    let mesh = this.gemPool.pop();
    if (!mesh) {
      mesh = new T.Mesh(new T.OctahedronGeometry(0.3, 0), new T.MeshLambertMaterial({ color: 0x5fe6ff, emissive: 0x1c7d96 }));
    }
    mesh.position.set(x, y + 0.4, z);
    mesh.scale.setScalar(1);
    this.scene.add(mesh);
    const a = Math.random() * Math.PI * 2, sp = Z.rand(1.4, 3.2);
    this.gems.push({
      mesh: mesh, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: Z.rand(6, 8.5),
      age: 0, homing: false, speed: 0, phase: 0.5 + Math.random() * 0.15
    });
  };

  G.updateCoins = function (dt) {
    const p = this.player;
    const gx = p.pos.x, gy = 1.15, gz = p.pos.z;
    // paralar
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i], mp = c.mesh.position;
      c.age += dt;
      let remove = false;
      if (!c.homing) {
        mp.x += c.vx * dt; mp.z += c.vz * dt; mp.y += c.vy * dt;
        c.vy -= 17 * dt;
        if (mp.y < 0.25) { mp.y = 0.25; c.vy = Math.abs(c.vy) * 0.42; c.vx *= 0.65; c.vz *= 0.65; }
        c.mesh.rotation.y += dt * 7;
        if (c.age >= c.phase) c.homing = true;
      } else {
        c.speed = Math.min(34, c.speed + 70 * dt);
        const dx = gx - mp.x, dy = gy - mp.y, dz = gz - mp.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 0.6 || c.age > 9) remove = true;
        else {
          const step = Math.min(dist, c.speed * dt);
          mp.x += dx / dist * step; mp.y += dy / dist * step; mp.z += dz / dist * step;
        }
        c.mesh.rotation.y += dt * 16;
      }
      if (remove) {
        this.addCash(c.value);
        this.floatText(p.pos.x + Z.rand(-0.4, 0.4), 2.4, p.pos.z, '+$' + Z.fmtNum(c.value), 'coin');
        this.sfx.coin();
        this.scene.remove(c.mesh); this.coinPool.push(c.mesh);
        this.coins.splice(i, 1);
      }
    }
    // elmaslar
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i], mp = g.mesh.position;
      g.age += dt;
      let remove = false;
      if (!g.homing) {
        mp.x += g.vx * dt; mp.z += g.vz * dt; mp.y += g.vy * dt;
        g.vy -= 17 * dt;
        if (mp.y < 0.35) { mp.y = 0.35; g.vy = Math.abs(g.vy) * 0.45; g.vx *= 0.65; g.vz *= 0.65; }
        g.mesh.rotation.y += dt * 4;
        if (g.age >= g.phase) g.homing = true;
      } else {
        g.speed = Math.min(30, g.speed + 62 * dt);
        const dx = gx - mp.x, dy = gy - mp.y, dz = gz - mp.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 0.7 || g.age > 10) remove = true;
        else {
          const step = Math.min(dist, g.speed * dt);
          mp.x += dx / dist * step; mp.y += dy / dist * step; mp.z += dz / dist * step;
        }
        g.mesh.rotation.y += dt * 8;
      }
      if (remove) {
        this.state.gems += 1;
        this.floatText(p.pos.x + Z.rand(-0.4, 0.4), 2.8, p.pos.z, '+1 💎', 'gem');
        this.sfx.gem();
        if (this.ui.onGems) this.ui.onGems(1);
        this.scene.remove(g.mesh); this.gemPool.push(g.mesh);
        this.gems.splice(i, 1);
      }
    }
  };

  /* ================= OYUNCU SİLAH ATEŞİ ================= */
  G.updatePlayerCombat = function (dt) {
    const p = this.player;
    const wId = this.effectiveWeaponId();
    this.equipVisual(wId);
    const wdef = Z.WEAPON_BY_ID[wId];
    const isMelee = wdef.kind === 'melee';
    let stats;
    if (this.trial.minigun > 0) {
      // deneme süresi: güne göre güçlenen bedava minigun
      const d = Math.max(1, this.state.day || 1);
      stats = Z.weaponStats('minigun', {
        dmgLv: Math.min(10, 1 + Math.floor(d / 2)),
        magLv: Math.min(10, Math.floor(d / 4)), relLv: 4
      });
    } else {
      stats = Z.weaponStats(wId, this.state.weapons[wId]);
    }
    // şarjör takibi
    if (p.magId !== wId || p.magMax !== stats.mag) {
      p.magId = wId; p.magMax = stats.mag; p.magLeft = stats.mag; p.reloading = false; p.reloadT = 0;
    }
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.reloading) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) { p.reloading = false; p.magLeft = stats.mag; p.fireCd = Math.min(p.fireCd, 0); }
    }
    if (p.dead) { p.target = null; return; }

    // hedef
    const range = stats.range + (isMelee ? 0.8 : 1.2);
    const oldTarget = p.target;
    const tgt = this.pickTarget(p.pos.x, p.pos.z, range, { splash: wdef.kind === 'rocket' ? wdef.splash : (wdef.kind === 'flame' ? 2.5 : 0) });
    p.target = tgt;
    if (tgt) p.aimHold = 0.16; else p.aimHold = Math.max(0, p.aimHold - dt);
    if (tgt !== oldTarget) p.spinT = 0;

    const wantFire = (this.autoFire || this.input.firing) && tgt && !this.cinematic;

    if (isMelee) {
      if (wantFire && p.fireCd <= 0 && p.swingT <= 0) {
        p.swingT = 0.26;
        p.fireCd = 1 / stats.rate;
        this.sfx.melee();
        // hedefe vur
        const t = p.target;
        if (t && !t.dead) {
          const ty = 1.15 * t.def.scale;
          this.damageZombie(t, stats.dmg, { num: true });
          // yanındaki zombilere %50 yayılma
          const list = this.zombies.slice();
          for (let i = 0; i < list.length; i++) {
            const o = list[i];
            if (o.dead || o === t) continue;
            if (Z.dist2D(o.pos.x, o.pos.z, t.pos.x, t.pos.z) < 2.0 + o.radius) {
              this.damageZombie(o, stats.dmg * 0.5, { aggro: 4 });
            }
          }
          this.spawnBurst(t.pos.x, ty, t.pos.z, { color: 0xffffff, count: 5, speed: 3.2, size: 0.14, life: 0.3, up: 2.5 });
          this.sfx.hit();
          this.vibrate(14);
        }
      }
      return;
    }

    // ateşli silahlar
    if (p.reloading) { p.spinT = Math.max(0, p.spinT - dt * 2); return; }
    if (!wantFire) { p.spinT = Math.max(0, p.spinT - dt * 2.2); return; }
    if (p.magLeft <= 0) {
      p.reloading = true; p.reloadT = stats.reload;
      if (this.ui.onPlayerReload) this.ui.onPlayerReload(stats.reload);
      return;
    }
    if (wdef.spinup) p.spinT = Math.min(wdef.spinup, p.spinT + dt);
    const rateMult = wdef.spinup ? (0.4 + 0.6 * Math.min(1, p.spinT / wdef.spinup)) : 1;
    if (p.fireCd <= 0) {
      p.fireCd = 1 / (stats.rate * rateMult);
      this.fireShot(wId, wdef, stats);
      p.magLeft--;
      if (p.magLeft <= 0) {
        p.reloading = true;
        p.reloadT = stats.reload;
        if (this.ui.onPlayerReload) this.ui.onPlayerReload(stats.reload);
      }
    }
  };

  G.fireShot = function (wId, wdef, stats) {
    const p = this.player, t = p.target;
    if (!t || t.dead) return;
    p.recoil = 1;
    const mpos = this.v2;
    p.weapon.muzzle.getWorldPosition(mpos);
    const tx = t.pos.x, ty = t.pos.y + 1.15 * t.def.scale, tz = t.pos.z;
    const kind = wdef.kind;

    if (kind === 'flame') {
      this.sfx.flame();
      p.recoil = 0.3;
      const mx = tx - p.pos.x, mz = tz - p.pos.z;
      const ml = Math.hypot(mx, mz) || 1;
      const nx = mx / ml, nz = mz / ml;
      // alev bulutu
      const fx = mpos.x + nx * (ml * 0.55), fy = 1.2, fz = mpos.z + nz * (ml * 0.55);
      this.spawnBurst(fx, fy, fz, { color: Math.random() < 0.5 ? 0xff8a1f : 0xffc23a, count: 3, speed: 2.2, size: 0.34, life: 0.34, up: 2.4, grav: -3, spread: 0.9, vy: 0.5, vz: nz * 5, vx: nx * 5 });
      // hedef ve yakındaki zombiler
      this.damageZombie(t, stats.dmg, { aggro: 4, noAmmo: true });
      this.applyBurn(t, stats.dmg * 0.5, 3);
      const list = this.zombies.slice();
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (o.dead || o === t) continue;
        const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
        const proj = dx * nx + dz * nz;
        if (proj < 0 || proj > stats.range + 1) continue;
        const perp = Math.abs(dx * nz - dz * nx);
        if (perp < 1.35 + o.radius) {
          this.damageZombie(o, stats.dmg * 0.55, { aggro: 4, noAmmo: true });
          this.applyBurn(o, stats.dmg * 0.4, 3);
        }
      }
      return;
    }

    if (kind === 'rocket') {
      this.sfx.rocket();
      this.addShake(0.22);
      this.vibrate(30);
      this.spawnBurst(mpos.x, mpos.y, mpos.z, { color: 0xffb347, count: 8, speed: 3, size: 0.2, life: 0.3, up: 2 });
      this.spawnRocketProjectile(mpos.x, mpos.y, mpos.z, t, stats.dmg, wdef.splash, 'rocket');
      return;
    }

    // --- makineli / tabanca / pompalı ---
    const s = wdef.id;
    if (s === 'shotgun') { this.sfx.shotgun(); this.addShake(0.2); this.vibrate(25); }
    else if (s === 'smg') this.sfx.smg();
    else if (s === 'minigun') { this.sfx.minigun(); this.addShake(0.05); }
    else if (s === 'pistol') this.sfx.pistol();
    else this.sfx.rifle();
    this.vibrate(s === 'shotgun' || s === 'rocket' ? 26 : 8);

    // nişan noktası (hafif rastgele sapma)
    const sp = wdef.spread || 0.03;
    const hx = tx + Z.rand(-1, 1) * sp * 3.5, hz = tz + Z.rand(-1, 1) * sp * 3.5;
    const hy = Math.max(0.4, ty + Z.rand(-1, 1) * sp * 4.5);
    const pellets = wdef.pellets || 1;
    if (pellets > 1) {
      // pompalı: saçmaları çevredeki zombilere dağıt
      const others = [];
      for (let i = 0; i < this.zombies.length; i++) {
        const o = this.zombies[i];
        if (o.dead) continue;
        const d = Z.dist2D(o.pos.x, o.pos.z, tx, tz);
        if (d < 4.5) {
          const ddx = o.pos.x - p.pos.x, ddz = o.pos.z - p.pos.z;
          if (ddx * (tx - p.pos.x) + ddz * (tz - p.pos.z) > 0) others.push(o);
        }
      }
      for (let i = 0; i < pellets; i++) {
        // ilk yarı hedefe, kalanı rastgele yakın zombilere
        let tgt = t;
        if (i >= Math.ceil(pellets * 0.5) && others.length) tgt = others[Math.floor(Math.random() * others.length)];
        if (tgt.dead) tgt = t;
        if (tgt.dead) tgt = null;
        if (!tgt) continue;
        const gx = tgt.pos.x + Z.rand(-0.35, 0.35), gz = tgt.pos.z + Z.rand(-0.35, 0.35), gy2 = 1.15 * tgt.def.scale + Z.rand(-0.3, 0.4);
        if (i < 4) this.spawnTracer(mpos, this.v3.set(gx, gy2, gz), 0xfff0a0, 0.055, 0.07);
        const dealt = this.damageZombie(tgt, stats.dmg, { aggro: 4 });
        this.applyAmmoHit(tgt, stats.dmg, mpos.x, mpos.z, { noPierce: true });
        if (dealt > 0) this.spawnBurst(gx, gy2, gz, { color: 0x9be26a, count: 2, speed: 2.4, size: 0.1, life: 0.28, up: 2 });
      }
    } else {
      this.spawnTracer(mpos, this.v3.set(hx, hy, hz), s === 'minigun' ? 0xffd27a : 0xfff2a8, s === 'minigun' ? 0.07 : 0.065, 0.065);
      this.damageZombie(t, stats.dmg, { aggro: 4 });
      this.applyAmmoHit(t, stats.dmg, mpos.x, mpos.z, {});
      this.spawnBurst(hx, hy, hz, { color: this.state.activeAmmo === 'flame' ? 0xff9a2e : 0x9be26a, count: 2, speed: 2.4, size: 0.11, life: 0.28, up: 2 });
    }
    // namlu alevi
    if (Math.random() < 0.6) this.spawnBurst(mpos.x, mpos.y, mpos.z, { color: 0xffd23f, count: 1, speed: 0.8, size: 0.16, life: 0.09, up: 0.6, grav: 0 });
  };
})(window.ZBD);
