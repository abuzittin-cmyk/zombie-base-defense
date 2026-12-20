/* ============================================================
   OYUN HAVA & SAVUNMA SİSTEMİ (game_air.js)
   Taretler, bekçi askerler, helikopter, F-16, bombardıman uçağı,
   roket/mermi/havan mermileri ve bombalar
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const T = THREE;
  const G = Z.Game.prototype;

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /* ================= ORTAK: PATLAMA ================= */
  G.explode = function (x, y, z, radius, dmg, opts) {
    opts = opts || {};
    const big = !!opts.big;
    this.spawnExplosionVisual(x, y + 0.5, z, radius * 0.72 + 0.7);
    this.spawnBurst(x, y + 0.3, z, { color: 0xffb02e, count: big ? 20 : 12, speed: radius * 1.8, size: big ? 0.34 : 0.28, life: 0.6, up: 5 });
    this.spawnBurst(x, y + 0.3, z, { color: 0x555a5e, count: 7, speed: radius * 0.9, size: 0.38, life: 0.85, up: 7, grav: 4 });
    let hits = 0;
    if (dmg > 0) {
      hits = this.damageArea(x, y, z, radius, dmg, { noAmmo: true, aggro: 3, burn: opts.burn ? dmg * 0.12 : 0 });
    }
    this.sfx.explosion(big);
    this.addShake(opts.shake !== undefined ? opts.shake : Math.min(0.6, radius * 0.07));
    this.vibrate(big ? 70 : 28);
    return hits;
  };

  G.airOrdnanceMult = function () {
    return 1 + 0.12 * Math.max(0, (this.state.day || 1) - 12);
  };

  /* ================= TARETLER ================= */
  G.updateTurrets = function (dt) {
    const list = this.turretRuntimes;
    if (!list.length) return;
    const tmp = this._tv1 || (this._tv1 = new T.Vector3());
    const od = this.trial.overdrive > 0 ? 2 : 1;
    for (let i = 0; i < list.length; i++) {
      const rt = list[i];
      const st = this.state.turrets[i];
      if (!st) continue;
      const def = Z.TURRET_TYPES[st.type];
      const stats = Z.turretStats(st.type, st.lv);
      // doğuş / yükseltme animasyonu
      if (rt.pop < 1) {
        rt.pop = Math.min(1, rt.pop + dt * 3.2);
        rt.group.scale.setScalar(Math.max(0.01, Z.easeOutBack(rt.pop)));
      }
      if (rt.baseRX === undefined) { rt.baseRX = rt.pivot.rotation.x; rt.pitchRX = rt.baseRX; }
      if (rt.kickT > 0) rt.kickT -= dt;
      if (rt.cd > 0) rt.cd -= dt;
      // hedef
      const t = this.pickTarget(rt.pos.x, rt.pos.z, stats.range, { splash: def.splash || 0 });
      const isMortar = st.type === 'mortar';
      if (t) {
        const dx = t.pos.x - rt.pos.x, dz = t.pos.z - rt.pos.z;
        const hd = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        rt.yaw += wrapAngle(yaw - rt.yaw) * Math.min(1, 12 * dt);
        rt.head.rotation.y = rt.yaw;
        if (!isMortar) {
          const ty = t.pos.y + 1.15 * t.def.scale;
          const elev = Math.atan2(ty - (rt.pos.y + 1.05), Math.max(0.5, hd));
          const targetRX = rt.baseRX - Z.clamp(elev, -0.45, 0.8);
          rt.pitchRX = Z.damp(rt.pitchRX, targetRX, 14, dt);
          rt.pivot.rotation.x = rt.pitchRX;
        } else {
          // havan: sabit açı + tepme
          const kick = rt.kickT > 0 ? Math.sin(rt.kickT / 0.25 * Math.PI) * 0.22 : 0;
          rt.pivot.rotation.x = rt.baseRX + kick;
        }
        // ateş
        if (rt.cd <= 0) {
          rt.cd = 1 / (stats.rate * od) + Math.random() * 0.04;
          rt.head.updateWorldMatrix(true, true);
          rt.muzzle.getWorldPosition(tmp);
          const mx = tmp.x, my = tmp.y, mz = tmp.z;
          const dmg = stats.dmg;
          if (st.type === 'mg') {
            const hx = t.pos.x + Z.rand(-0.18, 0.18), hz = t.pos.z + Z.rand(-0.18, 0.18), hy = t.pos.y + 1.15 * t.def.scale + Z.rand(-0.15, 0.2);
            const from = this._tv2 || (this._tv2 = new T.Vector3());
            from.set(mx, my, mz);
            this.spawnTracer(from, this._tv3 ? this._tv3.set(hx, hy, hz) : (this._tv3 = new T.Vector3()).set(hx, hy, hz), 0xffe27a, 0.06, 0.07);
            this.damageZombie(t, dmg, { noAmmo: true });
            this.applyAmmoHit(t, dmg, rt.pos.x, rt.pos.z, {});
            if (Math.random() < 0.5) this.spawnBurst(hx, hy, hz, { color: 0x9be26a, count: 1, speed: 2, size: 0.1, life: 0.22, up: 1.5 });
            if (Math.random() < 0.3) this.sfx.smg();
          } else if (st.type === 'laser') {
            const from = this._tv2 || (this._tv2 = new T.Vector3());
            const to = this._tv3 || (this._tv3 = new T.Vector3());
            from.set(mx, my, mz);
            to.set(t.pos.x, t.pos.y + 1.15 * t.def.scale, t.pos.z);
            this.spawnTracer(from, to, 0x7fe8ff, 0.16, 0.13);
            this.spawnTracer(from, to, 0xffffff, 0.06, 0.16);
            this.spawnBurst(to.x, to.y, to.z, { color: 0x7fe8ff, count: 5, speed: 3.4, size: 0.16, life: 0.3, up: 2 });
            this.damageZombie(t, dmg, { noAmmo: true });
            this.applyAmmoHit(t, dmg, rt.pos.x, rt.pos.z, {});
            this.sfx.laser();
          } else if (st.type === 'mortar') {
            rt.kickT = 0.25;
            this.spawnMortarShell(mx, my, mz, t.pos.x, t.pos.z, dmg, stats.splash);
            this.sfx.build();
            this.spawnBurst(mx, my, mz, { color: 0xdddddd, count: 5, speed: 2, size: 0.24, life: 0.45, up: 2.5, grav: -1 });
          } else if (st.type === 'missile') {
            rt.kickT = 0.25;
            const from = this._tv2 || (this._tv2 = new T.Vector3());
            from.set(mx, my, mz);
            this.spawnRocketProjectile(mx, my, mz, t, dmg, stats.splash, 'missile');
            this.spawnBurst(mx, my, mz, { color: 0xdddddd, count: 5, speed: 2.2, size: 0.26, life: 0.5, up: 2, grav: -1 });
            this.sfx.rocket();
            this.addShake(0.08);
          }
        }
      } else {
        // hedef yok: yavaşça ön tarafa dön
        rt.yaw += wrapAngle(0 - rt.yaw) * Math.min(1, 1.5 * dt);
        rt.head.rotation.y = rt.yaw;
        if (!isMortar) { rt.pitchRX = Z.damp(rt.pitchRX, rt.baseRX, 6, dt); rt.pivot.rotation.x = rt.pitchRX; }
        else { const kick = rt.kickT > 0 ? Math.sin(rt.kickT / 0.25 * Math.PI) * 0.22 : 0; rt.pivot.rotation.x = rt.baseRX + kick; }
      }
    }
  };

  /* ================= BEKÇİ ASKERLER ================= */
  G.updateGuards = function (dt) {
    const list = this.guardRuntimes;
    if (!list.length) return;
    const stats = Z.guardStats(this.state.guardLv);
    const tmp = this._tv1 || (this._tv1 = new T.Vector3());
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (g.pop < 1) {
        g.pop = Math.min(1, g.pop + dt * 3.4);
        g.group.scale.setScalar(0.88 * Math.max(0.01, Z.easeOutBack(g.pop)));
      }
      if (g.cd > 0) g.cd -= dt;
      const px = g.post[0], py = g.post[1], pz = g.post[2];
      const t = this.pickTarget(px, pz, stats.range, {});
      const m = g.model;
      if (t) {
        const dx = t.pos.x - px, dz = t.pos.z - pz;
        const hd = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        g.yaw += wrapAngle(yaw - g.yaw) * Math.min(1, 9 * dt);
        g.group.rotation.y = g.yaw;
        const elev = Math.atan2((t.pos.y + 1.15 * t.def.scale) - (py + 1.5), Math.max(0.5, hd));
        g.aim = Z.damp(g.aim || 0, 1, 10, dt);
        m.armR.rotation.x = Z.lerp(m.armR.rotation.x, -Math.PI / 2 - Z.clamp(elev, -0.5, 0.8), Math.min(1, 12 * dt));
        m.armL.rotation.x = Z.lerp(m.armL.rotation.x, -1.15, Math.min(1, 10 * dt));
        if (g.cd <= 0) {
          g.cd = 1 / stats.rate + Math.random() * 0.05;
          g.group.updateWorldMatrix(true, true);
          m.muzzle.getWorldPosition(tmp);
          const from = this._tv2 || (this._tv2 = new T.Vector3());
          from.set(tmp.x, tmp.y, tmp.z);
          const to = this._tv3 || (this._tv3 = new T.Vector3());
          to.set(t.pos.x + Z.rand(-0.2, 0.2), t.pos.y + 1.15 * t.def.scale + Z.rand(-0.2, 0.2), t.pos.z + Z.rand(-0.2, 0.2));
          this.spawnTracer(from, to, 0xffc46a, 0.055, 0.06);
          this.spawnBurst(tmp.x, tmp.y, tmp.z, { color: 0xffd23f, count: 1, speed: 0.6, size: 0.16, life: 0.08, up: 0.3, grav: 0 });
          this.damageZombie(t, stats.dmg, { noAmmo: true });
          this.applyAmmoHit(t, stats.dmg, px, pz, { noPierce: true });
          if (Math.random() < 0.4) this.sfx.smg();
        }
      } else {
        g.yaw += wrapAngle(Math.PI - g.yaw) * Math.min(1, 2 * dt);
        g.group.rotation.y = g.yaw;
        g.aim = Z.damp(g.aim || 0, 0, 6, dt);
        m.armR.rotation.x = Z.lerp(m.armR.rotation.x, -0.9, Math.min(1, 6 * dt));
        m.armL.rotation.x = Z.lerp(m.armL.rotation.x, 0.05, Math.min(1, 6 * dt));
      }
      // hafif nefes / sallanma
      m.group.position.y = py + Math.sin(this.realTime * 2 + i * 1.3) * 0.015;
    }
  };

  /* ================= MERMİLER & BOMBALAR ================= */
  G.makeRocketMesh = function (kind) {
    const g = new T.Group();
    const M = Z.Models;
    if (kind === 'mortar') {
      const b = M.S(0.2, 0x2c332c, { seg: 10, seg2: 8 });
      g.add(b);
      g.add(M.cylZ(0.07, 0.07, 0.18, 6, 0x8a9298, { z: 0.16 }));
    } else {
      const big = kind === 'missile';
      const body = M.cylZ(0.085, 0.085, 0.56, 6, big ? 0xd9dde0 : 0xeef1f4, { z: 0 });
      const nose = M.Cone(0.105, 0.26, 6, big ? 0xff7a1f : 0xd93a3a, { z: 0.4, rx: Math.PI / 2 });
      g.add(body, nose);
      g.add(M.B(0.34, 0.04, 0.14, 0x9aa3ab, { z: -0.25, studs: false }));
      g.add(M.B(0.04, 0.34, 0.14, 0x9aa3ab, { z: -0.25, studs: false }));
      if (big) g.scale.setScalar(1.45);
    }
    g.traverse(function (o) { if (o.isMesh) o.userData.noAnim = true; });
    return g;
  };

  G.spawnRocketProjectile = function (x, y, z, target, dmg, splash, kind) {
    if (!this.rocketPool) this.rocketPool = [];
    let mesh = this.rocketPool.pop();
    if (!mesh) mesh = this.makeRocketMesh('rocket');
    if (kind === 'missile' && mesh.userData.kind !== 'missile') { mesh.scale.setScalar(1.45); mesh.userData.kind = 'missile'; }
    else if (kind !== 'missile' && mesh.userData.kind !== 'rocket') { mesh.scale.setScalar(1); mesh.userData.kind = 'rocket'; }
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    let tx = x, tz = z - 10, ty = 1;
    if (target && !target.dead) { tx = target.pos.x; tz = target.pos.z; ty = 1.1 * target.def.scale; }
    const dx = tx - x, dy = ty - y, dz = tz - z;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const speed = kind === 'missile' ? 24 : 30;
    this.projectiles.push({
      kind: kind, mesh: mesh, target: target, dmg: dmg, splash: splash,
      vx: dx / l * speed, vy: dy / l * speed, vz: dz / l * speed, speed: speed,
      tx: tx, ty: ty, tz: tz, t: 0, trailT: 0, smoke: kind === 'missile' ? 0xcfd6dc : 0xffb347, owner: 'player'
    });
  };

  G.spawnMortarShell = function (x, y, z, tx, tz, dmg, splash) {
    if (!this.mortarPool) this.mortarPool = [];
    let mesh = this.mortarPool.pop();
    if (!mesh) mesh = this.makeRocketMesh('mortar');
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const dx = tx - x, dz = tz - z;
    const d = Math.hypot(dx, dz);
    this.projectiles.push({
      kind: 'mortar', mesh: mesh, target: null, dmg: dmg, splash: splash,
      sx: x, sy: y, sz: z, tx: tx, ty: 0.25, tz: tz, t: 0, dur: Z.clamp(0.55 + d * 0.026, 0.55, 1.35), arc: 3.2 + d * 0.12,
      trailT: 0, smoke: 0xdddddd, owner: 'turret'
    });
  };

  G.updateProjectiles = function (dt) {
    const arr = this.projectiles;
    const tmp = this._tv1 || (this._tv1 = new T.Vector3());
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i], mp = p.mesh.position;
      p.t += dt;
      let boom = false, bx = mp.x, by = mp.y, bz = mp.z;
      if (p.kind === 'mortar') {
        const k = Math.min(1, p.t / p.dur);
        mp.x = Z.lerp(p.sx, p.tx, k);
        mp.z = Z.lerp(p.sz, p.tz, k);
        mp.y = Z.lerp(p.sy, p.ty, k) + Math.sin(Math.PI * k) * p.arc;
        p.mesh.rotation.x += dt * 9;
        if (k >= 1) { boom = true; bx = p.tx; by = 0.2; bz = p.tz; }
      } else {
        // hedefe doğru yönel (güdümlü)
        if (p.target && !p.target.dead) { p.tx = p.target.pos.x; p.ty = p.target.pos.y + 1.1 * p.target.def.scale; p.tz = p.target.pos.z; }
        const dx = p.tx - mp.x, dy = p.ty - mp.y, dz = p.tz - mp.z;
        const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        const turn = p.kind === 'missile' ? 10 : 5.5;
        const k = 1 - Math.exp(-turn * dt);
        p.vx += (dx / dl * p.speed - p.vx) * k;
        p.vy += (dy / dl * p.speed - p.vy) * k;
        p.vz += (dz / dl * p.speed - p.vz) * k;
        const vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1;
        p.vx = p.vx / vl * p.speed; p.vy = p.vy / vl * p.speed; p.vz = p.vz / vl * p.speed;
        mp.x += p.vx * dt; mp.y += p.vy * dt; mp.z += p.vz * dt;
        // yöneliş
        tmp.set(mp.x + p.vx, mp.y + p.vy, mp.z + p.vz);
        p.mesh.lookAt(tmp);
        if (dl < 0.85 || mp.y < 0.12 || p.t > 5) { boom = true; bx = mp.x; by = Math.max(0.2, mp.y); bz = mp.z; }
      }
      // duman izi
      p.trailT -= dt;
      if (p.trailT <= 0 && !boom) {
        p.trailT = p.kind === 'mortar' ? 0.05 : 0.03;
        this.spawnBurst(mp.x, mp.y, mp.z, { color: p.smoke, count: 1, speed: 0.35, size: p.kind === 'mortar' ? 0.16 : 0.22, life: 0.32, up: 0.4, grav: -1.5 });
        if (p.kind !== 'mortar') this.spawnBurst(mp.x - p.vx * 0.01, mp.y - p.vy * 0.01, mp.z - p.vz * 0.01, { color: 0xffa62b, count: 1, speed: 0.2, size: 0.2, life: 0.12, up: 0, grav: 0 });
      }
      if (boom) {
        this.scene.remove(p.mesh);
        if (p.kind === 'mortar') { if (!this.mortarPool) this.mortarPool = []; this.mortarPool.push(p.mesh); }
        else { if (!this.rocketPool) this.rocketPool = []; this.rocketPool.push(p.mesh); }
        arr.splice(i, 1);
        const burn = this.state.activeAmmo === 'flame' && p.owner === 'player';
        this.explode(bx, by, bz, p.splash, p.dmg, { big: p.kind === 'missile', burn: burn });
      }
    }
  };

  G.makeBombMesh = function () {
    const g = new T.Group();
    const M = Z.Models;
    g.add(M.S(0.26, 0x2f3a2a, { seg: 10, seg2: 8, sy: 1.5 }));
    g.add(M.cylZ(0.17, 0.21, 0.3, 8, 0x3c4a33, { z: -0.3 }));
    g.add(M.B(0.5, 0.05, 0.2, 0x3c4a33, { z: -0.44, studs: false }));
    g.add(M.B(0.05, 0.5, 0.2, 0x3c4a33, { z: -0.44, studs: false }));
    g.traverse(function (o) { if (o.isMesh) o.userData.noAnim = true; });
    return g;
  };

  // (x,y,z)'den fırlatılan bomba (tx,tz) noktasına düşer
  G.dropBomb = function (x, y, z, tx, tz, dmg, splash, big) {
    if (!this.bombPool) this.bombPool = [];
    let mesh = this.bombPool.pop();
    if (!mesh) mesh = this.makeBombMesh();
    if (big) mesh.scale.setScalar(1.35); else mesh.scale.setScalar(1);
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, 0, 0);
    this.scene.add(mesh);
    const g = 24, vy0 = -2;
    const dy = Math.max(0.5, y - 0.2);
    const Tf = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * dy)) / g;
    this.bombs.push({
      mesh: mesh, vx: (tx - x) / Tf, vy: vy0, vz: (tz - z) / Tf,
      dmg: dmg, splash: splash, big: !!big, g: g, t: 0, spin: Z.rand(2.5, 6)
    });
  };

  G.updateBombs = function (dt) {
    const arr = this.bombs;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i], mp = b.mesh.position;
      b.t += dt;
      b.vy -= b.g * dt;
      mp.x += b.vx * dt; mp.y += b.vy * dt; mp.z += b.vz * dt;
      b.mesh.rotation.x += b.spin * dt;
      // düşerken duman izi
      if (Math.random() < dt * 14) this.spawnBurst(mp.x, mp.y, mp.z, { color: 0xdddddd, count: 1, speed: 0.2, size: 0.18, life: 0.35, up: 0.3, grav: -1 });
      if (mp.y <= 0.25) {
        this.scene.remove(b.mesh);
        this.bombPool.push(b.mesh);
        arr.splice(i, 1);
        this.explode(mp.x, 0.2, mp.z, b.splash, b.dmg, { big: b.big, shake: b.big ? 0.55 : 0.3, burn: false });
      }
    }
  };

  /* ================= HAVA ARAÇLARI ================= */
  G.parkJet = function (u) {
    u.state = 'parked'; u.phase = ''; u.t = 0;
    if (u.model && u.model.group) {
      u.model.group.visible = true;
      u.model.group.position.set(Z.AIRFIELD.jetParkX, 0.86, Z.AIRFIELD.z);
      u.model.group.rotation.set(0, Math.PI / 2, 0);
      if (u.model.flame) u.model.flame.visible = false;
    }
  };

  G.parkBomber = function (u) {
    u.state = 'parked'; u.t = 0;
    if (u.model && u.model.group) {
      u.model.group.visible = true;
      u.model.group.position.set(Z.AIRFIELD.bomberParkX, 0.95, Z.AIRFIELD.z);
      u.model.group.rotation.set(0, -Math.PI / 2, 0);
    }
  };

  G.makePassCurve = function () {
    if (this._passCurve) return this._passCurve;
    const V = T.Vector3;
    this._passCurve = new T.CatmullRomCurve3([
      new V(10, 7.9, -7.7), new V(19, 10.3, -12.5), new V(15, 11.3, -19.5), new V(4, 11.5, -21.5),
      new V(-8, 11.3, -21.5), new V(-20, 11.9, -18), new V(-30, 11.2, -11),
      new V(-45, 7.6, -9.8), new V(-47, 5.2, -4.6), new V(-38.5, 3.2, -7.7), new V(-30, 0.95, -7.7)
    ], false, 'catmullrom', 0.5);
    return this._passCurve;
  };

  G.makeTrialCurve = function () {
    if (this._trialCurve) return this._trialCurve;
    const V = T.Vector3;
    this._trialCurve = new T.CatmullRomCurve3([
      new V(-48, 10.2, -7.7), new V(-34, 11.2, -9.5), new V(-18, 11.6, -19.5), new V(-2, 11.6, -21.5),
      new V(12, 11.4, -20.5), new V(22, 11.4, -14), new V(32, 11, -6), new V(46, 11, -1), new V(58, 11.5, 4)
    ], false, 'catmullrom', 0.5);
    return this._trialCurve;
  };

  G.initAirRuntime = function () {
    const self = this;
    function unit() {
      return {
        state: 'off', phase: '', t: 0, cd: 0, model: null, modelKey: null,
        curve: null, dur: 0, bombU: [], bombIdx: 0, bombsTotal: 0, dmg: 0, splash: 0,
        yaw: Math.PI / 2, prevYaw: Math.PI / 2, roll: 0, pitch: 0, cur: new T.Vector3(), dir: new T.Vector3(), dirZ: -18, dropXs: [], dropIdx: 0
      };
    }
    this.air = {
      heli: Object.assign(unit(), { ang: 0, yaw: Math.PI, rocketCd: 2.5, burstT: 0, homePos: new T.Vector3(8.7, 0.28, -1.95), homeYaw: Math.PI, sfxT: 0 }),
      f16: unit(),
      bomber: unit(),
      trialF16: unit()
    };
    this.trialJetMesh = null;
    const j = Z.Models.buildF16();
    j.group.visible = false;
    j.group.rotation.order = 'YXZ';
    this.scene.add(j.group);
    this.trialJetMesh = j;
    this.air.trialF16.model = j;
    this.bindAirModels();
  };

  G.resetAirRuntime = function () {
    if (!this.air) return;
    const a = this.air;
    ['f16', 'bomber', 'trialF16'].forEach(function (k) { a[k].state = 'off'; a[k].phase = ''; a[k].t = 0; a[k].cd = 0; a[k].model = null; a[k].modelKey = null; });
    a.heli.state = 'off'; a.heli.model = null; a.heli.modelKey = null;
    this.bindAirModels();
  };

  G.bindAirModels = function () {
    if (!this.air) return;
    const refs = (this.base && this.base.refs) || {};
    const lvl5 = this.state.baseLevel === 5;
    const a = this.air, st = this.state;
    // helikopter
    const heliModel = (lvl5 && st.air.heli.owned) ? (refs.heli || null) : null;
    if (a.heli.model !== heliModel) {
      a.heli.model = heliModel; a.heli.state = heliModel ? 'parked' : 'off';
      if (heliModel) { heliModel.group.position.copy(a.heli.homePos); heliModel.group.rotation.set(0, a.heli.homeYaw, 0); heliModel.group.rotation.order = 'YXZ'; }
    }
    // F-16
    const jetModel = (lvl5 && st.air.f16.owned) ? (refs.jet || null) : null;
    if (a.f16.model !== jetModel) {
      a.f16.model = jetModel;
      if (jetModel) { jetModel.group.rotation.order = 'YXZ'; this.parkJet(a.f16); a.f16.cd = Math.max(a.f16.cd, 1.5); }
      else { a.f16.state = 'off'; a.f16.phase = ''; }
    } else if (jetModel && a.f16.state === 'off') {
      a.f16.model = jetModel; jetModel.group.rotation.order = 'YXZ'; this.parkJet(a.f16);
    }
    // Bombardıman uçağı
    const bomberModel = (lvl5 && st.air.bomber.owned) ? (refs.bomber || null) : null;
    if (a.bomber.model !== bomberModel) {
      a.bomber.model = bomberModel;
      if (bomberModel) { bomberModel.group.rotation.order = 'YXZ'; this.parkBomber(a.bomber); a.bomber.cd = Math.max(a.bomber.cd, 2.0); }
      else { a.bomber.state = 'off'; a.bomber.t = 0; }
    } else if (bomberModel && a.bomber.state === 'off') {
      this.parkBomber(a.bomber);
    }
    // deneme F-16 modeli her zaman hazır
    if (this.trialJetMesh) {
      a.trialF16.model = this.trialJetMesh;
      if (a.trialF16.state === 'off') this.trialJetMesh.group.visible = false;
    }
  };

  G.startF16Mission = function (u, trial) {
    const st = this.state;
    const as = Z.airStats('f16', trial ? 1 : st.air.f16.lv);
    u.state = 'run'; u.t = 0; u.bombIdx = 0;
    u.bombsTotal = trial ? 6 : as.bombs;
    u.dmg = as.dmg * (trial ? 0.85 : 1) * this.airOrdnanceMult();
    u.splash = as.splash;
    u.bombU = [];
    for (let i = 0; i < u.bombsTotal; i++) u.bombU.push(Z.lerp(trial ? 0.22 : 0.13, trial ? 0.60 : 0.50, i / Math.max(1, u.bombsTotal - 1)));
    if (trial) {
      u.phase = 'pass'; u.curve = this.makeTrialCurve(); u.dur = 7.8; u.cd = 16;
      if (u.model) { u.model.group.visible = true; if (u.model.flame) u.model.flame.visible = true; }
    } else {
      u.phase = 'takeoff'; u.curve = this.makePassCurve(); u.dur = 9.6;
    }
    u.prevYaw = Math.PI / 2; u.roll = 0;
    this.sfx.jet();
  };

  G.updateF16Unit = function (u, trial, dt) {
    if (!u.model) return;
    const g = u.model.group;
    const st = this.state;
    const hasZombies = this.phase === 'wave' && this.zombies.length > 0;
    if (trial) {
      // deneme süresi bittiyse ve uçaktaysa görevi tamamlamasına izin ver
      if (u.cd > 0 && hasZombies) u.cd = Math.max(0, u.cd - dt);
      if (u.state === 'off') {
        if (this.trial.f16 > 0 && hasZombies && u.cd <= 0) this.startF16Mission(u, true);
        return;
      }
    } else {
      if (u.state === 'parked' && hasZombies && u.cd > 0) u.cd = Math.max(0, u.cd - dt);
      if (u.state === 'parked' && u.cd <= 0 && hasZombies) this.startF16Mission(u, false);
      if (u.state === 'parked') return;
    }
    u.t += dt;
    const def = this.getBaseDef();
    if (u.phase === 'takeoff') {
      const D = 2.2, k = Math.min(1, u.t / D);
      const x = -23 + 33 * k * k;
      const lift = Z.clamp((k - 0.5) / 0.5, 0, 1);
      const y = 0.86 + lift * lift * 7.05;
      g.position.set(x, y, Z.AIRFIELD.z);
      g.rotation.set(-lift * 0.26, Math.PI / 2, 0);
      if (u.model.flame) { u.model.flame.visible = true; const fs = 1 + k * 0.8 + Math.random() * 0.3; u.model.flame.scale.set(fs, fs, fs * 1.4); }
      if (k >= 1) { u.phase = 'pass'; u.t = 0; u.roll = 0; u.prevYaw = Math.PI / 2; }
      return;
    }
    if (u.phase === 'pass') {
      const k = Math.min(1, u.t / u.dur);
      const pos = u.curve.getPointAt(k, u.cur);
      const tan = u.curve.getTangentAt(k, u.dir);
      g.position.copy(pos);
      const yaw = Math.atan2(tan.x, tan.z);
      const pitch = -Math.asin(Z.clamp(tan.y, -0.7, 0.7));
      let dy = wrapAngle(yaw - u.prevYaw);
      const rollTarget = Z.clamp(dy / Math.max(dt, 0.001) * 0.45, -0.85, 0.85);
      u.roll = Z.damp(u.roll, rollTarget, 5, dt);
      u.prevYaw = yaw;
      g.rotation.set(pitch, yaw, u.roll);
      if (u.model.flame) {
        const fs = 0.85 + Math.random() * 0.45;
        u.model.flame.scale.set(fs, fs, fs * 1.2);
        u.model.flame.visible = true;
      }
      // bombalar
      while (u.bombIdx < u.bombU.length && k >= u.bombU[u.bombIdx]) {
        const bu = u.bombU[u.bombIdx++];
        const bp = u.curve.getPointAt(bu, this._bp || (this._bp = new T.Vector3()));
        const bt = u.curve.getTangentAt(bu, this._bt || (this._bt = new T.Vector3()));
        const lead = trial ? 10.5 : 12.5;
        let tx = Z.clamp(bp.x + bt.x * lead, -26, 26);
        let tz = Z.clamp(bp.z + bt.z * lead, -31, def.frontZ - 2.0);
        this.dropBomb(bp.x, bp.y, bp.z, tx, tz, u.dmg, u.splash, true);
      }
      if (k >= 1) {
        if (trial) {
          // görev tamam: gökyüzünde kaybol
          u.state = 'off'; u.phase = '';
          g.visible = false;
          return;
        }
        u.phase = 'land'; u.t = 0;
      }
      return;
    }
    if (u.phase === 'land') {
      const D = 1.1, k = Math.min(1, u.t / D);
      const x = -30 + 7 * (1 - (1 - k) * (1 - k));
      g.position.set(x, Z.lerp(0.95, 0.86, k), Z.AIRFIELD.z);
      g.rotation.set(Z.lerp(-0.08, 0, k), Math.PI / 2, 0);
      if (k >= 1) {
        this.parkJet(u);
        u.cd = Z.AIR.f16.cooldown;
      }
    }
  };

  G.updateBomber = function (dt) {
    const u = this.air.bomber, g = u.model && u.model.group;
    if (!g) return;
    const hasZombies = this.phase === 'wave' && this.zombies.length > 0;
    if (u.state === 'parked') {
      if (hasZombies && u.cd > 0) u.cd = Math.max(0, u.cd - dt);
      if (hasZombies && u.cd <= 0) {
        // en kalabalık z şeridini seç
        let sum = 0, n = 0;
        for (let i = 0; i < this.zombies.length; i++) { const z = this.zombies[i]; if (!z.dead) { sum += z.pos.z; n++; } }
        u.dirZ = n ? Z.clamp(sum / n, -26, -12) : -18;
        const as = Z.airStats('bomber', this.state.air.bomber.lv);
        u.dmg = as.dmg * this.airOrdnanceMult();
        u.splash = as.splash;
        u.bombsTotal = as.bombs;
        u.dropXs = [];
        for (let i = 0; i < u.bombsTotal; i++) u.dropXs.push(-23 + i * (46 / Math.max(1, u.bombsTotal - 1)));
        u.dropIdx = 0; u.state = 'run'; u.t = 0;
        g.position.set(-48, 13.5, u.dirZ);
        g.rotation.set(0, Math.PI / 2, 0);
        this.sfx.jet();
        if (this.ui.toast) this.ui.toast('Bombardıman uçağı görevde!', 'info');
      }
      return;
    }
    // uçuş: x -48 → +48, hız 16 m/s
    u.t += dt;
    const x = -48 + 16 * u.t;
    g.position.set(x, 13.5, u.dirZ);
    g.rotation.set(0, Math.PI / 2, Math.sin(u.t * 1.3) * 0.05);
    // bombaları bırak (hedef x'e varıştan ~1.05 sn önce)
    const lead = 17.5;
    while (u.dropIdx < u.dropXs.length && x + lead >= u.dropXs[u.dropIdx]) {
      const tx = u.dropXs[u.dropIdx++];
      const tz = Z.clamp(u.dirZ + ((u.dropIdx % 2) ? 1.8 : -1.8), -31, this.getBaseDef().frontZ - 2.2);
      this.dropBomb(x, 13.5, u.dirZ, tx, tz, u.dmg, u.splash, true);
    }
    if (x >= 48) {
      this.parkBomber(u);
      u.cd = Z.AIR.bomber.cooldown;
    }
  };

  G.updateHeli = function (dt) {
    const u = this.air.heli, g = u.model && u.model.group;
    if (!g) return;
    const owned = this.state.air.heli.owned;
    const hasZombies = this.phase === 'wave' && this.zombies.length > 0;
    if (u.state === 'parked') {
      if (owned && hasZombies) { u.state = 'flying'; u.ang = 0.35; u.rocketCd = 1.5; }
      else return;
    }
    // rotorlar
    if (u.model.rotor) u.model.rotor.rotation.y += dt * 34;
    if (u.model.tailRotor) u.model.tailRotor.rotation.x += dt * 46;
    if (u.state === 'flying' && !hasZombies) u.state = 'return';
    const home = u.homePos;
    if (u.state === 'return') {
      const d = g.position.distanceTo(home);
      const k = Math.min(1, 3.2 * dt);
      g.position.x += (home.x - g.position.x) * k;
      g.position.y += (home.y - g.position.y) * k;
      g.position.z += (home.z - g.position.z) * k;
      u.yaw += wrapAngle(u.homeYaw - u.yaw) * Math.min(1, 4 * dt);
      g.rotation.set(0, u.yaw, 0);
      if (d < 0.25) {
        g.position.copy(home);
        g.rotation.set(0, u.homeYaw, 0);
        u.state = 'parked';
      }
      return;
    }
    // tur atarak devriye
    u.ang += dt * 0.52;
    const R = 13.5, alt = 9.8, cx = 0, cz = -15.5;
    const tx = cx + Math.sin(u.ang) * R, tz = cz + Math.cos(u.ang) * R * 0.82;
    g.position.x += (tx - g.position.x) * Math.min(1, 2.0 * dt);
    g.position.y += (alt - g.position.y) * Math.min(1, 2.2 * dt);
    g.position.z += (tz - g.position.z) * Math.min(1, 2.0 * dt);
    const tanX = Math.cos(u.ang) * R, tanZ = -Math.sin(u.ang) * 0.82 * R;
    const yaw = Math.atan2(tanX, tanZ);
    u.yaw += wrapAngle(yaw - u.yaw) * Math.min(1, 3.5 * dt);
    g.rotation.set(-0.1, u.yaw, 0.14);

    // hedef & ateş
    const as = Z.airStats('heli', this.state.air.heli.lv);
    const mult = this.airOrdnanceMult();
    const dmg = as.dmg * mult;
    if (u.burstT > 0) u.burstT -= dt;
    if (u.burstT <= 0) {
      u.burstT = 1 / as.rate;
      const t = this.pickTarget(g.position.x, g.position.z, Z.AIR.heli.range, {});
      if (t) {
        const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw);
        const mx = g.position.x + fx * 2.2, my = g.position.y - 0.15, mz = g.position.z + fz * 2.2;
        const from = this._tv2 || (this._tv2 = new T.Vector3());
        const to = this._tv3 || (this._tv3 = new T.Vector3());
        from.set(mx, my, mz);
        to.set(t.pos.x + Z.rand(-0.3, 0.3), t.pos.y + 1.15 * t.def.scale, t.pos.z + Z.rand(-0.3, 0.3));
        this.spawnTracer(from, to, 0xffe27a, 0.070, 0.07);
        this.damageZombie(t, dmg, { noAmmo: true });
        this.spawnBurst(to.x, to.y, to.z, { color: 0xffd23f, count: 1, speed: 2, size: 0.12, life: 0.22, up: 1.5 });
        if (Math.random() < 0.25) this.sfx.heli();
      }
    }
    u.rocketCd -= dt;
    if (u.rocketCd <= 0) {
      const t = this.pickTarget(g.position.x, g.position.z, Z.AIR.heli.range + 4, { splash: 4.4 });
      if (t) {
        u.rocketCd = Z.AIR.heli.rocketCd;
        const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw);
        const mx = g.position.x + fx * 1.4, my = g.position.y - 0.4, mz = g.position.z + fz * 1.4;
        this.spawnRocketProjectile(mx, my, mz, t, as.rocketDmg * mult, 4.8, 'rocket');
        this.sfx.rocket();
      } else {
        u.rocketCd = 1.0;
      }
    }
  };

  G.updateAir = function (dt) {
    const a = this.air;
    if (!a) return;
    this.updateHeli(dt);
    this.updateF16Unit(a.f16, false, dt);
    this.updateF16Unit(a.trialF16, true, dt);
    this.updateBomber(dt);
  };
})(window.ZBD);
