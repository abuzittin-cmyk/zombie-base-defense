/* ============================================================
   ÜS MODELLERİ A (models_bases_a.js) — Aşama 1, 2, 3
   Baraka → Kuleler ve Duvarlar → Şato / Kale
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const M = Z.Models;
  const B = M.B, C = M.C, S = M.S, Cone = M.Cone, G = M.G, T = THREE;

  /* Küçük ortak parçalar */
  function sandbag(x, y, z, ry, color) {
    return B(0.78, 0.32, 0.44, color || 0xc2b280, { x: x, y: y + 0.16, z: z, ry: ry || 0 });
  }
  function crate(x, y, z, s, ry) {
    const g = new T.Group();
    g.position.set(x, y, z); g.rotation.y = ry || 0;
    g.add(B(s, s, s, 0xb08050, { y: s / 2 }));
    g.add(B(s + 0.04, 0.12, s + 0.04, 0x8a5f35, { y: s * 0.2 }));
    g.add(B(s + 0.04, 0.12, s + 0.04, 0x8a5f35, { y: s * 0.8 }));
    return g;
  }
  function barrel(x, z, color) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.add(C(0.36, 0.36, 0.95, 10, color || 0x3d6b4a, { y: 0.48 }));
    g.add(C(0.38, 0.38, 0.08, 10, 0x2a2f2b, { y: 0.3, studs: false }));
    g.add(C(0.38, 0.38, 0.08, 10, 0x2a2f2b, { y: 0.7, studs: false }));
    return g;
  }
  function sandbagArc(cx, cz, radius, count, rows, ry0) {
    const g = new T.Group();
    for (let r = 0; r < (rows || 2); r++) {
      for (let i = 0; i < count; i++) {
        const a = (ry0 || 0) + (i / (count - 1) - 0.5) * Math.PI * 1.1;
        const x = cx + Math.sin(a) * (radius - r * 0.1), z = cz + Math.cos(a) * (radius - r * 0.1);
        g.add(sandbag(x, r * 0.3, z, a, r === 1 ? 0xb8a878 : 0xc2b280));
      }
    }
    return g;
  }
  function torchPost(x, z, flames) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.add(C(0.07, 0.1, 1.5, 6, 0x4a3524, { y: 0.75 }));
    g.add(C(0.26, 0.14, 0.22, 8, 0x2e2a26, { y: 1.56, studs: false }));
    const f = Cone(0.15, 0.46, 6, 0xffa62b, { y: 1.92, basic: true });
    g.add(f);
    const f2 = Cone(0.08, 0.3, 6, 0xfff07a, { y: 1.86, basic: true });
    g.add(f2);
    if (flames) flames.push({ mesh: f, inner: f2, phase: Math.random() * 6 });
    return g;
  }
  function railing(g, w, d, y, color) {
    // kare platform çevresine korkuluk
    const h = 0.62;
    [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, -d / 2], [0, d / 2]].forEach(function (p) {
      g.add(B(0.1, h, 0.1, color, { x: p[0], y: y + h / 2, z: p[1] }));
    });
    g.add(B(w, 0.08, 0.08, color, { y: y + h, z: -d / 2 }));
    g.add(B(w, 0.08, 0.08, color, { y: y + h, z: d / 2 }));
    g.add(B(0.08, 0.08, d, color, { x: -w / 2, y: y + h }));
    g.add(B(0.08, 0.08, d, color, { x: w / 2, y: y + h }));
  }

  /* ============================================================
     AŞAMA 1 — BARAKA / KÜÇÜK ÜS
     ============================================================ */
  function stage1() {
    const g = new T.Group();
    const refs = { flames: [], flags: [] };

    // toprak alan
    g.add(B(11.5, 0.06, 11.0, 0x9c8459, { y: 0.03, z: -0.8, studs: true, noAnim: true }));

    // ---- Kulübe ----
    const hut = new T.Group();
    hut.position.set(0.5, 0, 0.3);
    hut.add(B(4.2, 2.6, 3.4, 0x9a6b3f, { y: 1.3 }));
    // yatay kalas çizgileri (ön ve arka yüz)
    for (let i = 1; i <= 3; i++) {
      hut.add(B(4.24, 0.07, 3.44, 0x7d552f, { y: i * 0.65, studs: false }));
    }
    // kapı (kameraya bakan +Z yüzü) + sıcak ışık
    hut.add(B(1.05, 1.95, 0.14, 0x5b3a1e, { y: 0.98, z: 1.72 }));
    hut.add(B(0.12, 1.95, 0.16, 0x3a2614, { x: 0.3, y: 0.98, z: 1.74, studs: false }));
    hut.add(S(0.07, 0xffd23f, { x: -0.32, y: 1.0, z: 1.82, seg: 8, seg2: 6, basic: true }));
    hut.add(B(0.86, 0.32, 0.06, 0xffd97a, { x: 0.0, y: 2.25, z: 1.72, basic: true })); // kapı üstü pencere
    hut.add(B(0.75, 0.75, 0.1, 0xffd97a, { x: 1.45, y: 1.55, z: 1.72, basic: true }));
    hut.add(B(0.95, 0.12, 0.16, 0x6b4423, { x: 1.45, y: 1.15, z: 1.78 }));
    // çatı (ön/arka eğim)
    hut.add(B(4.9, 0.22, 2.35, 0x7a4a2a, { y: 3.12, z: -1.0, rx: -0.46 }));
    hut.add(B(4.9, 0.22, 2.35, 0x8a5632, { y: 3.12, z: 1.0, rx: 0.46 }));
    hut.add(B(4.96, 0.2, 0.32, 0x5f3a20, { y: 3.62, z: 0 }));
    // baca
    hut.add(B(0.55, 1.4, 0.55, 0x8a7a6a, { x: 1.35, y: 3.85, z: -0.55 }));
    hut.add(B(0.68, 0.16, 0.68, 0x5f564c, { x: 1.35, y: 4.6, z: -0.55 }));
    // tabela
    const sign = M.textPlane('SIĞINAK', 1.9, 0.48, { w: 256, h: 64, bg: '#5b3a1e', fg: '#ffe9b0', border: '#3a2614', size: 42 });
    sign.position.set(0, 2.86, 1.92);
    sign.rotation.x = 0.42;
    hut.add(sign);
    g.add(hut);

    // ---- Taret platformu (sağ ön) ----
    const plat = new T.Group();
    plat.position.set(3.2, 0, -3.3);
    plat.add(B(1.55, 0.16, 1.55, 0x8a5a33, { y: 1.42 }));
    [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(function (p) {
      plat.add(C(0.09, 0.11, 1.36, 6, 0x6b4423, { x: p[0], y: 0.68, z: p[1] }));
    });
    plat.add(B(1.6, 0.08, 0.1, 0x6b4423, { y: 1.05, z: -0.72 }));
    plat.add(B(1.6, 0.08, 0.1, 0x6b4423, { y: 0.7, z: -0.72 }));
    // merdiven
    for (let i = 0; i < 4; i++) plat.add(B(0.7, 0.08, 0.2, 0x7a5230, { y: 0.35 + i * 0.3, x: 0, z: 0.95 + i * 0.12 }));
    g.add(plat);

    // ---- Tahta barikatlar (ön hat z = -4.4) ----
    function barricade(x, z, ry) {
      const bg = new T.Group();
      bg.position.set(x, 0, z); bg.rotation.y = ry || 0;
      const hs = [1.12, 1.2, 1.15, 1.18];
      for (let i = 0; i < 4; i++) bg.add(B(0.3, hs[i], 0.12, i % 2 ? 0x9a6b3f : 0xa87748, { x: -0.5 + i * 0.33, y: hs[i] / 2 + 0.02 }));
      bg.add(B(1.46, 0.17, 0.15, 0x7a5230, { y: 0.36, z: 0.1 }));
      bg.add(B(1.46, 0.17, 0.15, 0x7a5230, { y: 0.92, z: 0.1 }));
      bg.add(B(1.55, 0.13, 0.1, 0x8a5f35, { y: 0.65, z: 0.16, rz: 0.55 }));
      bg.add(B(1.55, 0.13, 0.1, 0x8a5f35, { y: 0.65, z: -0.12, rz: -0.55 }));
      bg.add(B(0.28, 0.14, 0.8, 0x6b4423, { x: -0.58, y: 0.07 }));
      bg.add(B(0.28, 0.14, 0.8, 0x6b4423, { x: 0.58, y: 0.07 }));
      return bg;
    }
    g.add(barricade(-3.4, -4.4, 0.05));
    g.add(barricade(-1.75, -4.45, -0.04));
    g.add(barricade(1.75, -4.45, 0.03));
    g.add(barricade(3.4, -4.4, -0.05));
    // kum torbaları (orta girişin önünde)
    g.add(sandbag(-0.35, 0, -5.05, 0.15));
    g.add(sandbag(0.42, 0, -5.08, -0.12));
    g.add(sandbag(0.05, 0.3, -5.08, 0.05, 0xb8a878));

    // ---- Çit (yan ve arka) ----
    const postC = 0x8a5a33;
    function fenceRun(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(2, Math.round(len / 1.6));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        g.add(C(0.08, 0.1, 1.35, 6, postC, { x: x1 + (x2 - x1) * t, y: 0.67, z: z1 + (z2 - z1) * t }));
      }
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, ang = Math.atan2(x2 - x1, z2 - z1);
      [0.5, 0.98].forEach(function (yy) {
        g.add(B(0.07, 0.13, len, 0x9a6b3f, { x: mx, y: yy, z: mz, ry: ang }));
      });
    }
    fenceRun(-4.5, -4.25, -4.5, 3.0);
    fenceRun(4.5, -2.4, 4.5, 3.0);
    fenceRun(-4.5, 3.0, 4.5, 3.0);

    // ---- Kamp ateşi ----
    const fire = new T.Group();
    fire.position.set(-2.55, 0, -2.35);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      fire.add(S(0.18, 0x7d7a73, { x: Math.cos(a) * 0.45, y: 0.1, z: Math.sin(a) * 0.45, seg: 6, seg2: 5 }));
    }
    fire.add(C(0.09, 0.09, 0.8, 6, 0x5b3a1e, { y: 0.16, rz: Math.PI / 2, ry: 0.6 }));
    fire.add(C(0.09, 0.09, 0.8, 6, 0x4a2f18, { y: 0.2, rz: Math.PI / 2, ry: -0.8 }));
    const ff1 = Cone(0.26, 0.8, 6, 0xff8a1f, { y: 0.58, basic: true });
    const ff2 = Cone(0.14, 0.5, 6, 0xffe066, { y: 0.5, basic: true });
    fire.add(ff1, ff2);
    refs.flames.push({ mesh: ff1, inner: ff2, phase: 0 });
    g.add(fire);

    // ---- Dağınık eşyalar ----
    g.add(crate(-3.6, 0, 1.9, 0.85, 0.2));
    g.add(crate(-3.5, 0.85, 1.85, 0.6, -0.3));
    g.add(crate(2.9, 0, 2.2, 0.8, 0.5));
    g.add(barrel(3.8, 2.3, 0x3d6b4a));
    g.add(barrel(-1.0, 2.4, 0x8a4a2a));
    const fp = M.flagPole(2.45, 0, 2.55, 4.6, 1.5, 1.0);
    refs.flags.push(fp.userData.flag);
    g.add(fp);
    // odun yığını
    for (let i = 0; i < 3; i++) g.add(C(0.13, 0.13, 1.2, 6, 0x8a5a2b, { x: -3.6 + i * 0.27, y: 0.15 + (i === 1 ? 0.22 : 0), z: -0.5, rx: Math.PI / 2, ry: 0.2 }));

    return { group: g, refs: refs };
  }

  /* ============================================================
     AŞAMA 2 — KULELER VE DUVARLAR
     ============================================================ */
  function stage2() {
    const g = new T.Group();
    const refs = { flames: [], flags: [], beacon: null, radarDish: null };

    // beton saha + dış toprak
    g.add(B(14.2, 0.07, 11.4, 0x9aa0a6, { y: 0.035, z: -0.8, noAnim: true }));

    // ---- Duvarlar ----
    const wallC = 0xa3a9ae, capC = 0x7d848a, pillC = 0x8a9096, H = 2.6;
    g.add(B(5.6, H, 0.5, wallC, { x: -3.8, y: H / 2, z: -5.75 }));
    g.add(B(5.6, H, 0.5, wallC, { x: 3.8, y: H / 2, z: -5.75 }));
    g.add(B(5.7, 0.16, 0.66, capC, { x: -3.8, y: H + 0.08, z: -5.75 }));
    g.add(B(5.7, 0.16, 0.66, capC, { x: 3.8, y: H + 0.08, z: -5.75 }));
    // yan ve arka duvarlar
    g.add(B(0.5, H, 9.9, wallC, { x: -6.35, y: H / 2, z: -0.8 }));
    g.add(B(0.5, H, 9.9, wallC, { x: 6.35, y: H / 2, z: -0.8 }));
    g.add(B(13.2, H, 0.5, wallC, { y: H / 2, z: 4.15 }));
    g.add(B(0.66, 0.16, 10.0, capC, { x: -6.35, y: H + 0.08, z: -0.8 }));
    g.add(B(0.66, 0.16, 10.0, capC, { x: 6.35, y: H + 0.08, z: -0.8 }));
    g.add(B(13.3, 0.16, 0.66, capC, { y: H + 0.08, z: 4.15 }));
    // duvar diplerinde koyu şerit
    g.add(B(5.6, 0.3, 0.54, 0x7f868c, { x: -3.8, y: 0.15, z: -5.75, studs: false }));
    g.add(B(5.6, 0.3, 0.54, 0x7f868c, { x: 3.8, y: 0.15, z: -5.75, studs: false }));
    // payandalar (ön yüzde dışarı taşan)
    [-6.35, -3.6, 3.6, 6.35].forEach(function (px) {
      g.add(B(0.72, 2.95, 0.72, pillC, { x: px, y: 1.475, z: -5.95 }));
      g.add(B(0.85, 0.18, 0.85, capC, { x: px, y: 3.0, z: -5.95 }));
    });
    [-6.35, 6.35].forEach(function (px) {
      g.add(B(0.72, 2.95, 0.72, pillC, { x: px, y: 1.475, z: 0.5 }));
      g.add(B(0.72, 2.95, 0.72, pillC, { x: px, y: 1.475, z: 4.15 }));
    });
    // ---- Kapı (anıtsal geçit) ----
    g.add(B(0.8, 3.15, 0.8, pillC, { x: -1.02, y: 1.575, z: -5.75 }));
    g.add(B(0.8, 3.15, 0.8, pillC, { x: 1.02, y: 1.575, z: -5.75 }));
    g.add(B(2.95, 0.45, 0.72, capC, { y: 3.0, z: -5.75 }));
    g.add(B(0.82, 2.25, 0.16, 0x5f6b73, { x: -0.42, y: 1.125, z: -5.68 }));
    g.add(B(0.82, 2.25, 0.16, 0x5f6b73, { x: 0.42, y: 1.125, z: -5.68 }));
    g.add(B(1.78, 0.14, 0.2, 0x3d454b, { y: 1.1, z: -5.62, studs: false }));
    g.add(B(1.78, 0.14, 0.2, 0x3d454b, { y: 1.85, z: -5.62, studs: false }));
    g.add(B(0.98, 0.44, 0.08, 0xffd23f, { y: 3.36, z: -5.42, basic: true })); // ikaz lambası
    refs.beacon = null;

    // ---- Dikenli teller (helezon) ----
    const wireM = M.lam(0x9aa3ab, { studs: false });
    const wireGeo = new T.TorusGeometry(0.24, 0.03, 5, 12);
    [[-5.8, 0], [-5.0, 0], [-4.2, 0], [-3.4, 0], [-2.6, 0], [-1.8, 0], [1.8, 0], [2.6, 0], [3.4, 0], [4.2, 0], [5.0, 0], [5.8, 0]].forEach(function (p) {
      const m = new T.Mesh(wireGeo, wireM);
      m.position.set(p[0], H + 0.32, -5.75);
      m.rotation.y = Math.PI / 2;
      m.rotation.x = Math.random() * 0.5;
      g.add(m);
    });
    // dikenler
    for (let i = 0; i < 10; i++) {
      g.add(B(0.05, 0.22, 0.05, 0x7f868c, { x: -5.7 + i * 0.88, y: H + 0.32, z: -5.75, rz: i % 2 ? 0.7 : -0.7, studs: false }));
      g.add(B(0.05, 0.22, 0.05, 0x7f868c, { x: 1.8 + i * 0.88, y: H + 0.32, z: -5.75, rz: i % 2 ? -0.7 : 0.7, studs: false }));
    }

    // ---- Gözetleme kuleleri (ön köşeler) ----
    function tower(tx, tz) {
      const tg = new T.Group();
      tg.position.set(tx, 0, tz);
      [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]].forEach(function (p) {
        tg.add(C(0.11, 0.14, 3.7, 6, 0x6b5a45, { x: p[0], y: 1.85, z: p[1] }));
      });
      // çapraz destekler
      tg.add(B(1.9, 0.1, 0.1, 0x7a6a52, { y: 1.5, z: -0.68, rz: 0.5, studs: false }));
      tg.add(B(1.9, 0.1, 0.1, 0x7a6a52, { y: 1.5, z: 0.68, rz: 0.5, studs: false }));
      tg.add(B(2.05, 0.2, 2.05, 0x8a6a45, { y: 3.7 }));
      railing(tg, 2.0, 2.0, 3.8, 0x6b5a45);
      [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]].forEach(function (p) {
        tg.add(B(0.1, 1.25, 0.1, 0x6b5a45, { x: p[0], y: 4.98, z: p[1] }));
      });
      const roof = Cone(1.78, 1.0, 4, 0x8a3b2e, { y: 5.95, ry: Math.PI / 4 });
      tg.add(roof);
      // projektör
      tg.add(C(0.2, 0.28, 0.42, 8, 0x3a3e44, { x: 0, y: 5.0, z: -0.72, rx: 1.1 }));
      tg.add(C(0.19, 0.19, 0.05, 8, 0xfff3b0, { x: 0, y: 4.92, z: -0.95, rx: 1.1, basic: true }));
      // merdiven
      tg.add(B(0.08, 3.6, 0.08, 0x5b4a38, { x: -0.3, y: 1.9, z: 1.12 }));
      tg.add(B(0.08, 3.6, 0.08, 0x5b4a38, { x: 0.3, y: 1.9, z: 1.12 }));
      for (let i = 0; i < 7; i++) tg.add(B(0.62, 0.06, 0.06, 0x5b4a38, { y: 0.4 + i * 0.48, z: 1.12, studs: false }));
      return tg;
    }
    g.add(tower(-5.0, -4.5));
    g.add(tower(5.0, -4.5));

    // ---- Merkez bunker ----
    const bk = new T.Group();
    bk.position.set(0, 0, 0.9);
    bk.add(B(4.4, 2.2, 3.4, 0xb9b3a6, { y: 1.1 }));
    bk.add(B(4.85, 0.24, 3.85, 0x8d8a80, { y: 2.32 }));
    bk.add(B(4.6, 0.16, 0.2, 0x6f6c64, { y: 2.0, z: 1.72 }));
    bk.add(B(1.1, 1.85, 0.14, 0x4a4e52, { y: 0.93, z: 1.72 }));
    bk.add(B(0.86, 0.3, 0.08, 0xffd97a, { x: 0, y: 1.72, z: 1.74, basic: true }));
    bk.add(B(0.95, 0.3, 0.08, 0xffd97a, { x: -1.45, y: 1.55, z: 1.72, basic: true }));
    bk.add(B(0.95, 0.3, 0.08, 0xffd97a, { x: 1.45, y: 1.55, z: 1.72, basic: true }));
    // çatı ekipmanları
    bk.add(B(1.2, 0.5, 0.9, 0x8d9296, { x: -1.2, y: 2.7, z: 0.8 }));
    bk.add(B(0.9, 0.42, 0.9, 0x7c8287, { x: 1.4, y: 2.65, z: -0.9 }));
    bk.add(C(0.1, 0.18, 2.6, 8, 0x9aa0a6, { y: 3.3, z: 1.7 }));
    bk.add(C(0.06, 0.06, 1.6, 6, 0xd0d4d8, { x: 1.1, y: 4.6, z: 1.7, studs: false }));
    for (let i = 0; i < 3; i++) bk.add(B(1.0 - i * 0.2, 0.06, 0.06, 0xd0d4d8, { x: 1.1, y: 4.9 + i * 0.22, z: 1.7, studs: false }));
    const beacon = S(0.16, 0xff3b30, { y: 5.55, seg: 8, seg2: 6, basic: true });
    bk.add(beacon); bk.add(C(0.07, 0.08, 0.5, 6, 0x9aa0a6, { y: 5.15 }));
    refs.beacon = beacon;
    // çatıda kum torbaları
    for (let i = 0; i < 3; i++) bk.add(sandbag(1.7 + 0.3, 2.46, 0.4 - i * 0.5, 0.2));
    const sign = M.textPlane('ÜS-02', 1.7, 0.44, { w: 256, h: 64, bg: '#3d454b', fg: '#ffe9b0', size: 40 });
    sign.position.set(0, 2.44, 1.78);
    bk.add(sign);
    g.add(bk);

    // ---- Bayrak direği ----
    const fp = M.flagPole(3.1, 0, 2.7, 5.8, 1.8, 1.2);
    refs.flags.push(fp.userData.flag);
    g.add(fp);

    // ---- Dış mevziler: kum torbası yuvaları (duvar dışı, ön köşeler) ----
    g.add(sandbagArc(-4.2, -6.9, 1.25, 6, 2, 0.0));
    g.add(sandbagArc(4.2, -6.9, 1.25, 6, 2, 0.0));

    // ---- Avlu eşyaları ----
    g.add(crate(-2.7, 0, 2.6, 0.95, 0.15));
    g.add(crate(2.6, 0, 3.2, 0.85, -0.3));
    g.add(barrel(-3.5, 2.9, 0x3d6b4a));
    g.add(barrel(-3.0, 3.35, 0x8a4a2a));
    g.add(barrel(3.5, 0.9, 0x3d5a80));
    // jeneratör
    const gen = new T.Group();
    gen.position.set(-1.6, 0, -3.1);
    gen.add(B(1.5, 0.95, 1.0, 0xd9a520, { y: 0.55 }));
    gen.add(B(1.56, 0.12, 1.06, 0x3a3e44, { y: 0.95 }));
    gen.add(C(0.32, 0.32, 1.08, 10, 0x6b7076, { x: 0.45, y: 0.55, rz: Math.PI / 2 }));
    gen.add(C(0.08, 0.08, 0.9, 6, 0x3a3e44, { x: -0.55, y: 1.35, z: 0.2 }));
    g.add(gen);
    // kum torbası yığını (içeride)
    for (let i = 0; i < 4; i++) g.add(sandbag(2.0 + i * 0.75, 0, -2.6, 0.1 + i * 0.06));
    for (let i = 0; i < 3; i++) g.add(sandbag(2.4 + i * 0.75, 0.3, -2.58, 0.05, 0xb8a878));

    return { group: g, refs: refs };
  }

  /* ============================================================
     AŞAMA 3 — ŞATO / KALE
     ============================================================ */
  function stage3() {
    const g = new T.Group();
    const refs = { flames: [], flags: [], beacon: null, radarDish: null };
    const stone = 0xb3ac9b, stoneD = 0x9c9585, stoneL = 0xc4bdac, roofC = 0x7e2c2c;

    // avlu taş döşemesi
    g.add(B(17.2, 0.08, 13.0, 0xa8a294, { y: 0.04, z: -1.5, noAnim: true }));
    g.add(B(3.4, 0.1, 11.5, 0xbab3a3, { y: 0.05, z: -2.4, noAnim: true })); // tören yolu

    // ---- Surlar ----
    const H = 4.2;
    function wallX(x1, x2, z, h, th) {
      const len = x2 - x1;
      g.add(B(len, h, th || 0.7, stone, { x: (x1 + x2) / 2, y: h / 2, z: z }));
      g.add(B(len + 0.1, 0.2, (th || 0.7) + 0.16, stoneL, { x: (x1 + x2) / 2, y: h + 0.1, z: z }));
      // mazgallar
      const n = Math.floor(len / 1.05);
      for (let i = 0; i <= n; i++) {
        const mx = x1 + 0.35 + i * ((len - 0.7) / Math.max(1, n));
        g.add(B(0.56, 0.55, (th || 0.7) + 0.04, stoneD, { x: mx, y: h + 0.47, z: z }));
      }
    }
    function wallZ(z1, z2, x, h, th) {
      const len = z2 - z1;
      g.add(B(th || 0.7, h, len, stone, { x: x, y: h / 2, z: (z1 + z2) / 2 }));
      g.add(B((th || 0.7) + 0.16, 0.2, len + 0.1, stoneL, { x: x, y: h + 0.1, z: (z1 + z2) / 2 }));
      const n = Math.floor(len / 1.05);
      for (let i = 0; i <= n; i++) {
        const mz = z1 + 0.35 + i * ((len - 0.7) / Math.max(1, n));
        g.add(B((th || 0.7) + 0.04, 0.55, 0.56, stoneD, { x: x, y: h + 0.47, z: mz }));
      }
    }
    // ön sur (z = -7.65; dış yüz -8.0)
    wallX(-6.6, -1.6, -7.65, H);
    wallX(1.6, 6.6, -7.65, H);
    // yan surlar (x = ±8.25)
    wallZ(-7.65, 4.65, -8.25, H);
    wallZ(-7.65, 4.65, 8.25, H);
    // arka sur
    wallX(-8.25, 8.25, 4.65, H);

    // ---- Köşe kuleleri ----
    function roundTower(tx, tz, r, h, roofed, withFlag) {
      const tg = new T.Group();
      tg.position.set(tx, 0, tz);
      tg.add(C(r - 0.15, r + 0.2, h, 12, stone, { y: h / 2 }));
      tg.add(C(r + 0.05, r + 0.05, 0.3, 12, stoneL, { y: h - 0.05 }));
      // mazgal halkası
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        tg.add(B(0.46, 0.52, 0.34, stoneD, { x: Math.cos(a) * (r - 0.05), y: h + 0.36, z: Math.sin(a) * (r - 0.05), ry: -a + Math.PI / 2 }));
      }
      if (roofed) {
        tg.add(Cone(r + 0.35, 2.6, 12, roofC, { y: h + 1.55 }));
        tg.add(S(0.16, 0xffd23f, { y: h + 2.92, seg: 8, seg2: 6, basic: true }));
      }
      // ok yuvaları (kameraya bakan +Z ve yan yüzler)
      for (let i = 0; i < 2; i++) {
        tg.add(B(0.16, 0.7, 0.12, 0x2b2823, { x: 0, y: h * (0.45 + i * 0.28), z: r + 0.03, studs: false }));
        tg.add(B(0.12, 0.7, 0.16, 0x2b2823, { x: r * 0.72, y: h * (0.45 + i * 0.28), z: r * 0.72, studs: false }));
      }
      if (withFlag) {
        tg.add(C(0.05, 0.06, 1.2, 6, 0x4a3524, { y: h + (roofed ? 2.9 : 0.6) + 0.5, studs: false }));
        const f = M.makeFlag(1.3, 0.86);
        f.position.set(0.7, h + (roofed ? 2.9 : 0.6) + 0.85, 0);
        tg.add(f);
        refs.flags.push(f);
      }
      return tg;
    }
    g.add(roundTower(-8.2, -7.6, 1.7, 6.6, true, false));
    g.add(roundTower(8.2, -7.6, 1.7, 6.6, true, false));
    g.add(roundTower(-8.2, 4.5, 1.7, 6.6, true, false));
    g.add(roundTower(8.2, 4.5, 1.7, 6.6, true, true));

    // ---- Kapı kuleleri (düz tepeli burçlar) ----
    function bastion(tx, tz, withFlag) {
      const tg = new T.Group();
      tg.position.set(tx, 0, tz);
      tg.add(C(1.2, 1.4, 5.2, 12, stone, { y: 2.6 }));
      tg.add(C(1.28, 1.28, 0.24, 12, stoneL, { y: 5.1 }));
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        tg.add(B(0.44, 0.48, 0.3, stoneD, { x: Math.cos(a) * 1.02, y: 5.42, z: Math.sin(a) * 1.02, ry: -a + Math.PI / 2 }));
      }
      tg.add(B(0.15, 0.6, 0.1, 0x2b2823, { x: 0, y: 3.3, z: 1.3, studs: false }));
      if (withFlag) {
        tg.add(C(0.045, 0.055, 1.6, 6, 0x4a3524, { x: -0.85, y: 6.2, z: -0.6, studs: false }));
        const f = M.makeFlag(1.05, 0.7);
        f.position.set(-0.32, 6.6, -0.6);
        tg.add(f);
        refs.flags.push(f);
      }
      return tg;
    }
    g.add(bastion(-3.0, -7.55, false));
    g.add(bastion(3.0, -7.55, false));

    // ---- Giriş kapısı (kemerli kapı binası) ----
    const gate = new T.Group();
    gate.position.set(0, 0, -7.6);
    gate.add(B(3.4, 4.2, 0.9, stoneL, { y: 2.1 }));
    gate.add(B(2.0, 2.7, 0.2, 0x1c1916, { y: 1.35, z: -0.42 })); // karanlık geçit
    gate.add(B(0.86, 2.55, 0.16, 0x6b4423, { x: -0.47, y: 1.27, z: -0.44 }));
    gate.add(B(0.86, 2.55, 0.16, 0x6b4423, { x: 0.47, y: 1.27, z: -0.44 }));
    [0.65, 1.3, 1.95].forEach(function (yy) {
      gate.add(B(1.86, 0.13, 0.2, 0x353b40, { y: yy, z: -0.46, studs: false }));
    });
    gate.add(B(0.16, 2.6, 0.24, 0x353b40, { x: 0, y: 1.3, z: -0.47, studs: false }));
    gate.add(B(2.7, 0.5, 1.2, stoneD, { y: 2.95, z: -0.3 })); // kemer
    gate.add(B(2.7, 0.45, 1.7, stoneL, { y: 4.42, z: -0.15 })); // taret platformu (üst y 4.645)
    gate.add(B(2.84, 0.14, 1.84, stoneD, { y: 4.70, z: -0.15 })); // platform döşemesi (üst y 4.77)
    // mazgallar (platform köşeleri)
    [[-1.27, -0.86], [1.27, -0.86], [-1.27, 0.56], [1.27, 0.56]].forEach(function (p) {
      gate.add(B(0.4, 0.5, 0.34, stoneD, { x: p[0], y: 5.0, z: p[1] }));
    });
    g.add(gate);

    // ---- İç kale (keep) ----
    const keep = new T.Group();
    keep.position.set(0, 0, 0.7);
    keep.add(B(6.0, 7.4, 5.0, stone, { y: 3.7 }));
    keep.add(B(6.3, 0.3, 5.3, stoneL, { y: 7.3 }));
    // iç kale mazgalları
    for (let i = 0; i < 6; i++) {
      keep.add(B(0.5, 0.55, 0.36, stoneD, { x: -2.6 + i * 1.04, y: 7.72, z: 2.5 }));
      keep.add(B(0.5, 0.55, 0.36, stoneD, { x: -2.6 + i * 1.04, y: 7.72, z: -2.5 }));
    }
    for (let i = 0; i < 4; i++) {
      keep.add(B(0.36, 0.55, 0.5, stoneD, { x: 3.0, y: 7.72, z: -1.85 + i * 1.23 }));
      keep.add(B(0.36, 0.55, 0.5, stoneD, { x: -3.0, y: 7.72, z: -1.85 + i * 1.23 }));
    }
    // köşe kulecikleri
    [[-3.0, -2.5], [3.0, -2.5], [-3.0, 2.5], [3.0, 2.5]].forEach(function (p) {
      keep.add(C(0.78, 0.86, 8.8, 10, stone, { x: p[0], y: 4.4, z: p[1] }));
      keep.add(C(0.9, 0.9, 0.2, 10, stoneL, { x: p[0], y: 8.75, z: p[1] }));
      keep.add(Cone(1.05, 1.7, 10, roofC, { x: p[0], y: 9.7, z: p[1] }));
      keep.add(S(0.11, 0xffd23f, { x: p[0], y: 10.62, z: p[1], seg: 8, seg2: 6, basic: true }));
    });
    // kale kapısı (kameraya bakan +Z yüzü)
    keep.add(B(1.7, 2.7, 0.18, 0x5b3a1e, { y: 1.5, z: 2.52 }));
    keep.add(B(0.12, 2.7, 0.2, 0x3a2412, { y: 1.5, z: 2.54, studs: false }));
    [0.8, 1.6, 2.35].forEach(function (yy) { keep.add(B(1.78, 0.13, 0.22, 0x343a3f, { y: yy, z: 2.55, studs: false })); });
    keep.add(B(2.3, 0.55, 0.45, stoneL, { y: 3.05, z: 2.56 }));
    // pencereler
    [[-1.6, 4.7], [1.6, 4.7], [-1.6, 6.1], [1.6, 6.1], [0, 6.2]].forEach(function (p) {
      keep.add(B(0.55, 0.95, 0.1, 0xffd97a, { x: p[0], y: p[1], z: 2.53, basic: true }));
      keep.add(B(0.66, 0.16, 0.14, stoneD, { x: p[0], y: p[1] - 0.54, z: 2.55 }));
    });
    // yan yüz pencereleri
    [[-1.2, 5.2], [0.9, 5.2], [-1.2, 6.4]].forEach(function (p) {
      keep.add(B(0.1, 0.85, 0.5, 0xffd97a, { x: 3.03, y: p[1], z: p[0], basic: true }));
    });
    // bayrak (kale kulesi tepesinde)
    keep.add(C(0.06, 0.08, 2.6, 6, 0x4a3524, { y: 8.75, z: -1.7, studs: false }));
    const kf = M.makeFlag(2.0, 1.33);
    kf.position.set(1.05, 9.6, -1.7);
    keep.add(kf); refs.flags.push(kf);
    // merdivenler
    keep.add(B(2.6, 0.2, 0.6, stoneD, { y: 0.1, z: 2.9 }));
    keep.add(B(2.2, 0.2, 0.5, stoneL, { y: 0.3, z: 2.66 }));
    const ksign = M.textPlane('KALE', 1.6, 0.42, { w: 256, h: 64, bg: '#4a3a28', fg: '#ffe9b0', size: 42 });
    ksign.position.set(0, 3.75, 2.56);
    keep.add(ksign);
    g.add(keep);

    // ---- Avlu: kuyu, pazar tezgâhı, talim kuklası, meşaleler, fıçılar ----
    // kuyu
    const well = new T.Group();
    well.position.set(-5.3, 0, 1.3);
    well.add(C(0.8, 0.9, 1.0, 10, 0x8f8a80, { y: 0.5 }));
    well.add(C(0.62, 0.62, 0.08, 10, 0x2b3a44, { y: 1.0, studs: false }));
    well.add(C(0.08, 0.08, 2.2, 6, 0x6b4423, { x: -0.72, y: 1.6 }));
    well.add(C(0.08, 0.08, 2.2, 6, 0x6b4423, { x: 0.72, y: 1.6 }));
    well.add(B(1.8, 0.14, 1.2, 0x8a3b2e, { y: 2.72, rx: 0.0 }));
    well.add(C(0.1, 0.1, 1.3, 6, 0x5b3a1e, { y: 2.15, rz: Math.PI / 2 }));
    g.add(well);
    // pazar tezgâhı
    const stall = new T.Group();
    stall.position.set(5.4, 0, 1.6);
    [[-1.0, -0.7], [1.0, -0.7], [-1.0, 0.7], [1.0, 0.7]].forEach(function (p) {
      stall.add(C(0.07, 0.08, 2.1, 6, 0x6b4423, { x: p[0], y: 1.05, z: p[1] }));
    });
    stall.add(B(2.4, 0.14, 1.9, 0xb03a2e, { y: 2.2, rx: 0.12 }));
    stall.add(B(0.6, 0.16, 1.9, 0xe8dcc0, { y: 2.22, rx: 0.12, x: 0.5 }));
    stall.add(B(0.6, 0.16, 1.9, 0xe8dcc0, { y: 2.22, rx: 0.12, x: -0.5 }));
    stall.add(B(2.0, 0.12, 0.9, 0x9a6b3f, { y: 0.95 }));
    stall.add(B(0.4, 0.5, 0.4, 0x8a5a2b, { x: -0.5, y: 1.26, z: 0.1 }));
    stall.add(S(0.22, 0xc0392b, { x: 0.4, y: 1.18, z: 0.15, seg: 8, seg2: 6 }));
    g.add(stall);
    // talim kuklası
    const dummy = new T.Group();
    dummy.position.set(-5.9, 0, -4.2);
    dummy.add(C(0.1, 0.12, 1.9, 6, 0x6b4423, { y: 0.95 }));
    dummy.add(B(1.3, 0.14, 0.14, 0x6b4423, { y: 1.45 }));
    dummy.add(S(0.3, 0xd9b38c, { y: 1.95, seg: 8, seg2: 6 }));
    dummy.add(B(0.6, 0.7, 0.3, 0x8a6b45, { y: 1.15 }));
    g.add(dummy);
    // meşaleler
    g.add(torchPost(-1.7, -4.9, refs.flames));
    g.add(torchPost(1.7, -4.9, refs.flames));
    g.add(torchPost(-1.7, -2.9, refs.flames));
    g.add(torchPost(1.7, -2.9, refs.flames));
    // fıçı ve sandıklar
    g.add(barrel(-6.9, 3.6, 0x6b4423));
    g.add(barrel(-6.2, 3.8, 0x6b4423));
    g.add(barrel(6.8, -4.8, 0x4a3524));
    g.add(crate(6.6, 0, -3.4, 0.9, 0.3));
    g.add(crate(5.6, 0, -3.6, 0.7, -0.2));
    g.add(crate(-3.4, 0, 3.4, 0.85, 0.5));
    g.add(crate(2.4, 0, 3.5, 0.8, -0.4));

    return { group: g, refs: refs };
  }

  Z._stages = Z._stages || {};
  Z._stages[1] = stage1;
  Z._stages[2] = stage2;
  Z._stages[3] = stage3;

  Z.ModelsBaseA = {
    sandbag: sandbag, crate: crate, barrel: barrel, sandbagArc: sandbagArc,
    torchPost: torchPost, railing: railing
  };
})(window.ZBD);
