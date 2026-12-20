/* ============================================================
   ÜS MODELLERİ B (models_bases_b.js) — Aşama 4, 5 + Çevre
   Askeri Üs → Hava Üssü + orman, gökyüzü, pist dokusu
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const M = Z.Models;
  const B = M.B, C = M.C, S = M.S, Cone = M.Cone, T = THREE;
  const A = Z.ModelsBaseA;

  /* ---------- Ortak: hangar (yarım silindir) ---------- */
  function hangar(cx, cz, r, len, color, signText) {
    const hg = new T.Group();
    hg.position.set(cx, 0.08, cz);
    const geo = new T.CylinderGeometry(r, r, len, 16, 1, true, 0, Math.PI);
    geo.rotateX(Math.PI / 2); geo.rotateZ(Math.PI / 2);
    const shell = new T.Mesh(geo, M.lam(color, { side: T.DoubleSide }));
    hg.add(shell);
    const capGeo = new T.CircleGeometry(r, 16, 0, Math.PI);
    const front = new T.Mesh(capGeo, M.basic(0x23282c));
    front.position.z = len / 2 - 0.03;
    hg.add(front);
    const back = new T.Mesh(capGeo, M.lam(0x4e5852, { studs: false }));
    back.position.z = -len / 2 + 0.03; back.rotation.y = Math.PI;
    hg.add(back);
    // oluklu kaburga kemerleri
    const ribMat = M.lam(0x4f5a55, { studs: false });
    for (let i = 0; i < 4; i++) {
      const rib = new T.Mesh(new T.TorusGeometry(r + 0.03, 0.07, 5, 18, Math.PI), ribMat);
      rib.position.z = -len / 2 + (i + 0.5) * len / 4;
      hg.add(rib);
    }
    // açık kapı çerçevesi + kıvrılmış kepenk + sıcak ışık
    hg.add(B(r * 1.56, r * 1.2, 0.2, 0x2b3136, { y: r * 0.6, z: len / 2 + 0.02 }));
    hg.add(B(r * 1.62, 0.34, 0.34, 0x99a49a, { y: r * 1.2, z: len / 2 + 0.12 }));
    hg.add(B(0.26, r * 1.2, 0.3, 0x6d786f, { x: -r * 0.8, y: r * 0.6, z: len / 2 + 0.1 }));
    hg.add(B(0.26, r * 1.2, 0.3, 0x6d786f, { x: r * 0.8, y: r * 0.6, z: len / 2 + 0.1 }));
    hg.add(B(r * 1.4, 0.18, 0.08, 0xffd97a, { y: r * 1.06, z: len / 2 + 0.2, basic: true }));
    // içeride parlayan ekipman silueti
    hg.add(B(r * 0.8, r * 0.5, 0.1, 0x3c4a52, { y: r * 0.3, z: len / 2 + 0.15 }));
    if (signText) {
      const sp = M.textPlane(signText, r * 1.1, 0.42, { w: 256, h: 64, bg: '#2b3a33', fg: '#ffe08a', size: 40 });
      sp.position.set(0, r * 1.5, len / 2 + 0.24);
      sp.rotation.x = -0.22;
      hg.add(sp);
    }
    return hg;
  }

  /* ---------- Ortak: radar çanağı ---------- */
  function radarDish() {
    const rg = new T.Group();
    const bowl = S(1.05, 0xdfe5ea, { seg: 14, seg2: 8, thetaStart: 0, thetaLen: 1.15, side: T.DoubleSide });
    bowl.rotation.x = 0.95;
    rg.add(bowl);
    const rod = C(0.035, 0.035, 0.95, 6, 0x8a9298, { rx: 0.95, x: 0, y: 0.24, z: 0.42, studs: false });
    rg.add(rod);
    rg.add(S(0.1, 0xff3b30, { y: 0.5, z: 0.8, seg: 8, seg2: 6, basic: true }));
    rg.add(B(0.3, 0.3, 0.3, 0x5a636a, { y: -0.28, z: -0.25 }));
    return rg;
  }

  function helipadMesh(x, z, size) {
    const tex = M.makeCanvasTexture('helipad', 128, 128, function (c, w, h) {
      c.fillStyle = '#4c5a50'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#f2c230'; c.lineWidth = 7;
      c.beginPath(); c.arc(w / 2, h / 2, 46, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#f5f7f9';
      c.fillRect(38, 34, 13, 60); c.fillRect(77, 34, 13, 60); c.fillRect(38, 57, 52, 14);
    });
    const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshLambertMaterial({ map: tex }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.1, z);
    return m;
  }

  function lampPost(x, z, h) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.add(B(0.5, 0.2, 0.5, 0x4a5258, { y: 0.1 }));
    g.add(C(0.08, 0.11, h, 6, 0x3a4248, { y: h / 2 }));
    g.add(B(1.1, 0.1, 0.12, 0x3a4248, { y: h + 0.05 }));
    g.add(B(0.42, 0.14, 0.3, 0x2f363b, { x: -0.48, y: h - 0.05 }));
    g.add(B(0.42, 0.14, 0.3, 0x2f363b, { x: 0.48, y: h - 0.05 }));
    g.add(B(0.34, 0.05, 0.24, 0xffe08a, { x: -0.48, y: h - 0.14, basic: true }));
    g.add(B(0.34, 0.05, 0.24, 0xffe08a, { x: 0.48, y: h - 0.14, basic: true }));
    return g;
  }

  /* ============================================================
     AŞAMA 4 — ASKERİ ÜS
     ============================================================ */
  function stage4() {
    const g = new T.Group();
    const refs = { flames: [], flags: [], beacon: null, radarDish: null };
    const H = 3.5, wallC = 0x6f7a80, capC = 0x59646b, pillC = 0x808a90;

    g.add(B(20.4, 0.08, 14.5, 0x8d9499, { y: 0.04, z: -2.05, noAnim: true }));

    // ---- Surlar ----
    g.add(B(8.0, H, 0.6, wallC, { x: -6.2, y: H / 2, z: -9.0 }));
    g.add(B(8.0, H, 0.6, wallC, { x: 6.2, y: H / 2, z: -9.0 }));
    g.add(B(8.1, 0.16, 0.78, capC, { x: -6.2, y: H + 0.08, z: -9.0 }));
    g.add(B(8.1, 0.16, 0.78, capC, { x: 6.2, y: H + 0.08, z: -9.0 }));
    g.add(B(0.6, H, 13.9, wallC, { x: -9.9, y: H / 2, z: -2.05 }));
    g.add(B(0.6, H, 13.9, wallC, { x: 9.9, y: H / 2, z: -2.05 }));
    g.add(B(0.78, 0.16, 14.0, capC, { x: -9.9, y: H + 0.08, z: -2.05 }));
    g.add(B(0.78, 0.16, 14.0, capC, { x: 9.9, y: H + 0.08, z: -2.05 }));
    g.add(B(20.4, H, 0.6, wallC, { y: H / 2, z: 4.9 }));
    g.add(B(20.5, 0.16, 0.78, capC, { y: H + 0.08, z: 4.9 }));
    // duvar dibi koyu bant + payandalar
    g.add(B(8.04, 0.35, 0.64, 0x59646b, { x: -6.2, y: 0.175, z: -9.0, studs: false }));
    g.add(B(8.04, 0.35, 0.64, 0x59646b, { x: 6.2, y: 0.175, z: -9.0, studs: false }));
    [-10.0, -7.25, -4.35, 4.35, 7.25, 10.0].forEach(function (px) {
      g.add(B(0.7, 3.75, 0.32, pillC, { x: px, y: 1.875, z: -9.42 }));
      g.add(B(0.82, 0.2, 0.44, capC, { x: px, y: 3.85, z: -9.42 }));
    });
    [-9.9, 9.9].forEach(function (px) {
      g.add(B(0.78, 3.8, 0.8, pillC, { x: px, y: 1.9, z: -9.0 }));
      g.add(B(0.78, 3.8, 0.8, pillC, { x: px, y: 1.9, z: 4.9 }));
    });

    // ---- Ana kapı binası ----
    const gh = new T.Group();
    gh.position.set(0, 0, -8.95);
    gh.add(B(4.4, 4.2, 1.0, 0x7c868c, { y: 2.1 }));
    gh.add(B(4.7, 0.22, 1.3, 0x5c666c, { y: 4.3 }));
    gh.add(B(3.9, 0.5, 0.08, 0x8fd8ff, { y: 2.3, z: 0.53, basic: true }));
    for (let i = 0; i < 5; i++) gh.add(B(0.1, 0.56, 0.12, 0x3a4248, { x: -1.7 + i * 0.85, y: 2.3, z: 0.54, studs: false }));
    gh.add(B(4.3, 0.34, 0.1, 0xf2c230, { y: 0.62, z: 0.52, studs: false }));
    for (let i = 0; i < 5; i++) gh.add(B(0.42, 0.36, 0.12, 0x22262a, { x: -1.7 + i * 0.85, y: 0.62, z: 0.53, studs: false }));
    const gs = M.textPlane('KARARGÂH 07', 3.5, 0.62, { w: 384, h: 64, bg: '#22302a', fg: '#ffe08a', border: '#ffe08a', bw: 3, size: 38 });
    gs.position.set(0, 3.3, 0.52);
    gh.add(gs);
    // çelik kapı (dış taraf)
    gh.add(B(4.0, 2.8, 0.22, 0x4a545c, { y: 1.4, z: -0.35 }));
    for (let i = 0; i < 5; i++) gh.add(B(0.14, 2.8, 0.26, 0x363f46, { x: -1.6 + i * 0.8, y: 1.4, z: -0.36, studs: false }));
    g.add(gh);

    // ---- Hangarlar ----
    g.add(hangar(-5.8, 1.3, 3.1, 6.2, 0x7d8b7a, 'HANGAR 1'));
    g.add(hangar(5.9, 1.7, 2.4, 4.6, 0x7a8794, 'GARAJ'));

    // ---- Komuta binası + radar ----
    const cp = new T.Group();
    cp.position.set(0.2, 0, 2.0);
    cp.add(B(3.4, 2.4, 2.4, 0x8a9298, { y: 1.2 }));
    cp.add(B(3.8, 0.24, 2.8, 0x6b747a, { y: 2.52 }));
    cp.add(B(0.82, 1.6, 0.1, 0x4a4e52, { y: 0.8, z: 1.21 }));
    cp.add(B(0.78, 0.46, 0.08, 0x8fd8ff, { x: -0.95, y: 1.5, z: 1.22, basic: true }));
    cp.add(B(0.78, 0.46, 0.08, 0x8fd8ff, { x: 0.95, y: 1.5, z: 1.22, basic: true }));
    cp.add(B(1.0, 0.12, 0.9, 0x9aa1a6, { y: 2.7, z: -0.5 }));
    cp.add(C(0.12, 0.17, 1.5, 8, 0x5a636a, { y: 3.35 }));
    const dish = radarDish();
    dish.position.set(0, 4.25, 0);
    const dishMount = new T.Group();
    dishMount.add(dish);
    cp.add(dishMount);
    refs.radarDish = dishMount;
    cp.add(C(0.05, 0.06, 1.3, 6, 0xd0d4d8, { x: 1.3, y: 3.3, z: 0.9, studs: false }));
    refs.beacon = S(0.13, 0xff3b30, { x: 1.3, y: 4.0, z: 0.9, seg: 8, seg2: 6, basic: true });
    cp.add(refs.beacon);
    g.add(cp);

    // ---- Zırhlı araç (tank) ----
    const tank = new T.Group();
    tank.position.set(5.7, 0.08, -4.4);
    tank.add(B(3.0, 1.0, 4.4, 0x55603f, { y: 1.05 }));
    tank.add(B(0.64, 0.95, 4.95, 0x252925, { x: -1.5, y: 0.6 }));
    tank.add(B(0.64, 0.95, 4.95, 0x252925, { x: 1.5, y: 0.6 }));
    [-1.62, -0.56, 0.5, 1.56].forEach(function (wz) {
      tank.add(C(0.36, 0.36, 0.72, 10, 0x3d433d, { x: -1.5, y: 0.58, z: wz, rz: Math.PI / 2 }));
      tank.add(C(0.36, 0.36, 0.72, 10, 0x3d433d, { x: 1.5, y: 0.58, z: wz, rz: Math.PI / 2 }));
    });
    tank.add(B(2.4, 0.16, 1.6, 0x4a5540, { y: 1.6, z: -1.2 }));
    tank.add(C(1.0, 1.28, 0.72, 8, 0x5d6946, { y: 1.92, z: 0.15 }));
    tank.add(C(0.42, 0.42, 0.16, 8, 0x4a5540, { y: 2.34, z: 0.3 }));
    tank.add(M.cylZ(0.1, 0.12, 3.3, 8, 0x3f4a33, { y: 2.0, z: -2.3 }));
    tank.add(M.cylZ(0.15, 0.15, 0.42, 8, 0x333c2b, { y: 2.0, z: -3.9 }));
    tank.add(B(0.05, 0.9, 0.05, 0x2f3630, { x: -0.8, y: 2.75, z: 0.5, rx: 0.2, studs: false }));
    tank.add(B(1.2, 0.34, 0.7, 0x4a5540, { y: 1.42, z: 1.9 }));
    tank.add(M.blobShadow(2.7, 0.26));
    g.add(tank);

    // ---- Heliport ----
    g.add(helipadMesh(-1.7, -5.3, 4.8));
    [[-3.9, -7.5], [0.5, -7.5], [-3.9, -3.1], [0.5, -3.1]].forEach(function (p) {
      g.add(B(0.16, 0.14, 0.16, 0x7dffb0, { x: p[0], y: 0.16, z: p[1], basic: true }));
    });

    // ---- Ağır makineli mevzii ----
    const nest = new T.Group();
    nest.position.set(-6.6, 0, -5.3);
    nest.add(A.sandbagArc(0, 0, 1.5, 7, 2, Math.PI));
    nest.add(C(0.07, 0.09, 1.05, 6, 0x2f363b, { y: 0.9, z: 0.1, rx: 0.3 }));
    nest.add(C(0.07, 0.09, 1.05, 6, 0x2f363b, { x: 0.3, y: 0.9, z: 0.1, rz: 0.3, rx: 0.3 }));
    nest.add(C(0.07, 0.09, 1.05, 6, 0x2f363b, { x: -0.3, y: 0.9, z: 0.1, rz: -0.3, rx: 0.3 }));
    nest.add(B(0.2, 0.24, 1.0, 0x3a4248, { y: 1.12, z: -0.1 }));
    nest.add(M.cylZ(0.05, 0.05, 1.1, 6, 0x22262a, { y: 1.14, z: -1.1 }));
    nest.add(B(0.34, 0.3, 0.4, 0x4a5238, { x: 0.28, y: 1.0, z: 0.1 }));
    g.add(nest);

    // ---- Bayrak, direkler, eşyalar ----
    const fp = M.flagPole(2.6, 0, -3.1, 6.2, 2.0, 1.33);
    refs.flags.push(fp.userData.flag);
    g.add(fp);
    g.add(lampPost(-3.2, -6.6));
    g.add(lampPost(3.2, -6.6));
    g.add(lampPost(-3.4, -1.6));
    g.add(lampPost(3.4, -1.6));
    // dış mevziler
    g.add(A.sandbagArc(3.6, -10.3, 1.15, 5, 2, Math.PI));
    g.add(A.sandbagArc(-3.6, -10.3, 1.15, 5, 2, Math.PI));
    // avlu eşyaları
    g.add(A.crate(3.0, 0, 3.6, 0.95, 0.2));
    g.add(A.crate(2.1, 0, 3.8, 0.75, -0.3));
    g.add(A.barrel(9.0, -3.8, 0x8a4a2a));
    g.add(A.barrel(9.0, -2.9, 0x3d6b4a));
    g.add(A.barrel(-9.0, 1.2, 0x3d5a80));
    // kum torbası iç barikatlar
    for (let i = 0; i < 4; i++) g.add(A.sandbag(-3.6 + i * 0.78, 0, -2.9, 0.08 + i * 0.05));
    for (let i = 0; i < 3; i++) g.add(A.sandbag(-3.2 + i * 0.78, 0.3, -2.88, 0.04, 0xb8a878));

    return { group: g, refs: refs };
  }

  /* ============================================================
     AŞAMA 5 — HAVA ÜSSÜ + UÇUŞ PİSTİ
     ============================================================ */
  function runwayTexture() {
    const t = M.makeCanvasTexture('runway', 256, 64, function (x, w, h) {
      x.fillStyle = '#3b4047'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
        x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      x.fillStyle = '#e9edf0';
      x.fillRect(0, 4, w, 3); x.fillRect(0, h - 7, w, 3);
      x.fillRect(100, h / 2 - 3.5, 58, 7);
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(28, 20, 42, 3); x.fillRect(152, 40, 48, 3);
    }, { repeat: true });
    t.repeat.set(10, 1);
    t.needsUpdate = true;
    return t;
  }

  function stage5() {
    const g = new T.Group();
    const refs = { flames: [], flags: [], beacon: null, radarDish: null, jet: null, heli: null, bomber: null };
    const H = 3.3, wallC = 0x757f86, capC = 0x5a646b, pillC = 0x868f96;

    // ---- Uçuş pisti (ön tarafta, sur dışında) ----
    const runMat = new T.MeshLambertMaterial({ map: runwayTexture() });
    const runway = new T.Mesh(new T.PlaneGeometry(66, 4.6), runMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.045, -7.7);
    runway.userData.noAnim = true;
    g.add(runway);
    // eşik şeritleri + pist numaraları
    [-30.6, 30.6].forEach(function (ex) {
      for (let i = 0; i < 6; i++) g.add(B(1.7, 0.03, 0.3, 0xf0f2f4, { x: ex, y: 0.062, z: -9.3 + i * 0.64, studs: false, noAnim: true, basic: true }));
    });
    [-27.6, 27.6].forEach(function (tx, idx) {
      const num = M.textPlane(idx === 0 ? '18' : '36', 2.3, 2.3, { w: 128, h: 128, fg: '#e8ecef', size: 112 });
      num.rotation.x = -Math.PI / 2;
      num.position.set(tx, 0.065, -7.7);
      num.userData.noAnim = true;
      g.add(num);
    });
    // pist kenar ışıkları
    for (let i = 0; i < 13; i++) {
      const lx = -30 + i * 5;
      g.add(B(0.18, 0.13, 0.18, i % 2 ? 0x7dffb0 : 0x7fe0ff, { x: lx, y: 0.12, z: -5.52, basic: true, noAnim: true }));
      g.add(B(0.18, 0.13, 0.18, i % 2 ? 0xffe08a : 0x7dffb0, { x: lx, y: 0.12, z: -9.88, basic: true, noAnim: true }));
    }
    // taksi/apron bağlantısı
    g.add(B(10.6, 0.06, 1.0, 0x4b5159, { y: 0.05, z: -5.05, noAnim: true }));

    // ---- Ana saha ----
    g.add(B(24.6, 0.08, 9.4, 0x8b9297, { y: 0.04, z: -0.05, noAnim: true }));

    // ---- Surlar ----
    g.add(B(9.6, H, 0.55, wallC, { x: -7.4, y: H / 2, z: -4.35 }));
    g.add(B(9.6, H, 0.55, wallC, { x: 7.4, y: H / 2, z: -4.35 }));
    g.add(B(9.7, 0.15, 0.7, capC, { x: -7.4, y: H + 0.075, z: -4.35 }));
    g.add(B(9.7, 0.15, 0.7, capC, { x: 7.4, y: H + 0.075, z: -4.35 }));
    g.add(B(0.55, H, 8.45, wallC, { x: -11.9, y: H / 2, z: -0.125 }));
    g.add(B(0.55, H, 8.45, wallC, { x: 11.9, y: H / 2, z: -0.125 }));
    g.add(B(0.7, 0.15, 8.55, capC, { x: -11.9, y: H + 0.075, z: -0.125 }));
    g.add(B(0.7, 0.15, 8.55, capC, { x: 11.9, y: H + 0.075, z: -0.125 }));
    g.add(B(24.4, H, 0.55, wallC, { y: H / 2, z: 4.1 }));
    g.add(B(24.5, 0.15, 0.7, capC, { y: H + 0.075, z: 4.1 }));
    g.add(B(0.6, 0.34, 9.64, 0x5a646b, { x: -11.94, y: 0.17, z: -0.125, studs: false }));
    g.add(B(0.6, 0.34, 9.64, 0x5a646b, { x: 11.94, y: 0.17, z: -0.125, studs: false }));

    // ---- Ana kapı / kule binası ----
    const gh = new T.Group();
    gh.position.set(0, 0, -4.45);
    gh.add(B(5.2, 4.1, 1.0, 0x7a848a, { y: 2.05 }));
    gh.add(B(5.5, 0.2, 1.3, 0x5c666c, { y: 4.2 }));
    gh.add(B(4.7, 0.52, 0.08, 0x7fd4ff, { y: 2.2, z: 0.53, basic: true }));
    for (let i = 0; i < 6; i++) gh.add(B(0.1, 0.58, 0.12, 0x384047, { x: -1.95 + i * 0.78, y: 2.2, z: 0.54, studs: false }));
    const gs = M.textPlane('HAVA ÜSSÜ 05', 4.1, 0.68, { w: 384, h: 64, bg: '#1d2b38', fg: '#ffe08a', border: '#6fd3ff', bw: 3, size: 38 });
    gs.position.set(0, 3.3, 0.52);
    gh.add(gs);
    for (let i = 0; i < 5; i++) {
      const xx = -2.1 + i * 1.05;
      gh.add(B(0.34, 0.34, 0.1, i % 2 ? 0x22262a : 0xf2c230, { x: xx, y: 0.56, z: 0.52, studs: false }));
    }
    gh.add(B(4.3, 2.7, 0.2, 0x4a545c, { y: 1.35, z: -0.36 }));
    for (let i = 0; i < 6; i++) gh.add(B(0.13, 2.7, 0.24, 0x363f46, { x: -1.8 + i * 0.72, y: 1.35, z: -0.37, studs: false }));
    g.add(gh);

    // ---- Hangarlar ----
    g.add(hangar(-7.3, 0.9, 3.0, 6.0, 0x7f8c8f, 'HANGAR A'));
    g.add(hangar(-0.7, 2.0, 2.1, 4.0, 0x77848c, 'HANGAR B'));

    // ---- Kontrol kulesi ----
    const tw = new T.Group();
    tw.position.set(8.7, 0, 1.5);
    tw.add(B(2.3, 7.0, 2.3, 0x9aa1a6, { y: 3.5 }));
    tw.add(B(2.36, 0.65, 2.36, 0xd94a3a, { y: 4.9 }));
    tw.add(B(2.5, 0.3, 2.5, 0x6c757c, { y: 7.05 }));
    tw.add(B(3.3, 1.7, 3.3, 0x6c757c, { y: 7.9 }));
    tw.add(B(3.38, 0.85, 3.38, 0x7fd4ff, { y: 8.0, basic: true }));
    [[-1.62, -1.62], [1.62, -1.62], [-1.62, 1.62], [1.62, 1.62]].forEach(function (p) {
      tw.add(B(0.18, 1.7, 0.18, 0x3b4248, { x: p[0], y: 7.9, z: p[1] }));
    });
    tw.add(B(3.7, 0.28, 3.7, 0x555c61, { y: 8.88 }));
    tw.add(C(0.06, 0.09, 1.9, 6, 0xcfd4d8, { y: 9.95, studs: false }));
    tw.add(C(0.2, 0.24, 0.3, 8, 0x3b4248, { y: 10.9 }));
    refs.beacon = S(0.22, 0xff3b30, { y: 11.18, seg: 10, seg2: 7, basic: true });
    tw.add(refs.beacon);
    // çatıda küçük radar
    tw.add(C(0.07, 0.09, 0.8, 6, 0x5a636a, { x: -1.2, y: 9.4, z: -1.2 }));
    const d2 = radarDish();
    d2.scale.setScalar(0.55);
    d2.position.set(-1.2, 9.95, -1.2);
    const dm2 = new T.Group(); dm2.add(d2);
    tw.add(dm2);
    refs.radarDish = dm2;
    g.add(tw);

    // ---- Yakıt tankları ----
    const fuel = new T.Group();
    fuel.position.set(4.3, 0, 3.0);
    fuel.add(B(3.7, 0.18, 2.3, 0x7d848a, { y: 0.09 }));
    [-0.9, 0.9].forEach(function (fx) {
      fuel.add(C(0.85, 0.85, 2.3, 12, 0xe8ecef, { x: fx, y: 1.32 }));
      fuel.add(S(0.85, 0xe8ecef, { x: fx, y: 2.47, seg: 12, seg2: 6 }));
      fuel.add(C(0.87, 0.87, 0.34, 12, 0xd94a3a, { x: fx, y: 2.0, studs: false }));
      fuel.add(C(0.88, 0.88, 0.16, 12, 0x9aa1a6, { x: fx, y: 1.0, studs: false }));
    });
    fuel.add(C(0.07, 0.07, 1.2, 6, 0x8a9298, { y: 0.35, z: -1.15, rz: Math.PI / 2 }));
    fuel.add(B(0.8, 0.6, 0.6, 0xd9a520, { x: 1.9, y: 0.45, z: 0.2 }));
    g.add(fuel);

    // ---- Heliport + park halindeki helikopter ----
    g.add(helipadMesh(8.7, -1.95, 4.4));
    const heli = M.buildHeli();
    heli.group.position.set(8.7, 0.28, -1.95);
    heli.group.rotation.y = Math.PI;
    g.add(heli.group);
    refs.heli = heli;

    // ---- Pistte park halindeki uçaklar ----
    const jet = M.buildF16();
    jet.group.position.set(Z.AIRFIELD.jetParkX, 0.86, Z.AIRFIELD.z);
    jet.group.rotation.y = Math.PI / 2;
    g.add(jet.group);
    refs.jet = jet;

    const bomber = M.buildBomber();
    bomber.group.position.set(Z.AIRFIELD.bomberParkX, 0.95, Z.AIRFIELD.z);
    bomber.group.rotation.y = -Math.PI / 2;
    g.add(bomber.group);
    refs.bomber = bomber;

    // ---- Çekici, füze arabası, rüzgâr gülü, bayrak, direkler ----
    const tug = new T.Group();
    tug.position.set(-4.7, 0, -3.1);
    tug.add(B(1.3, 0.6, 2.0, 0xd9a520, { y: 0.62 }));
    tug.add(B(1.32, 0.16, 2.02, 0x2a2e31, { y: 0.42, studs: false }));
    tug.add(B(0.95, 0.75, 0.85, 0x3a4248, { y: 1.25, z: -0.35 }));
    tug.add(B(0.85, 0.4, 0.06, 0x8fd8ff, { y: 1.32, z: 0.09, basic: true }));
    [[-0.7, 0.65], [0.7, 0.65], [-0.7, -0.65], [0.7, -0.65]].forEach(function (p) {
      tug.add(C(0.26, 0.26, 0.2, 8, 0x1e2022, { x: p[0], y: 0.26, z: p[1], rz: Math.PI / 2, studs: false }));
    });
    g.add(tug);

    const cart = new T.Group();
    cart.position.set(-10.5, 0, -2.9);
    cart.add(B(1.5, 0.24, 2.7, 0x4a5238, { y: 0.62 }));
    [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]].forEach(function (p) {
      cart.add(C(0.3, 0.3, 0.18, 8, 0x1e2022, { x: p[0], y: 0.3, z: p[1], rz: Math.PI / 2, studs: false }));
    });
    [-0.36, 0.36].forEach(function (mx) {
      cart.add(M.cylZ(0.13, 0.13, 2.5, 8, 0xeef1f4, { x: mx, y: 1.02, z: 0.05 }));
      cart.add(Cone(0.13, 0.4, 8, 0xd93a3a, { x: mx, y: 1.02, z: 1.5, rx: Math.PI / 2, studs: false }));
      cart.add(M.cylZ(0.14, 0.14, 0.12, 8, 0x3a4248, { x: mx, y: 1.02, z: -1.2, studs: false }));
    });
    g.add(cart);

    // rüzgâr gülü
    const wsPole = C(0.07, 0.1, 5.6, 6, 0xcfd4d8, { x: -11.0, y: 2.8, z: 3.3 });
    g.add(wsPole);
    g.add(C(0.3, 0.12, 1.3, 8, 0xe67e22, { x: -10.3, y: 5.4, z: 3.3, rz: Math.PI / 2, basic: false }));
    g.add(C(0.11, 0.11, 0.1, 8, 0xffffff, { x: -10.24, y: 5.4, z: 3.3, rz: Math.PI / 2, studs: false }));

    const fp = M.flagPole(-2.4, 0, -2.9, 6.0, 2.0, 1.33);
    refs.flags.push(fp.userData.flag);
    g.add(fp);
    g.add(lampPost(-4.9, -2.0));
    g.add(lampPost(4.4, -1.8));
    g.add(lampPost(2.3, 3.4));

    // eşyalar
    g.add(A.crate(2.6, 0, 3.5, 0.85, 0.2));
    g.add(A.crate(-3.7, 0, 3.6, 0.8, -0.3));
    g.add(A.barrel(-3.0, -3.5, 0x8a4a2a));
    g.add(A.barrel(11.0, -3.8, 0x3d6b4a));
    g.add(A.sandbagArc(5.2, -5.1, 1.05, 4, 2, Math.PI));
    g.add(A.sandbagArc(-5.2, -5.1, 1.05, 4, 2, Math.PI));

    return { group: g, refs: refs };
  }

  Z._stages[4] = stage4;
  Z._stages[5] = stage5;

  /* ============================================================
     ÇEVRE — gökyüzü, çim, orman, kayalar
     ============================================================ */
  function skyTexture() {
    return M.makeCanvasTexture('sky', 16, 256, function (x, w, h) {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#3f8fe0');
      gr.addColorStop(0.45, '#84c6f5');
      gr.addColorStop(0.72, '#c9e8fb');
      gr.addColorStop(0.86, '#f3ecd6');
      gr.addColorStop(1, '#d9c9a3');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
  }

  function buildEnv(scene) {
    const g = new T.Group();
    // çim zemin
    const grassTex = M.makeCanvasTexture('studs_grass', 64, 64, function (x) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
      x.fillStyle = '#e2e2e2'; x.beginPath(); x.arc(32, 32, 17, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#f7f7f7'; x.beginPath(); x.arc(32, 30, 12, 0, Math.PI * 2); x.fill();
    }, { repeat: true });
    grassTex.repeat.set(72, 72);
    grassTex.needsUpdate = true;
    const ground = new T.Mesh(new T.PlaneGeometry(190, 190), new T.MeshLambertMaterial({ color: 0x63ab50, map: grassTex }));
    ground.rotation.x = -Math.PI / 2;
    g.add(ground);

    // toprak lekeleri (savaş alanı)
    const dirtMat = new T.MeshLambertMaterial({ color: 0x8b7a55 });
    [[0, -17, 9, 3.4], [-14, -22, 6, 2.4], [15, -23, 7, 2.6], [20, -10, 5, 2.2], [-21, -9, 5, 2.4]].forEach(function (d) {
      const m = new T.Mesh(new T.CircleGeometry(d[2], 18), dirtMat);
      m.rotation.x = -Math.PI / 2;
      m.scale.set(1, d[3] / d[2], 1);
      m.position.set(d[0], 0.012, d[1]);
      g.add(m);
    });

    // ağaçlar
    function tree(x, z, s) {
      const tg = new T.Group();
      tg.position.set(x, 0, z);
      tg.scale.setScalar(s);
      tg.add(C(0.32, 0.46, 2.4, 6, 0x6b4a2f, { y: 1.2 }));
      tg.add(Cone(2.2, 2.6, 7, 0x2e7d3c, { y: 3.3 }));
      tg.add(Cone(1.65, 2.2, 7, 0x38924a, { y: 5.0 }));
      tg.add(Cone(1.05, 1.7, 7, 0x46a656, { y: 6.4 }));
      return tg;
    }
    const forest = new T.Group();
    // üst kuşak (zombilerin geldiği orman)
    for (let i = 0; i < 15; i++) {
      const x = -40 + i * 5.7 + Z.rand(-1.5, 1.5);
      forest.add(tree(x, Z.rand(-45, -39), Z.rand(0.9, 1.5)));
    }
    for (let i = 0; i < 5; i++) forest.add(tree(Z.rand(-30, 30), Z.rand(-52, -47), Z.rand(1.1, 1.6)));
    // yan ormanlar
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 8; i++) {
        const z = -38 + i * 7.2 + Z.rand(-1.8, 1.8);
        forest.add(tree(s * Z.rand(31, 43), z, Z.rand(0.9, 1.5)));
      }
    }
    // arkadaki ağaçlar
    for (let i = 0; i < 9; i++) {
      const x = -36 + i * 9 + Z.rand(-2, 2);
      forest.add(tree(x, Z.rand(17, 26), Z.rand(0.9, 1.5)));
    }
    g.add(forest);

    // kayalar
    const rockMat = M.lam(0x8e9296, { studs: false });
    const rockGeo = new T.DodecahedronGeometry(1, 0);
    const rockPos = [[-12, -28, 1.1], [9, -30, 0.8], [22, -20, 1.3], [-24, -18, 1.0], [27, -3, 1.2], [-28, 2, 1.4], [24, 8, 0.9], [-20, 12, 1.1], [12, -36, 1.0], [-33, -12, 1.3], [34, -16, 1.1], [-8, 14, 0.8]];
    rockPos.forEach(function (p, i) {
      const r = new T.Mesh(rockGeo, rockMat);
      r.position.set(p[0], p[2] * 0.45, p[1]);
      r.scale.set(p[2], p[2] * 0.8, p[2] * 1.05);
      r.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      g.add(r);
    });
    // çalılar / çalı kümeleri
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.3;
      const rad = Z.rand(29, 34);
      const b = S(Z.rand(0.7, 1.1), i % 2 ? 0x3f8f4a : 0x4c9e57, { x: Math.cos(a) * rad, y: 0.45, z: -10 + Math.sin(a) * rad * 0.85, sy: 0.75, seg: 8, seg2: 6 });
      g.add(b);
    }
    // eski çit kalıntıları (savaş alanı kenarı)
    for (let i = 0; i < 6; i++) {
      g.add(C(0.09, 0.11, 1.2, 6, 0x6b4a2f, { x: -25 + i * 1.9, y: 0.6, z: -25.5, rz: Z.rand(-0.25, 0.25) }));
    }
    g.add(B(9.8, 0.12, 0.12, 0x7a5230, { x: -20.3, y: 0.85, z: -25.5, rz: 0.04 }));
    g.add(B(9.6, 0.12, 0.12, 0x7a5230, { x: -20.4, y: 0.45, z: -25.48, rz: -0.03 }));

    scene.add(g);
    return g;
  }

  function build(level) {
    const fn = Z._stages[level] || Z._stages[1];
    return fn();
  }

  Z.ModelsBase = { build: build, buildEnv: buildEnv, skyTexture: skyTexture, hangar: hangar, radarDish: radarDish, helipadMesh: helipadMesh };
})(window.ZBD);
