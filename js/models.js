/* ============================================================
   MODELLER (models.js) — Roblox tarzı bloklu 3D varlıklar
   Yardımcılar, oyuncu, zombiler, bekçiler, silahlar, taretler
   ve hava araçları burada prosedürel olarak üretilir.
   ============================================================ */
window.ZBD = window.ZBD || {};

(function (Z) {
  'use strict';
  const T = THREE;

  /* ---------------- Doku ve malzeme yardımcıları ---------------- */
  let _studTex = null;
  const _texCache = {};
  const _matCache = {};
  const _geoCache = {};

  function studTexture() {
    if (_studTex) return _studTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#e3e3e3'; x.beginPath(); x.arc(32, 32, 17, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#f7f7f7'; x.beginPath(); x.arc(32, 30, 12, 0, Math.PI * 2); x.fill();
    _studTex = new T.CanvasTexture(c);
    _studTex.wrapS = _studTex.wrapT = T.RepeatWrapping;
    _studTex.colorSpace = T.SRGBColorSpace;
    return _studTex;
  }

  function makeCanvasTexture(key, w, h, draw, opts) {
    if (_texCache[key]) return _texCache[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    draw(x, w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    if (opts && opts.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    _texCache[key] = t;
    return t;
  }

  function lam(color, o) {
    o = o || {};
    const studs = o.studs !== false && o.map !== false;
    const key = 'l' + color + '|' + (o.emissive || 0) + '|' + (o.ei || 1) + '|' + (studs ? 1 : 0) + '|' + (o.opacity || 1) + '|' + (o.side || 0);
    if (_matCache[key]) return _matCache[key];
    const p = { color: color };
    if (studs) p.map = studTexture();
    if (o.emissive) { p.emissive = o.emissive; p.emissiveIntensity = o.ei || 1; }
    if (o.opacity !== undefined && o.opacity < 1) { p.transparent = true; p.opacity = o.opacity; }
    if (o.side) p.side = o.side;
    if (o.depthWrite === false) p.depthWrite = false;
    const m = new T.MeshLambertMaterial(p);
    _matCache[key] = m;
    return m;
  }

  function basic(color, o) {
    o = o || {};
    const key = 'b' + color + '|' + (o.opacity || 1) + '|' + (o.side || 0) + '|' + (o.additive ? 1 : 0) + '|' + (o.depthWrite === false ? 0 : 1);
    if (_matCache[key]) return _matCache[key];
    const p = { color: color };
    if (o.opacity !== undefined && o.opacity < 1) { p.transparent = true; p.opacity = o.opacity; }
    if (o.side) p.side = o.side;
    if (o.additive) p.blending = T.AdditiveBlending;
    if (o.depthWrite === false) p.depthWrite = false;
    const m = new T.MeshBasicMaterial(p);
    _matCache[key] = m;
    return m;
  }

  function boxGeo(w, h, d, studs) {
    const key = (studs ? 's' : 'p') + '|' + w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2);
    let g = _geoCache[key];
    if (g) return g;
    g = new T.BoxGeometry(w, h, d);
    if (studs) {
      const arr = g.attributes.uv.array, S = 1.3;
      for (let i = 0; i < arr.length; i += 2) {
        const v = i / 2;
        let su, sv;
        if (v < 8) { su = d / S; sv = h / S; }
        else if (v < 16) { su = w / S; sv = d / S; }
        else { su = w / S; sv = h / S; }
        arr[i] *= su; arr[i + 1] *= sv;
      }
      g.attributes.uv.needsUpdate = true;
    }
    _geoCache[key] = g;
    return g;
  }

  function applyOpts(m, o) {
    o = o || {};
    if (o.x !== undefined || o.y !== undefined || o.z !== undefined) m.position.set(o.x || 0, o.y || 0, o.z || 0);
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    if (o.noAnim) m.userData.noAnim = true;
    if (o.sx || o.sy || o.sz) m.scale.set(o.sx || 1, o.sy || 1, o.sz || 1);
    return m;
  }

  // Blok kutu
  function B(w, h, d, color, o) {
    o = o || {};
    const studs = o.studs !== false;
    const mat = o.basic ? basic(color, o) : lam(color, { studs: studs, emissive: o.emissive, ei: o.ei, opacity: o.opacity, side: o.side, depthWrite: o.depthWrite });
    return applyOpts(new T.Mesh(boxGeo(w, h, d, studs && !o.basic), mat), o);
  }

  // Silindir (dikey eksen Y)
  function C(rt, rb, h, seg, color, o) {
    o = o || {};
    const mat = o.basic ? basic(color, o) : lam(color, { studs: o.studs === true, emissive: o.emissive, ei: o.ei, opacity: o.opacity, side: o.side });
    const g = new T.CylinderGeometry(rt, rb, h, seg || 10, 1, !!o.open, o.thetaStart || 0, o.thetaLen || Math.PI * 2);
    return applyOpts(new T.Mesh(g, mat), o);
  }

  // Küre
  function S(r, color, o) {
    o = o || {};
    const mat = o.basic ? basic(color, o) : lam(color, { studs: false, emissive: o.emissive, ei: o.ei, opacity: o.opacity, side: o.side });
    const g = new T.SphereGeometry(r, o.seg || 12, o.seg2 || 9, o.phiStart || 0, o.phiLen || Math.PI * 2, o.thetaStart || 0, o.thetaLen || Math.PI);
    return applyOpts(new T.Mesh(g, mat), o);
  }

  // Koni
  function Cone(r, h, seg, color, o) {
    o = o || {};
    const mat = o.basic ? basic(color, o) : lam(color, { studs: o.studs === true, emissive: o.emissive, ei: o.ei, opacity: o.opacity });
    const g = new T.ConeGeometry(r, h, seg || 10, 1, !!o.open, o.thetaStart || 0, o.thetaLen || Math.PI * 2);
    return applyOpts(new T.Mesh(g, mat), o);
  }

  function G() {
    const g = new T.Group();
    for (let i = 0; i < arguments.length; i++) if (arguments[i]) g.add(arguments[i]);
    return g;
  }

  function blobShadow(radius, opacity) {
    const g = new T.CircleGeometry(radius, 18);
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: opacity === undefined ? 0.28 : opacity, depthWrite: false }));
    m.position.y = 0.04;
    m.userData.noAnim = true;
    m.name = 'blob';
    return m;
  }

  /* ---------------- Metin / tabela dokuları ---------------- */
  function textTexture(text, o) {
    o = o || {};
    const w = o.w || 256, h = o.h || 64;
    const key = 'txt|' + text + '|' + w + 'x' + h + '|' + (o.bg || '') + '|' + (o.fg || '') + '|' + (o.size || '');
    return makeCanvasTexture(key, w, h, function (x) {
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); }
      if (o.border) { x.strokeStyle = o.border; x.lineWidth = o.bw || 4; x.strokeRect(2, 2, w - 4, h - 4); }
      x.fillStyle = o.fg || '#ffffff';
      x.font = '900 ' + (o.size || Math.floor(h * 0.56)) + 'px Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, w / 2, h / 2 + 2);
    });
  }

  function textPlane(text, w, h, o) {
    o = o || {};
    const tex = textTexture(text, o);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: !o.bg, side: o.doubleSide ? T.DoubleSide : T.FrontSide }));
    return m;
  }

  function flagTexture() {
    return makeCanvasTexture('turkflag', 96, 64, function (x, w, h) {
      x.fillStyle = '#e30a17'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(36, 32, 17, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#e30a17';
      x.beginPath(); x.arc(41.5, 32, 13.6, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 7 : 2.8;
        const a = -Math.PI / 2 + i * Math.PI / 5 + 0.35;
        const px = 57 + Math.cos(a) * r, py = 32 + Math.sin(a) * r;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.fill();
    });
  }

  function makeFlag(w, h) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: flagTexture(), side: T.DoubleSide }));
    return m;
  }

  // Direk + dalgalanan bayrak (basit salınım için userData.flag)
  function flagPole(x, y, z, height, fw, fh) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.add(C(0.06, 0.08, height, 6, 0xcfd4d8, { y: height / 2, studs: false }));
    g.add(S(0.11, 0xffd23f, { y: height + 0.05, seg: 8, seg2: 6, basic: true }));
    const f = makeFlag(fw || 1.5, fh || 1.0);
    f.position.set((fw || 1.5) / 2 + 0.06, height - (fh || 1.0) / 2 - 0.1, 0);
    g.add(f);
    g.userData.flag = f;
    return g;
  }

  /* ---------------- Yüz dokuları ---------------- */
  function playerFaceTex() {
    return makeCanvasTexture('face_player', 64, 64, function (x) {
      x.fillStyle = '#ffcc66'; x.fillRect(0, 0, 64, 64);
      x.fillStyle = '#1c1c1c';
      x.fillRect(17, 22, 8, 13); x.fillRect(39, 22, 8, 13);
      x.fillStyle = '#ffffff';
      x.fillRect(18, 23, 3, 4); x.fillRect(40, 23, 3, 4);
      x.strokeStyle = '#1c1c1c'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.arc(32, 38, 12, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
    });
  }

  function zombieFaceTex(skinCss, boss) {
    return makeCanvasTexture('face_z_' + skinCss + (boss ? '_b' : ''), 64, 64, function (x) {
      x.fillStyle = skinCss; x.fillRect(0, 0, 64, 64);
      // göz çukurları
      x.fillStyle = '#1f2a17';
      x.fillRect(14, 18, 13, 14); x.fillRect(37, 18, 13, 14);
      // parlayan kırmızı gözler
      x.fillStyle = boss ? '#ff3b1f' : '#ff5a3c';
      x.fillRect(18, 22, 6, 6); x.fillRect(41, 22, 6, 6);
      // ağız
      x.fillStyle = '#2a1414';
      if (boss) { x.fillRect(12, 40, 40, 16); }
      else { x.fillRect(18, 42, 28, 10); }
      x.fillStyle = '#f3efc8';
      for (let i = 0; i < 5; i++) x.fillRect(20 + i * 6, 42, 3.5, boss ? 6 : 5);
      if (boss) { x.fillStyle = '#ff3b1f'; x.fillRect(8, 34, 5, 3); x.fillRect(51, 34, 5, 3); }
    });
  }

  /* ---------------- SİLAHLAR (namlu +Z yönünde, tutamak orijinde) ---------------- */
  function cylZ(r1, r2, len, seg, color, o) {
    o = o || {};
    return C(r1, r2, len, seg, color, Object.assign({ rx: Math.PI / 2 }, o));
  }

  function buildWeapon(id) {
    const g = new T.Group();
    const muzzle = new T.Object3D();
    let spin = null;
    const dark = 0x262a2f, steel = 0x4a5158, wood = 0x9a6532;
    switch (id) {
      case 'bat': {
        g.add(cylZ(0.05, 0.045, 0.32, 8, 0x2b2b2b, { z: 0.02 }));
        g.add(cylZ(0.09, 0.06, 0.82, 10, 0xc98a4b, { z: 0.56 }));
        g.add(cylZ(0.095, 0.09, 0.06, 10, 0x7a4f22, { z: 0.95 }));
        muzzle.position.set(0, 0, 0.7);
        break;
      }
      case 'crowbar': {
        g.add(cylZ(0.05, 0.05, 1.05, 8, 0xb03a2e, { z: 0.4 }));
        g.add(B(0.11, 0.1, 0.3, 0xc0392b, { x: 0.06, z: 0.95, ry: 0.5, studs: false }));
        g.add(B(0.1, 0.08, 0.16, 0x9aa2aa, { x: 0.15, z: 1.05, ry: 0.9, studs: false }));
        muzzle.position.set(0, 0, 0.9);
        break;
      }
      case 'axe': {
        g.add(cylZ(0.05, 0.055, 1.05, 8, 0x8a5a2b, { z: 0.35 }));
        g.add(B(0.09, 0.42, 0.3, 0x8d99a6, { y: 0.12, z: 0.82, studs: false }));
        g.add(B(0.04, 0.5, 0.36, 0xe6edf2, { y: 0.12, z: 0.86, x: 0.015, studs: false }));
        g.add(Cone(0.11, 0.22, 6, 0x8d99a6, { x: -0.08, y: 0.12, z: 0.82, rz: Math.PI / 2, studs: false }));
        muzzle.position.set(0, 0, 0.9);
        break;
      }
      case 'pistol': {
        g.add(B(0.13, 0.19, 0.46, 0x2e3440, { y: 0.08, z: 0.08, studs: false }));
        g.add(B(0.12, 0.26, 0.15, 0x1f232b, { y: -0.09, z: -0.08, rx: 0.28, studs: false }));
        g.add(B(0.08, 0.08, 0.12, steel, { y: 0.09, z: 0.35, studs: false }));
        muzzle.position.set(0, 0.09, 0.42);
        break;
      }
      case 'shotgun': {
        g.add(cylZ(0.045, 0.045, 0.95, 8, dark, { y: 0.07, z: 0.42 }));
        g.add(B(0.12, 0.12, 0.28, wood, { y: -0.01, z: 0.42 }));
        g.add(B(0.14, 0.19, 0.36, 0x3d434b, { y: 0.03, z: -0.02, studs: false }));
        g.add(B(0.12, 0.24, 0.4, wood, { y: -0.07, z: -0.38, rx: -0.14 }));
        muzzle.position.set(0, 0.07, 0.92);
        break;
      }
      case 'smg': {
        g.add(B(0.12, 0.21, 0.58, 0x2b2f36, { y: 0.05, z: 0.14, studs: false }));
        g.add(B(0.08, 0.32, 0.11, 0x1c1f24, { y: -0.17, z: 0.2, rx: -0.12, studs: false }));
        g.add(B(0.07, 0.12, 0.32, 0x3a3f47, { y: 0.04, z: -0.28, studs: false }));
        g.add(cylZ(0.035, 0.035, 0.23, 6, steel, { y: 0.07, z: 0.53 }));
        g.add(B(0.09, 0.2, 0.11, 0x22262b, { y: -0.08, z: -0.06, rx: 0.2, studs: false }));
        muzzle.position.set(0, 0.07, 0.66);
        break;
      }
      case 'ak47': {
        g.add(B(0.11, 0.18, 0.62, 0x2b2f36, { y: 0.04, z: 0.12, studs: false }));
        g.add(B(0.1, 0.24, 0.42, wood, { y: -0.03, z: -0.38, rx: -0.1 }));
        g.add(B(0.13, 0.13, 0.3, wood, { y: 0.03, z: 0.48 }));
        g.add(B(0.08, 0.32, 0.14, 0x4a3626, { y: -0.2, z: 0.2, rx: -0.4 }));
        g.add(cylZ(0.04, 0.04, 0.36, 6, steel, { y: 0.07, z: 0.78 }));
        g.add(B(0.04, 0.13, 0.05, 0x333333, { y: 0.14, z: 0.9, studs: false }));
        g.add(B(0.09, 0.2, 0.11, 0x2a1f17, { y: -0.08, z: -0.08, rx: 0.25 }));
        muzzle.position.set(0, 0.07, 0.97);
        break;
      }
      case 'ar': {
        g.add(B(0.11, 0.19, 0.64, 0x3a4038, { y: 0.04, z: 0.12, studs: false }));
        g.add(B(0.1, 0.22, 0.4, 0x2f332d, { y: -0.01, z: -0.38, studs: false }));
        g.add(B(0.09, 0.28, 0.12, 0x24272a, { y: -0.17, z: 0.16, rx: 0.15, studs: false }));
        g.add(B(0.11, 0.12, 0.4, 0x2c3029, { y: 0.04, z: 0.58, studs: false }));
        g.add(cylZ(0.035, 0.035, 0.32, 6, 0x454c52, { y: 0.07, z: 0.91 }));
        g.add(B(0.09, 0.11, 0.26, 0x15181b, { y: 0.2, z: 0.14, studs: false }));
        g.add(B(0.09, 0.2, 0.11, 0x1f2326, { y: -0.08, z: -0.08, rx: 0.25, studs: false }));
        muzzle.position.set(0, 0.07, 1.08);
        break;
      }
      case 'lmg': {
        g.add(B(0.17, 0.24, 0.72, 0x30343a, { y: 0.04, z: 0.1, studs: false }));
        g.add(B(0.24, 0.3, 0.3, 0x4a5238, { y: -0.2, z: 0.06 }));
        g.add(cylZ(0.055, 0.055, 0.6, 8, 0x22262a, { y: 0.08, z: 0.76 }));
        g.add(B(0.12, 0.24, 0.36, 0x2a2d31, { y: -0.02, z: -0.42, studs: false }));
        g.add(B(0.04, 0.04, 0.42, 0x1d2023, { y: -0.06, z: 0.86, rx: 0.35, studs: false }));
        g.add(B(0.04, 0.04, 0.42, 0x1d2023, { y: -0.06, z: 0.86, rx: -0.35, x: 0.04, studs: false }));
        muzzle.position.set(0, 0.08, 1.08);
        break;
      }
      case 'flame': {
        g.add(B(0.14, 0.21, 0.56, 0x5a2a1e, { y: 0.03, z: 0.08 }));
        g.add(cylZ(0.13, 0.13, 0.44, 10, 0xc0392b, { y: -0.04, z: -0.32 }));
        g.add(cylZ(0.08, 0.08, 0.5, 8, 0x3d434b, { y: 0.06, z: 0.62 }));
        g.add(cylZ(0.11, 0.07, 0.12, 8, 0x22262a, { y: 0.06, z: 0.92 }));
        g.add(Cone(0.07, 0.22, 6, 0xffa62b, { y: 0.06 + 0.0, z: 1.05, rx: Math.PI / 2, basic: true }));
        g.add(B(0.09, 0.2, 0.11, 0x22262b, { y: -0.09, z: -0.06, rx: 0.2, studs: false }));
        muzzle.position.set(0, 0.06, 1.1);
        break;
      }
      case 'minigun': {
        g.add(B(0.24, 0.28, 0.52, 0x2f3338, { y: 0.04, z: 0.02, studs: false }));
        g.add(B(0.18, 0.22, 0.28, 0x4a5238, { y: -0.19, z: -0.02 }));
        g.add(B(0.1, 0.22, 0.12, 0x22262b, { y: -0.09, z: -0.16, rx: 0.25, studs: false }));
        spin = new T.Group();
        spin.position.set(0, 0.05, 0.28);
        const bg = new T.CylinderGeometry(0.035, 0.035, 0.78, 6);
        bg.rotateX(Math.PI / 2);
        const bm = lam(0x33383e, { studs: false });
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          const b = new T.Mesh(bg, bm);
          b.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.39);
          spin.add(b);
        }
        spin.add(cylZ(0.14, 0.14, 0.07, 10, 0x22262a, { z: 0.12 }));
        spin.add(cylZ(0.15, 0.15, 0.06, 10, 0x22262a, { z: 0.72 }));
        g.add(spin);
        muzzle.position.set(0, 0.05, 1.12);
        break;
      }
      case 'rocket': {
        g.add(cylZ(0.11, 0.11, 1.15, 10, 0x4f5b3a, { y: 0.13, z: 0.18 }));
        g.add(cylZ(0.135, 0.135, 0.1, 10, 0x3a4230, { y: 0.13, z: 0.74 }));
        g.add(cylZ(0.135, 0.135, 0.1, 10, 0x3a4230, { y: 0.13, z: -0.36 }));
        g.add(B(0.08, 0.22, 0.1, 0x22262b, { y: -0.03, z: 0.02, studs: false }));
        g.add(B(0.06, 0.14, 0.08, 0x22262b, { y: 0.31, z: 0.12, studs: false }));
        g.add(Cone(0.1, 0.28, 8, 0xd93a3a, { y: 0.13, z: 0.9, rx: Math.PI / 2, studs: false }));
        muzzle.position.set(0, 0.13, 1.1);
        break;
      }
      default: { // fists
        muzzle.position.set(0, 0, 0.35);
      }
    }
    g.add(muzzle);
    return { group: g, muzzle: muzzle, spin: spin };
  }

  /* ---------------- OYUNCU ---------------- */
  function buildPlayer() {
    const g = new T.Group();
    const skin = 0xffcc66, shirt = 0x2f7de1, pants = 0x2b3a55, capC = 0xd93a3a;
    const skinMat = lam(skin, { studs: false });
    const sideMat = lam(skin, { studs: true });
    const faceMat = new T.MeshBasicMaterial({ map: playerFaceTex() });

    function leg(x) {
      const lg = new T.Group();
      lg.position.set(x, 0.88, 0);
      lg.add(B(0.36, 0.84, 0.4, pants, { y: -0.42 }));
      lg.add(B(0.4, 0.18, 0.5, 0x262626, { y: -0.8, z: 0.05 }));
      return lg;
    }
    const legL = leg(-0.21), legR = leg(0.21);

    const torso = G(
      B(0.9, 0.86, 0.48, shirt, { y: 1.31 }),
      B(0.1, 0.86, 0.03, 0x1b4b8f, { y: 1.31, z: 0.25, studs: false }),
      B(0.92, 0.11, 0.52, 0x23272e, { y: 0.92 }),
      B(0.6, 0.6, 0.26, 0x7a5b3a, { y: 1.34, z: -0.37 }),
      B(0.62, 0.14, 0.28, 0xc9a227, { y: 1.62, z: -0.37 })
    );

    function arm(x) {
      const ag = new T.Group();
      ag.position.set(x, 1.66, 0);
      ag.add(B(0.32, 0.8, 0.34, shirt, { y: -0.36 }));
      ag.add(B(0.3, 0.2, 0.32, skin, { y: -0.78 }));
      ag.add(B(0.36, 0.14, 0.38, 0x1f5fb0, { y: -0.04 }));
      return ag;
    }
    const armL = arm(-0.63), armR = arm(0.63);

    const head = new T.Group();
    head.position.set(0, 1.74, 0);
    const headBox = new T.Mesh(boxGeo(0.62, 0.62, 0.62, false), [sideMat, sideMat, skinMat, skinMat, faceMat, sideMat]);
    headBox.position.y = 0.31;
    head.add(headBox);
    head.add(B(0.66, 0.17, 0.66, capC, { y: 0.63 }));
    head.add(B(0.54, 0.07, 0.32, capC, { y: 0.57, z: 0.44 }));
    head.add(S(0.07, 0xffd23f, { y: 0.74, seg: 8, seg2: 6, basic: true }));

    g.add(legL, legR, torso, armL, armR, head);
    g.add(blobShadow(0.62, 0.3));
    g.scale.setScalar(0.88);
    return {
      group: g, legL: legL, legR: legR, armL: armL, armR: armR, head: head,
      weaponMount: armR, weapon: null, weaponId: null, muzzle: new T.Object3D()
    };
  }

  /* ---------------- ZOMBİLER ---------------- */
  const Z_SKINS = {
    walker: [0x7ec850, 0x6bb043, 0x8fd45f],
    runner: [0xa4e05a, 0x93cf52],
    brute:  [0x4f8f3a, 0x5a9a40],
    boss:   [0x3f6b2f]
  };
  const Z_SHIRTS = {
    walker: [0x5c5470, 0x7f5539, 0x4a5759, 0x8d3b3b, 0x3d5a80],
    runner: [0xc0392b, 0xd35400, 0x9b2226],
    brute:  [0x3a3f44, 0x5b3a29],
    boss:   [0x2b1b3d]
  };
  const Z_PANTS = [0x2f3e46, 0x3d405b, 0x4a4e69, 0x3a2e39];

  function buildZombieModel(typeId) {
    const def = Z.ZOMBIE_TYPES[typeId];
    const skin = typeId === 'boss' ? 0x3f6b2f : Z.pick(Z_SKINS[typeId]);
    const shirt = Z.pick(Z_SHIRTS[typeId]);
    const pants = Z.pick(Z_PANTS);
    const g = new T.Group();
    const skinCss = '#' + skin.toString(16).padStart(6, '0');
    const sideMat = lam(skin);
    const topMat = lam(skin, { studs: false });
    const faceMat = new T.MeshBasicMaterial({ map: zombieFaceTex(skinCss, typeId === 'boss') });
    const isBig = typeId === 'brute' || typeId === 'boss';

    function leg(x) {
      const lg = new T.Group();
      lg.position.set(x, 0.88, 0);
      lg.add(B(0.36, 0.84, 0.4, pants, { y: -0.42 }));
      lg.add(B(0.38, 0.16, 0.46, 0x3a2f28, { y: -0.8, z: 0.04 }));
      return lg;
    }
    const legL = leg(-0.21), legR = leg(0.21);

    const torso = G(
      B(0.88, 0.84, 0.46, shirt, { y: 1.3 }),
      B(0.3, 0.26, 0.05, skin, { y: 1.44, z: 0.23, studs: false, x: -0.12, rz: 0.25 }),
      B(0.2, 0.3, 0.05, skin, { y: 1.16, z: 0.23, studs: false, x: 0.24, rz: -0.2 }),
      B(0.9, 0.1, 0.5, 0x1f1f1f, { y: 0.93 })
    );

    function arm(x) {
      const ag = new T.Group();
      ag.position.set(x, 1.66, 0);
      ag.add(B(isBig ? 0.4 : 0.31, 0.8, isBig ? 0.42 : 0.33, shirt, { y: -0.36 }));
      ag.add(B(isBig ? 0.38 : 0.29, 0.22, isBig ? 0.4 : 0.3, skin, { y: -0.79 }));
      return ag;
    }
    const armL = arm(-0.62), armR = arm(0.62);

    const head = new T.Group();
    head.position.set(0, 1.74, 0);
    const headBox = new T.Mesh(boxGeo(0.6, 0.6, 0.6, false), [sideMat, sideMat, topMat, topMat, faceMat, sideMat]);
    headBox.position.y = 0.3;
    head.add(headBox);

    if (typeId === 'brute') {
      // omuz zırhı + metal çene
      head.add(B(0.64, 0.16, 0.64, 0x3c434a, { y: 0.04, studs: false }));
      armL.add(B(0.52, 0.3, 0.56, 0x4a545c, { y: 0.02, x: -0.04 }));
      torso.add(B(0.94, 0.42, 0.54, 0x4a545c, { y: 1.34 }));
    }
    if (typeId === 'boss') {
      // dikenler, taç ve kor
      for (let i = 0; i < 4; i++) {
        head.add(Cone(0.11, 0.42, 6, 0x2a2018, { x: (-1.5 + i) * 0.18, y: 0.82, z: 0.1, rz: (-1.5 + i) * 0.25, studs: false }));
      }
      armL.add(Cone(0.2, 0.65, 6, 0xd8d2c0, { x: -0.2, y: 0.25, z: 0, rz: 0.6, studs: false }));
      armR.add(Cone(0.2, 0.65, 6, 0xd8d2c0, { x: 0.2, y: 0.25, z: 0, rz: -0.6, studs: false }));
      for (let i = 0; i < 3; i++) {
        torso.add(Cone(0.16, 0.55, 6, 0x2a2018, { y: 1.55 - i * 0.28, z: -0.28, rx: -0.6, studs: false }));
      }
      torso.add(B(0.5, 0.5, 0.08, 0xff6a00, { y: 1.34, z: 0.24, basic: true, studs: false }));
      torso.add(B(0.34, 0.34, 0.1, 0xffd23f, { y: 1.34, z: 0.24, basic: true, studs: false }));
    }

    g.add(legL, legR, torso, armL, armR, head);
    g.add(blobShadow(0.62, 0.3));
    const sc = def.scale * 0.88;
    g.scale.setScalar(sc);

    // Can barı (kamera yönüne çevrilir)
    const bar = new T.Group();
    bar.position.y = 2.62;
    const barBg = new T.Mesh(new T.PlaneGeometry(1.0, 0.14), basic(0x111111, { opacity: 0.75 }));
    const fgGeo = new T.PlaneGeometry(0.94, 0.09);
    fgGeo.translate(0.47, 0, 0);
    const barFg = new T.Mesh(fgGeo, basic(typeId === 'boss' ? 0xff3b30 : 0x7dff5a));
    barFg.position.set(-0.47, 0, 0.01);
    bar.add(barBg, barFg);
    bar.visible = false;
    bar.userData.noAnim = true;
    g.add(bar);

    return {
      group: g, legL: legL, legR: legR, armL: armL, armR: armR, head: head,
      bar: bar, barFg: barFg, height: 2.5 * sc
    };
  }

  /* ---------------- BEKÇİ ASKER ---------------- */
  function buildGuardModel() {
    const g = new T.Group();
    const skin = 0xe0ac69, uni = 0x4b6b3c, pants = 0x3a4a32, helm = 0x3f5a35;
    const skinMat = lam(skin, { studs: false });
    const sideMat = lam(skin);
    function leg(x) {
      const lg = new T.Group();
      lg.position.set(x, 0.88, 0);
      lg.add(B(0.36, 0.84, 0.42, pants, { y: -0.42 }));
      lg.add(B(0.4, 0.2, 0.5, 0x2a2420, { y: -0.78, z: 0.05 }));
      return lg;
    }
    const legL = leg(-0.21), legR = leg(0.21);
    const torso = G(
      B(0.9, 0.86, 0.48, uni, { y: 1.31 }),
      B(0.96, 0.56, 0.56, 0x5a6b45, { y: 1.34 }),
      B(0.3, 0.2, 0.1, 0x2f3a26, { y: 1.25, z: 0.29 }),
      B(0.3, 0.2, 0.1, 0x2f3a26, { y: 1.25, z: 0.29, x: -0.3, sx: 0.8 }),
      B(0.3, 0.2, 0.1, 0x2f3a26, { y: 1.25, z: 0.29, x: 0.3, sx: 0.8 }),
      B(0.92, 0.11, 0.52, 0x2a2d24, { y: 0.92 })
    );
    function arm(x) {
      const ag = new T.Group();
      ag.position.set(x, 1.66, 0);
      ag.add(B(0.33, 0.8, 0.34, uni, { y: -0.36 }));
      ag.add(B(0.3, 0.2, 0.32, 0x3a4a32, { y: -0.78 }));
      return ag;
    }
    const armL = arm(-0.63), armR = arm(0.63);
    const head = new T.Group();
    head.position.set(0, 1.74, 0);
    const headBox = new T.Mesh(boxGeo(0.58, 0.58, 0.58, false), [sideMat, sideMat, skinMat, skinMat, skinMat, skinMat]);
    headBox.position.y = 0.29;
    head.add(headBox);
    // kask
    head.add(B(0.7, 0.26, 0.7, helm, { y: 0.58 }));
    head.add(B(0.74, 0.08, 0.3, helm, { y: 0.49, z: 0.36 }));
    head.add(B(0.5, 0.05, 0.06, 0x1a1a1a, { y: 0.44, z: 0.3, studs: false }));
    g.add(legL, legR, torso, armL, armR, head);
    g.add(blobShadow(0.62, 0.3));
    g.scale.setScalar(0.88);
    const wp = buildWeapon('ak47');
    wp.group.scale.setScalar(0.92);
    wp.group.position.set(0, -0.8, 0.02);
    wp.group.rotation.x = Math.PI / 2;
    armR.add(wp.group);
    return { group: g, legL: legL, legR: legR, armL: armL, armR: armR, head: head, muzzle: wp.muzzle };
  }

  /* ---------------- TARETLER ---------------- */
  function buildTurretModel(typeId) {
    const g = new T.Group();
    const head = new T.Group();
    const pivot = new T.Group();
    let muzzle = new T.Object3D();
    if (typeId === 'mg') {
      g.add(C(0.5, 0.65, 0.3, 8, 0x4a4f55, { y: 0.15 }));
      g.add(C(0.16, 0.22, 0.55, 8, 0x3a3e44, { y: 0.55 }));
      head.position.y = 0.85;
      head.add(B(0.62, 0.42, 0.72, 0x3f4a3a, { y: 0.05 }));
      head.add(B(0.96, 0.58, 0.08, 0x56634c, { y: 0.1, z: 0.42 }));
      head.add(B(0.26, 0.3, 0.3, 0x4a5238, { y: 0.05, z: -0.5 }));
      pivot.position.set(0, 0.08, 0.3);
      pivot.add(cylZ(0.05, 0.05, 0.95, 6, 0x22262a, { z: 0.48, x: -0.1 }));
      pivot.add(cylZ(0.05, 0.05, 0.95, 6, 0x22262a, { z: 0.48, x: 0.1 }));
      pivot.add(cylZ(0.09, 0.09, 0.3, 6, 0x3a3e44, { z: 0.18 }));
      muzzle.position.set(0, 0, 0.98);
      pivot.add(muzzle);
      head.add(pivot);
    } else if (typeId === 'laser') {
      g.add(C(0.55, 0.7, 0.32, 8, 0x36434f, { y: 0.16 }));
      g.add(C(0.2, 0.26, 0.5, 8, 0x2c3842, { y: 0.55 }));
      head.position.y = 0.85;
      head.add(B(0.6, 0.46, 0.66, 0x2b3a4a, { y: 0.05 }));
      head.add(C(0.26, 0.26, 0.14, 10, 0x45c8e8, { y: 0.3, rx: Math.PI / 2, z: -0.1, basic: true }));
      pivot.position.set(0, 0.1, 0.28);
      pivot.add(cylZ(0.1, 0.13, 0.5, 8, 0x3a4c5c, { z: 0.25 }));
      pivot.add(cylZ(0.07, 0.07, 0.42, 8, 0x6fe6ff, { z: 0.66, basic: true }));
      const crystal = new T.Mesh(new T.OctahedronGeometry(0.2, 0), basic(0x9ff3ff));
      crystal.position.z = 0.95;
      pivot.add(crystal);
      const ring = new T.Mesh(new T.TorusGeometry(0.2, 0.045, 6, 14), basic(0x4fd0ff));
      ring.position.z = 0.95;
      pivot.add(ring);
      muzzle.position.set(0, 0, 1.05);
      pivot.add(muzzle);
      head.add(pivot);
    } else if (typeId === 'mortar') {
      g.add(C(0.75, 0.88, 0.26, 8, 0x3d4240, { y: 0.13 }));
      g.add(C(0.3, 0.38, 0.42, 8, 0x4a4f45, { y: 0.46 }));
      head.position.y = 0.66;
      pivot.rotation.x = -Math.PI / 4;
      pivot.position.set(0, 0.2, 0.05);
      pivot.add(cylZ(0.17, 0.21, 1.15, 10, 0x3a4a3a, { z: 0.3 }));
      pivot.add(cylZ(0.22, 0.22, 0.1, 10, 0x2c382c, { z: 0.84 }));
      pivot.add(cylZ(0.2, 0.2, 0.08, 10, 0x2c382c, { z: -0.26 }));
      pivot.add(B(0.08, 0.3, 0.5, 0x2c332c, { y: -0.25, z: 0.2, studs: false }));
      muzzle.position.set(0, 0, 0.92);
      pivot.add(muzzle);
      head.add(pivot);
      head.add(C(0.12, 0.14, 0.5, 6, 0x2c332c, { y: 0.1, x: 0.45, z: -0.1, rz: -0.5 }));
    } else { // missile
      g.add(C(0.65, 0.8, 0.3, 8, 0x3c422f, { y: 0.15 }));
      g.add(C(0.3, 0.38, 0.5, 8, 0x333a2a, { y: 0.52 }));
      head.position.y = 0.95;
      pivot.position.set(0, -0.12, 0);
      pivot.add(B(1.15, 0.62, 1.25, 0x4a5238, { y: 0.42, z: 0.1 }));
      pivot.add(B(1.22, 0.14, 1.3, 0x3a412c, { y: 0.2, z: 0.1 }));
      pivot.add(B(1.22, 0.14, 1.3, 0x3a412c, { y: 0.64, z: 0.1 }));
      for (let i = 0; i < 4; i++) {
        const tx = (i % 2 === 0 ? -0.27 : 0.27), ty = (i < 2 ? 0.3 : 0.54);
        pivot.add(cylZ(0.13, 0.13, 0.28, 8, 0x2b3022, { x: tx, y: ty, z: 0.82 }));
        pivot.add(cylZ(0.09, 0.09, 0.06, 8, 0xb03030, { x: tx, y: ty, z: 0.97, studs: false }));
      }
      pivot.add(B(0.5, 0.35, 0.3, 0x5a646e, { y: 0.98, z: -0.2 }));
      muzzle.position.set(0, 0.42, 1.08);
      pivot.add(muzzle);
      head.add(pivot);
    }
    g.add(head);
    return { group: g, head: head, pivot: pivot, muzzle: muzzle };
  }

  /* ---------------- HAVA ARAÇLARI (burun +Z) ---------------- */
  function buildF16() {
    const g = new T.Group();
    const body = 0x9aa6b2, light = 0xb9c4cf, dark = 0x5c6772, accent = 0x2f5d8a;
    g.add(cylZ(0.44, 0.38, 5.0, 10, body, { z: 0.2 }));
    g.add(Cone(0.38, 1.7, 10, light, { z: 3.55, rx: Math.PI / 2 }));          // burun
    g.add(B(0.62, 0.3, 1.9, dark, { y: -0.3, z: 0.5 }));                       // hava girişi
    g.add(S(0.42, 0x6fd3ff, { x: 0, y: 0.36, z: 1.5, sx: 0.9, sy: 0.85, sz: 2.2, basic: true, seg: 12, seg2: 8 })); // kokpit
    g.add(S(0.5, body, { y: 0.12, z: 1.15, sx: 0.92, sy: 0.7, sz: 2.2, seg: 12, seg2: 8 }));
    g.add(B(0.14, 0.06, 1.4, accent, { y: 0.0, z: 1.6 }));
    // delta kanatlar
    g.add(B(2.5, 0.1, 1.9, body, { x: -1.5, y: -0.06, z: -0.75, ry: -0.34 }));
    g.add(B(2.5, 0.1, 1.9, body, { x: 1.5, y: -0.06, z: -0.75, ry: 0.34 }));
    g.add(B(0.7, 0.08, 1.2, accent, { x: -2.5, y: -0.02, z: -1.05, ry: -0.34 }));
    g.add(B(0.7, 0.08, 1.2, accent, { x: 2.5, y: -0.02, z: -1.05, ry: 0.34 }));
    // kanat ucu füzeleri
    g.add(cylZ(0.06, 0.06, 1.3, 6, 0xe6ebf0, { x: -2.72, y: -0.12, z: -0.7 }));
    g.add(cylZ(0.06, 0.06, 1.3, 6, 0xe6ebf0, { x: 2.72, y: -0.12, z: -0.7 }));
    // kuyruk
    g.add(B(0.12, 1.45, 1.15, body, { y: 0.85, z: -2.0, rx: -0.28 }));
    g.add(B(0.14, 0.9, 0.5, accent, { y: 1.2, z: -2.18, rx: -0.28 }));
    g.add(B(1.2, 0.08, 0.7, body, { x: -0.72, y: 0.0, z: -2.35 }));
    g.add(B(1.2, 0.08, 0.7, body, { x: 0.72, y: 0.0, z: -2.35 }));
    g.add(B(1.65, 0.1, 0.55, body, { y: -1.25, z: -0.5, rx: Math.PI / 2, studs: false })); // alt kanatçık
    // motor
    g.add(cylZ(0.4, 0.48, 0.8, 10, 0x2b3036, { z: -2.75 }));
    const flame = new T.Mesh(new T.ConeGeometry(0.34, 2.2, 8, 1, true), basic(0xffa23a, { opacity: 0.85, additive: true, side: T.DoubleSide }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0, -4.2);
    flame.visible = false;
    g.add(flame);
    // tekerlekler (iniş takımı)
    g.add(C(0.22, 0.22, 0.16, 8, 0x1c1e20, { x: -0.55, y: -0.62, z: 0.2, rz: Math.PI / 2 }));
    g.add(C(0.22, 0.22, 0.16, 8, 0x1c1e20, { x: 0.55, y: -0.62, z: 0.2, rz: Math.PI / 2 }));
    g.add(C(0.16, 0.16, 0.12, 8, 0x1c1e20, { y: -0.62, z: 2.2, rz: Math.PI / 2 }));
    const sh = blobShadow(2.6, 0.24);
    sh.scale.set(1, 1, 2.2);
    sh.userData.noAnim = true;
    g.add(sh);
    return { group: g, flame: flame };
  }

  function buildHeli() {
    const g = new T.Group();
    const body = 0x4d5f3c, dark = 0x2c3724, glass = 0x7fd0ff;
    g.add(B(1.5, 1.35, 3.0, body, { y: 0, z: 0.2 }));
    g.add(S(0.78, body, { y: -0.02, z: 1.6, sx: 1.0, sy: 0.88, sz: 1.35, seg: 12, seg2: 8 }));
    g.add(S(0.62, glass, { y: 0.22, z: 2.05, sx: 0.95, sy: 0.72, sz: 1.25, basic: true, seg: 12, seg2: 8 }));
    g.add(cylZ(0.2, 0.3, 3.3, 8, body, { z: -3.0, y: 0.12 }));
    g.add(B(0.14, 1.15, 0.75, body, { y: 0.5, z: -4.5 }));
    g.add(B(1.5, 0.1, 0.6, body, { y: 0.15, z: -4.2 }));
    // motor + rotor
    g.add(B(1.1, 0.45, 1.3, dark, { y: 0.82, z: 0.0 }));
    g.add(C(0.1, 0.12, 0.45, 6, 0x22262b, { y: 1.25, z: 0.0 }));
    const rotor = new T.Group();
    rotor.position.set(0, 1.5, 0);
    const bladeGeo = boxGeo(8.2, 0.07, 0.42, false);
    const bladeMat = lam(0x22262b, { studs: false });
    const b1 = new T.Mesh(bladeGeo, bladeMat);
    const b2 = new T.Mesh(bladeGeo, bladeMat); b2.rotation.y = Math.PI / 2;
    const b3 = new T.Mesh(bladeGeo, bladeMat); b3.rotation.y = Math.PI / 4;
    const b4 = new T.Mesh(bladeGeo, bladeMat); b4.rotation.y = -Math.PI / 4;
    rotor.add(b1, b2, b3, b4);
    g.add(rotor);
    const tailRotor = new T.Group();
    tailRotor.position.set(0.22, 0.55, -4.6);
    const tb = new T.Mesh(boxGeo(0.06, 1.3, 0.2, false), bladeMat);
    const tb2 = new T.Mesh(boxGeo(0.06, 0.2, 1.3, false), bladeMat);
    tailRotor.add(tb, tb2);
    g.add(tailRotor);
    // stub kanatlar + roket podları
    g.add(B(1.3, 0.16, 0.9, dark, { x: -1.25, y: 0.1, z: 0.3 }));
    g.add(B(1.3, 0.16, 0.9, dark, { x: 1.25, y: 0.1, z: 0.3 }));
    g.add(cylZ(0.24, 0.24, 1.1, 8, 0x3a4530, { x: -1.55, y: -0.14, z: 0.3 }));
    g.add(cylZ(0.24, 0.24, 1.1, 8, 0x3a4530, { x: 1.55, y: -0.14, z: 0.3 }));
    // iniş takımı
    for (let s = -1; s <= 1; s += 2) {
      g.add(cylZ(0.06, 0.06, 2.6, 6, 0x22262b, { x: s * 0.85, y: -1.05, z: 0.1 }));
      g.add(B(0.08, 0.6, 0.08, 0x22262b, { x: s * 0.72, y: -0.75, z: 0.8, rz: s * -0.3, studs: false }));
      g.add(B(0.08, 0.6, 0.08, 0x22262b, { x: s * 0.72, y: -0.75, z: -0.6, rz: s * -0.3, studs: false }));
    }
    const sh = blobShadow(2.4, 0.22);
    sh.scale.set(1, 1, 1.6);
    sh.userData.noAnim = true;
    g.add(sh);
    return { group: g, rotor: rotor, tailRotor: tailRotor };
  }

  function buildBomber() {
    const g = new T.Group();
    const body = 0x3a3f47, dark = 0x2c3037, light = 0x50565f;
    g.add(B(3.4, 0.62, 3.4, body, { y: 0, z: 0.3 }));
    g.add(B(4.4, 0.22, 2.2, body, { x: -2.9, y: -0.05, z: -0.25, ry: -0.42 }));
    g.add(B(4.4, 0.22, 2.2, body, { x: 2.9, y: -0.05, z: -0.25, ry: 0.42 }));
    g.add(B(1.5, 0.16, 1.3, dark, { x: -4.7, y: -0.06, z: -1.15, ry: -0.42 }));
    g.add(B(1.5, 0.16, 1.3, dark, { x: 4.7, y: -0.06, z: -1.15, ry: 0.42 }));
    g.add(B(2.6, 0.2, 1.4, light, { y: 0.05, z: 2.1, ry: 0 }));
    g.add(S(0.5, 0x7fd0ff, { y: 0.36, z: 1.9, sx: 1.1, sy: 0.6, sz: 1.6, basic: true, seg: 10, seg2: 7 }));
    g.add(B(0.2, 0.55, 1.2, dark, { y: 0.4, z: -1.1 }));
    for (let s = -1; s <= 1; s += 2) {
      g.add(cylZ(0.26, 0.3, 0.5, 8, 0x1e2226, { x: s * 1.05, y: 0.1, z: -1.45 }));
      const fl = cylZ(0.2, 0.2, 0.25, 8, 0x7fd0ff, { x: s * 1.05, y: 0.1, z: -1.75, basic: true });
      g.add(fl);
    }
    const sh = blobShadow(3.4, 0.22);
    sh.scale.set(1.7, 1, 1.1);
    sh.userData.noAnim = true;
    g.add(sh);
    return { group: g };
  }

  Z.Models = {
    B: B, C: C, S: S, Cone: Cone, G: G, lam: lam, basic: basic, cylZ: cylZ, boxGeo: boxGeo,
    blobShadow: blobShadow, textPlane: textPlane, textTexture: textTexture, makeCanvasTexture: makeCanvasTexture,
    makeFlag: makeFlag, flagPole: flagPole,
    buildPlayer: buildPlayer, buildZombieModel: buildZombieModel, buildGuardModel: buildGuardModel,
    buildWeapon: buildWeapon, buildTurretModel: buildTurretModel,
    buildF16: buildF16, buildHeli: buildHeli, buildBomber: buildBomber
  };
})(window.ZBD);
