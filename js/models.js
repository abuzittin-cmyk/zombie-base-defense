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

  /* ============================================================
     ORTAK GÖRSEL YARDIMCILAR — doku, malzeme, şekil
     ============================================================ */
  function hexCss(c) {
    return '#' + ('000000' + ((c >>> 0) & 0xffffff).toString(16)).slice(-6);
  }
  function shadeCss(c, f) {
    const r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * f)));
    const g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * f)));
    const b = Math.max(0, Math.min(255, Math.round((c & 255) * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function mxBox(w, h, d, mat, o) {
    return applyOpts(new T.Mesh(boxGeo(w, h, d, false), mat), o || {});
  }
  function mxCyl(rt, rb, h, seg, mat, o) {
    return applyOpts(new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 8), mat), o || {});
  }
  function mxSph(r, mat, o) {
    o = o || {};
    const m = new T.Mesh(new T.SphereGeometry(r, o.seg || 10, o.seg2 || 8), mat);
    return applyOpts(m, o);
  }
  function mxCone(r, h, seg, mat, o) {
    const m = new T.Mesh(new T.ConeGeometry(r, h, seg || 8), mat);
    return applyOpts(m, o || {});
  }
  function mxTorus(r, tube, mat, o) {
    const m = new T.Mesh(new T.TorusGeometry(r, tube, 6, 12), mat);
    return applyOpts(m, o || {});
  }

  /* ============================================================
     SİLAH KAPLAMALARI (TÜCCAR DESENLERİ)
     ============================================================ */
  const _skinTexCache = {};
  function skinTexture(skin) {
    if (_skinTexCache[skin.id]) return _skinTexCache[skin.id];
    const c = skin.colors, p = skin.pattern || 'solid';
    const tex = makeCanvasTexture('wskin_' + skin.id, 128, 128, function (x, w, h) {
      x.fillStyle = hexCss(c.body); x.fillRect(0, 0, w, h);
      if (p === 'solid') {
        // fırçalanmış metal çizikleri
        x.globalAlpha = 0.20;
        for (let i = 0; i < 34; i++) {
          x.strokeStyle = i % 2 ? hexCss(c.metal) : hexCss(c.dark);
          x.lineWidth = 1 + (i % 3) * 0.5;
          const y = (i * 37) % h;
          x.beginPath(); x.moveTo((i * 13) % 40, y); x.lineTo(w - ((i * 19) % 40), y + ((i % 5) - 2) * 2); x.stroke();
        }
        x.globalAlpha = 0.12; x.fillStyle = hexCss(c.accent);
        for (let i = 0; i < 8; i++) x.fillRect((i * 29) % w, (i * 17) % h, 10, 3);
        x.globalAlpha = 1;
      } else if (p === 'camo') {
        const cols = [hexCss(c.accent), hexCss(c.dark), hexCss(c.metal)];
        for (let i = 0; i < 26; i++) {
          x.fillStyle = cols[i % 3];
          x.globalAlpha = 0.78;
          const cx = Math.random() * w, cy = Math.random() * h;
          x.beginPath();
          x.ellipse ? x.ellipse(cx, cy, 12 + Math.random() * 20, 7 + Math.random() * 12, Math.random() * Math.PI, 0, Math.PI * 2) : x.arc(cx, cy, 14, 0, Math.PI * 2);
          x.fill();
        }
        x.globalAlpha = 1;
      } else if (p === 'stripe') {
        x.fillStyle = hexCss(c.dark); x.fillRect(0, 0, w, h);
        x.fillStyle = hexCss(c.body); x.fillRect(0, 0, w, h);
        x.strokeStyle = hexCss(c.accent); x.lineWidth = 5; x.shadowColor = hexCss(c.accent); x.shadowBlur = 8;
        for (let k = -h; k < w + h; k += 26) {
          x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke();
        }
        x.fillStyle = '#ffffff'; x.globalAlpha = 0.8;
        for (let i = 0; i < 6; i++) x.fillRect(12 + i * 21, 18 + ((i * 37) % 80), 5, 5);
        x.globalAlpha = 1; x.shadowBlur = 0;
      } else if (p === 'blood') {
        x.fillStyle = hexCss(c.body); x.fillRect(0, 0, w, h);
        for (let i = 0; i < 20; i++) {
          const cx = (i * 53) % w, cy = (i * 71) % h, r = 4 + (i % 5) * 3;
          x.fillStyle = i % 3 === 0 ? hexCss(c.accent) : shadeCss(c.accent, 0.6);
          x.globalAlpha = 0.65; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
          x.fillRect(cx - 1, cy, 2, 8 + (i % 4) * 4);
        }
        x.globalAlpha = 0.25; x.strokeStyle = hexCss(c.dark); x.lineWidth = 2;
        for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, 10 + i * 26); x.lineTo(w, 16 + i * 26); x.stroke(); }
        x.globalAlpha = 1;
      } else if (p === 'ice') {
        const gr = x.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#dff6ff'); gr.addColorStop(0.5, hexCss(c.body)); gr.addColorStop(1, '#4ba6d8');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.strokeStyle = '#ffffff'; x.globalAlpha = 0.78; x.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) {
          let px = (i * 47) % w, py = (i * 29) % h;
          x.beginPath(); x.moveTo(px, py);
          for (let k = 0; k < 4; k++) { px += ((i + k) % 2 ? 1 : -1) * (10 + (k * 7) % 12); py += 8 + (k * 5) % 10; x.lineTo(px, py); }
          x.stroke();
        }
        x.globalAlpha = 0.5; x.fillStyle = '#ffffff';
        for (let i = 0; i < 22; i++) x.fillRect((i * 31) % w, (i * 43) % h, 3, 3);
        x.globalAlpha = 1;
      } else if (p === 'gold') {
        const gr = x.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#fff2ad'); gr.addColorStop(0.28, hexCss(c.body)); gr.addColorStop(0.55, '#b8860b'); gr.addColorStop(0.78, hexCss(c.metal)); gr.addColorStop(1, hexCss(c.body));
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(255,255,255,0.65)'; x.lineWidth = 2;
        for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo((i * 23) % w, 0); x.lineTo(((i * 23) % w) + 28, h); x.stroke(); }
        x.fillStyle = '#fffbe0';
        for (let i = 0; i < 10; i++) x.fillRect((i * 37) % w, (i * 19) % h, 2, 8);
      } else if (p === 'fire') {
        const gr = x.createLinearGradient(0, h, 0, 0);
        gr.addColorStop(0, '#1a0602'); gr.addColorStop(0.45, hexCss(c.body)); gr.addColorStop(1, '#451004');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.shadowColor = '#ff7a1f'; x.shadowBlur = 9;
        for (let i = 0; i < 14; i++) {
          x.strokeStyle = i % 3 === 0 ? '#ffd24a' : (i % 2 ? '#ff6a1a' : hexCss(c.accent));
          x.lineWidth = 2 + (i % 3);
          let px = (i * 41) % w; x.beginPath(); x.moveTo(px, h);
          for (let k = 1; k <= 4; k++) { px += Math.sin(i + k) * 12; x.lineTo(px, h - k * 30); }
          x.stroke();
        }
        x.shadowBlur = 0;
        x.fillStyle = 'rgba(255,220,130,0.75)';
        for (let i = 0; i < 16; i++) x.fillRect((i * 29) % w, (i * 47) % h, 2, 3);
      } else if (p === 'void') {
        const gr = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.7);
        gr.addColorStop(0, '#2c1450'); gr.addColorStop(0.55, hexCss(c.body)); gr.addColorStop(1, '#05020a');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.shadowColor = hexCss(c.accent); x.shadowBlur = 10;
        x.strokeStyle = hexCss(c.accent); x.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          let px = (i * 33) % w, py = (i * 57) % h;
          x.beginPath(); x.moveTo(px, py);
          for (let k = 0; k < 4; k++) { px += Math.cos(i + k * 1.7) * 15; py += Math.sin(i * 2 + k) * 15; x.lineTo(px, py); }
          x.stroke();
        }
        x.fillStyle = hexCss(c.metal);
        for (let i = 0; i < 18; i++) { x.beginPath(); x.arc((i * 41) % w, (i * 27) % h, 1.6, 0, Math.PI * 2); x.fill(); }
        x.shadowBlur = 0;
      } else if (p === 'rainbow') {
        const gr = x.createLinearGradient(0, 0, w, h);
        ['#ff5f6d', '#ffb347', '#ffe66d', '#5dff9b', '#4fd2ff', '#7a6bff', '#e26bff'].forEach(function (col, i, arr) {
          gr.addColorStop(i / (arr.length - 1), col);
        });
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.globalAlpha = 0.35; x.fillStyle = '#ffffff';
        for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(0, i * 18 - 20); x.lineTo(w, i * 18 + 14); x.lineTo(w, i * 18 + 20); x.lineTo(0, i * 18 - 14); x.fill(); }
        x.globalAlpha = 1;
      }
    }, { repeat: true });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    _skinTexCache[skin.id] = tex;
    return tex;
  }
  function skinMaterial(skin, role) {
    const key = 'wsm|' + skin.id + '|' + role;
    if (_matCache[key]) return _matCache[key];
    const c = skin.colors, p = skin.pattern || 'solid';
    const col = c[role] !== undefined ? c[role] : c.body;
    let m;
    if (role === 'body') {
      const opt = { map: skinTexture(skin), color: 0xffffff };
      if (p === 'stripe') { opt.emissive = new T.Color(c.accent); opt.emissiveIntensity = 0.14; }
      else if (p === 'fire') { opt.emissive = new T.Color(0x7a1e00); opt.emissiveIntensity = 0.35; }
      else if (p === 'void') { opt.emissive = new T.Color(0x3b1570); opt.emissiveIntensity = 0.35; }
      else if (p === 'ice') { opt.emissive = new T.Color(0x3aa6e0); opt.emissiveIntensity = 0.2; }
      else if (p === 'gold') { opt.emissive = new T.Color(0x7a5500); opt.emissiveIntensity = 0.28; }
      else if (p === 'rainbow') { opt.emissive = new T.Color(0x2a1640); opt.emissiveIntensity = 0.22; }
      m = new T.MeshLambertMaterial(opt);
    } else {
      const opt = { color: col };
      if (role === 'accent' && (p === 'stripe' || p === 'fire' || p === 'void')) { opt.emissive = col; opt.emissiveIntensity = 0.55; }
      else if (role === 'metal' && (p === 'gold' || p === 'ice' || p === 'rainbow' || p === 'void')) { opt.emissive = col; opt.emissiveIntensity = 0.2; }
      else if (role === 'accent' && (p === 'gold' || p === 'ice')) { opt.emissive = col; opt.emissiveIntensity = 0.2; }
      m = new T.MeshLambertMaterial(opt);
    }
    _matCache[key] = m;
    return m;
  }
  // Arayüzde desen önizlemesi için CSS arka planı
  function skinCss(skin) {
    const c = skin.colors, p = skin.pattern || 'solid';
    const a = hexCss(c.accent), b = hexCss(c.body), d = hexCss(c.dark), mt = hexCss(c.metal);
    if (p === 'camo') return 'background-color:' + b + ';background-image:radial-gradient(circle at 25% 30%,' + a + ' 0 18%,transparent 19%),radial-gradient(circle at 72% 62%,' + d + ' 0 22%,transparent 23%),radial-gradient(circle at 45% 85%,' + mt + ' 0 16%,transparent 17%);';
    if (p === 'stripe') return 'background:repeating-linear-gradient(135deg,' + b + ' 0 14%,' + a + ' 14% 22%,' + d + ' 22% 38%);';
    if (p === 'blood') return 'background-color:' + b + ';background-image:radial-gradient(circle at 22% 28%,' + a + ' 0 10%,transparent 11%),radial-gradient(circle at 68% 42%,' + a + ' 0 14%,transparent 15%),radial-gradient(circle at 40% 78%,' + a + ' 0 9%,transparent 10%);';
    if (p === 'ice') return 'background:linear-gradient(135deg,#e8fbff,' + b + ' 45%,#3a8fc4);';
    if (p === 'gold') return 'background:linear-gradient(135deg,#fff3b0,' + b + ' 30%,#a97900 55%,' + mt + ' 78%,' + b + ');';
    if (p === 'fire') return 'background:radial-gradient(circle at 50% 85%,' + a + ' 0 12%,#5a1604 35%,' + d + ' 75%);';
    if (p === 'void') return 'background:radial-gradient(circle at 50% 50%,#3c1b68,' + b + ' 55%,#05020a);';
    if (p === 'rainbow') return 'background:linear-gradient(135deg,#ff5f6d,#ffb347,#ffe66d,#5dff9b,#4fd2ff,#7a6bff,#e26bff);';
    return 'background:linear-gradient(135deg,' + mt + ', ' + b + ' 40%,' + d + ');';
  }

  /* ---------------- SİLAHLAR (namlu +Z yönünde, tutamak orijinde) ---------------- */
  // Z ekseninde uzanan silindir yardımcısı (hava araçları, taretler, bekçiler)
  function cylZ(r1, r2, len, seg, color, o) {
    o = o || {};
    return C(r1, r2, len, seg, color, Object.assign({ rx: Math.PI / 2 }, o));
  }

  function buildWeapon(id, skinDef) {
    const skin = skinDef || (Z.WEAPON_SKIN_BY_ID && Z.WEAPON_SKIN_BY_ID.default) || {
      id: 'default', pattern: 'solid', colors: { body: 0x3b424c, accent: 0x8a6532, dark: 0x1f232a, metal: 0x8d99a6 }
    };
    const g = new T.Group();
    const muzzle = new T.Object3D();
    let spin = null;
    const o = function (o2) { o2 = o2 || {}; o2.studs = false; return o2; };
    function wB(w, h, d, role, opt) { return mxBox(w, h, d, skinMaterial(skin, role), opt); }
    function wC(rt, rb, len, seg, role, opt) {
      opt = opt || {}; opt.rx = Math.PI / 2;
      return mxCyl(rt, rb, len, seg, skinMaterial(skin, role), opt);
    }
    switch (id) {
      case 'bat': {
        g.add(wC(0.048, 0.042, 0.34, 8, 'dark', { z: 0.02 }));
        g.add(wC(0.06, 0.05, 0.06, 8, 'accent', { z: 0.2 }));
        g.add(wC(0.088, 0.062, 0.82, 10, 'body', { z: 0.58 }));
        g.add(wC(0.094, 0.09, 0.06, 10, 'metal', { z: 0.97 }));
        g.add(wB(0.05, 0.05, 0.2, 'dark', { y: 0.07, z: 0.42 }));
        muzzle.position.set(0, 0, 0.7);
        break;
      }
      case 'crowbar': {
        g.add(wC(0.048, 0.048, 1.05, 8, 'body', { z: 0.4 }));
        g.add(wB(0.11, 0.1, 0.3, 'metal', { x: 0.06, z: 0.95, ry: 0.5 }));
        g.add(wB(0.1, 0.08, 0.16, 'metal', { x: 0.15, z: 1.05, ry: 0.9 }));
        g.add(wC(0.058, 0.058, 0.14, 8, 'dark', { z: 0.02 }));
        g.add(wC(0.054, 0.054, 0.08, 8, 'dark', { z: 0.66 }));
        muzzle.position.set(0, 0, 0.9);
        break;
      }
      case 'axe': {
        g.add(wC(0.05, 0.055, 1.05, 8, 'accent', { z: 0.35 }));
        g.add(wC(0.058, 0.058, 0.16, 8, 'dark', { z: 0.02 }));
        g.add(wB(0.09, 0.42, 0.3, 'metal', { y: 0.12, z: 0.82 }));
        g.add(wB(0.04, 0.5, 0.36, 'body', { y: 0.12, z: 0.86, x: 0.015 }));
        g.add(mxCone(0.11, 0.22, 6, skinMaterial(skin, 'metal'), { x: -0.08, y: 0.12, z: 0.82, rz: Math.PI / 2 }));
        g.add(wB(0.06, 0.16, 0.12, 'dark', { y: 0.12, z: 0.64 }));
        muzzle.position.set(0, 0, 0.9);
        break;
      }
      case 'pistol': {
        g.add(wB(0.13, 0.19, 0.46, 'body', { y: 0.08, z: 0.08 }));
        g.add(wB(0.12, 0.26, 0.15, 'dark', { y: -0.09, z: -0.08, rx: 0.28 }));
        g.add(wB(0.08, 0.08, 0.12, 'metal', { y: 0.09, z: 0.35 }));
        g.add(wB(0.1, 0.035, 0.3, 'accent', { y: 0.18, z: 0.1 }));
        g.add(wB(0.03, 0.08, 0.18, 'dark', { y: 0.03, z: 0.2 }));
        g.add(wB(0.06, 0.16, 0.04, 'dark', { y: 0.04, z: 0.365 }));
        muzzle.position.set(0, 0.09, 0.42);
        break;
      }
      case 'shotgun': {
        g.add(wC(0.045, 0.045, 0.95, 8, 'metal', { y: 0.07, z: 0.42 }));
        g.add(wC(0.03, 0.03, 0.7, 6, 'dark', { y: 0.015, z: 0.4 }));
        g.add(wB(0.12, 0.12, 0.28, 'accent', { y: -0.01, z: 0.42 }));
        g.add(wB(0.14, 0.19, 0.36, 'body', { y: 0.03, z: -0.02 }));
        g.add(wB(0.12, 0.24, 0.4, 'accent', { y: -0.07, z: -0.38, rx: -0.14 }));
        g.add(wB(0.14, 0.05, 0.2, 'dark', { y: 0.14, z: 0.24 }));
        g.add(wB(0.08, 0.03, 0.3, 'dark', { y: 0.15, z: 0.32 }));
        muzzle.position.set(0, 0.07, 0.92);
        break;
      }
      case 'smg': {
        g.add(wB(0.12, 0.21, 0.58, 'body', { y: 0.05, z: 0.14 }));
        g.add(wB(0.08, 0.32, 0.11, 'dark', { y: -0.17, z: 0.2, rx: -0.12 }));
        g.add(wB(0.07, 0.12, 0.32, 'dark', { y: 0.04, z: -0.28 }));
        g.add(wC(0.035, 0.035, 0.23, 6, 'metal', { y: 0.07, z: 0.53 }));
        g.add(wB(0.09, 0.2, 0.11, 'accent', { y: -0.08, z: -0.06, rx: 0.2 }));
        g.add(wB(0.09, 0.06, 0.26, 'accent', { y: 0.17, z: 0.2 }));
        g.add(wB(0.04, 0.05, 0.1, 'metal', { y: 0.16, z: 0.4 }));
        muzzle.position.set(0, 0.07, 0.66);
        break;
      }
      case 'ak47': {
        g.add(wB(0.11, 0.18, 0.62, 'body', { y: 0.04, z: 0.12 }));
        g.add(wB(0.1, 0.24, 0.42, 'accent', { y: -0.03, z: -0.38, rx: -0.1 }));
        g.add(wB(0.13, 0.13, 0.3, 'accent', { y: 0.03, z: 0.48 }));
        g.add(wB(0.08, 0.32, 0.14, 'dark', { y: -0.2, z: 0.2, rx: -0.4 }));
        g.add(wC(0.04, 0.04, 0.36, 6, 'metal', { y: 0.07, z: 0.78 }));
        g.add(wB(0.04, 0.13, 0.05, 'metal', { y: 0.14, z: 0.9 }));
        g.add(wB(0.09, 0.2, 0.11, 'accent', { y: -0.08, z: -0.08, rx: 0.25 }));
        g.add(wB(0.09, 0.035, 0.32, 'dark', { y: 0.155, z: 0.18 }));
        g.add(wB(0.04, 0.06, 0.16, 'metal', { x: 0.07, y: 0.08, z: 0.2 }));
        muzzle.position.set(0, 0.07, 0.97);
        break;
      }
      case 'ar': {
        g.add(wB(0.11, 0.19, 0.64, 'body', { y: 0.04, z: 0.12 }));
        g.add(wB(0.1, 0.22, 0.4, 'accent', { y: -0.01, z: -0.38 }));
        g.add(wB(0.09, 0.28, 0.12, 'dark', { y: -0.17, z: 0.16, rx: 0.15 }));
        g.add(wB(0.11, 0.12, 0.4, 'body', { y: 0.04, z: 0.58 }));
        g.add(wC(0.035, 0.035, 0.32, 6, 'metal', { y: 0.07, z: 0.91 }));
        g.add(wB(0.09, 0.11, 0.26, 'dark', { y: 0.2, z: 0.14 }));
        g.add(wB(0.07, 0.06, 0.16, 'metal', { y: 0.26, z: 0.16 }));
        g.add(wB(0.09, 0.2, 0.11, 'dark', { y: -0.08, z: -0.08, rx: 0.25 }));
        g.add(wB(0.02, 0.06, 0.3, 'accent', { x: 0.07, y: 0.13, z: 0.2 }));
        muzzle.position.set(0, 0.07, 1.08);
        break;
      }
      case 'lmg': {
        g.add(wB(0.17, 0.24, 0.72, 'body', { y: 0.04, z: 0.1 }));
        g.add(wB(0.24, 0.3, 0.3, 'accent', { y: -0.2, z: 0.06 }));
        g.add(wC(0.055, 0.055, 0.6, 8, 'metal', { y: 0.08, z: 0.76 }));
        g.add(wB(0.12, 0.24, 0.36, 'dark', { y: -0.02, z: -0.42 }));
        g.add(wB(0.04, 0.04, 0.42, 'dark', { y: -0.06, z: 0.86, rx: 0.35 }));
        g.add(wB(0.04, 0.04, 0.42, 'dark', { y: -0.06, z: 0.86, rx: -0.35, x: 0.04 }));
        g.add(wB(0.12, 0.09, 0.4, 'metal', { y: 0.18, z: 0.15 }));
        g.add(wB(0.08, 0.2, 0.11, 'dark', { y: -0.08, z: -0.08, rx: 0.25 }));
        g.add(wB(0.05, 0.07, 0.28, 'accent', { y: 0.05, z: 0.36, rx: 0.25 }));
        muzzle.position.set(0, 0.08, 1.08);
        break;
      }
      case 'flame': {
        g.add(wB(0.14, 0.21, 0.56, 'body', { y: 0.03, z: 0.08 }));
        g.add(mxCyl(0.13, 0.13, 0.44, 10, skinMaterial(skin, 'accent'), { rx: Math.PI / 2, y: -0.04, z: -0.32 }));
        g.add(wC(0.08, 0.08, 0.5, 8, 'metal', { y: 0.06, z: 0.62 }));
        g.add(wC(0.11, 0.07, 0.12, 8, 'dark', { y: 0.06, z: 0.92 }));
        g.add(mxCone(0.07, 0.22, 6, basic(0xffa62b), { y: 0.06, z: 1.05, rx: Math.PI / 2 }));
        g.add(wB(0.09, 0.2, 0.11, 'dark', { y: -0.09, z: -0.06, rx: 0.2 }));
        g.add(wC(0.1, 0.1, 0.06, 8, 'metal', { y: 0.06, z: 0.36 }));
        g.add(wC(0.1, 0.1, 0.06, 8, 'metal', { y: 0.06, z: 0.74 }));
        muzzle.position.set(0, 0.06, 1.1);
        break;
      }
      case 'minigun': {
        g.add(wB(0.24, 0.28, 0.52, 'body', { y: 0.04, z: 0.02 }));
        g.add(wB(0.18, 0.22, 0.28, 'accent', { y: -0.19, z: -0.02 }));
        g.add(wB(0.1, 0.22, 0.12, 'dark', { y: -0.09, z: -0.16, rx: 0.25 }));
        g.add(wB(0.06, 0.08, 0.34, 'dark', { y: 0.2, z: 0.12 }));
        spin = new T.Group();
        spin.position.set(0, 0.05, 0.28);
        const bg = new T.CylinderGeometry(0.035, 0.035, 0.78, 6);
        bg.rotateX(Math.PI / 2);
        const bm = skinMaterial(skin, 'metal');
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          const b = new T.Mesh(bg, bm);
          b.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.39);
          spin.add(b);
        }
        spin.add(mxCyl(0.14, 0.14, 0.07, 10, skinMaterial(skin, 'dark'), { rx: Math.PI / 2, z: 0.12 }));
        spin.add(mxCyl(0.15, 0.15, 0.06, 10, skinMaterial(skin, 'accent'), { rx: Math.PI / 2, z: 0.72 }));
        spin.add(mxCyl(0.12, 0.12, 0.05, 10, skinMaterial(skin, 'dark'), { rx: Math.PI / 2, z: 0.4 }));
        g.add(spin);
        muzzle.position.set(0, 0.05, 1.12);
        break;
      }
      case 'rocket': {
        g.add(wC(0.11, 0.11, 1.15, 10, 'body', { y: 0.13, z: 0.18 }));
        g.add(wC(0.135, 0.135, 0.1, 10, 'accent', { y: 0.13, z: 0.74 }));
        g.add(wC(0.135, 0.135, 0.1, 10, 'accent', { y: 0.13, z: -0.36 }));
        g.add(wC(0.14, 0.14, 0.08, 10, 'metal', { y: 0.13, z: 0.42 }));
        g.add(wB(0.08, 0.22, 0.1, 'dark', { y: -0.03, z: 0.02 }));
        g.add(wB(0.06, 0.14, 0.08, 'metal', { y: 0.31, z: 0.12 }));
        g.add(wB(0.14, 0.05, 0.22, 'dark', { y: 0.29, z: 0.12 }));
        g.add(mxCone(0.1, 0.28, 8, skinMaterial(skin, 'accent'), { y: 0.13, z: 0.9, rx: Math.PI / 2 }));
        g.add(wB(0.1, 0.28, 0.06, 'accent', { y: -0.2, z: -0.3 }));
        muzzle.position.set(0, 0.13, 1.1);
        break;
      }
      default: { // fists
        muzzle.position.set(0, 0, 0.35);
      }
    }
    g.add(muzzle);
    return { group: g, muzzle: muzzle, spin: spin, skinId: skin.id };
  }

  /* ============================================================
     OYUNCU (zırh skinleriyle uyumlu)
     ============================================================ */
  const _playerTex = {};
  function clothTexture(hex, kind) {
    const key = 'cloth_' + kind + '_' + hex;
    return makeCanvasTexture(key, 64, 64, function (x, w, h) {
      x.fillStyle = hexCss(hex); x.fillRect(0, 0, w, h);
      if (kind === 'armor') {
        x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1;
        for (let i = 0; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 20, h); x.stroke(); }
        x.fillStyle = 'rgba(0,0,0,0.22)';
        for (let i = 0; i < 9; i++) x.fillRect((i * 19) % w, (i * 23) % h, 5, 2);
        x.fillStyle = 'rgba(255,255,255,0.14)';
        for (let i = 0; i < 7; i++) x.fillRect((i * 13 + 4) % w, (i * 29 + 5) % h, 2, 6);
      } else if (kind === 'leather') {
        x.fillStyle = 'rgba(0,0,0,0.18)';
        for (let i = 0; i < 20; i++) x.fillRect((i * 17) % w, (i * 29) % h, 4, 2);
        x.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = 0; i < 12; i++) x.fillRect((i * 23) % w, (i * 11) % h, 3, 1);
      } else {
        x.globalAlpha = 0.16;
        for (let i = 0; i < 64; i += 4) { x.fillStyle = i % 8 ? '#000' : '#fff'; x.fillRect(0, i, w, 1); x.fillRect(i, 0, 1, h); }
        x.globalAlpha = 0.1; x.fillStyle = '#000';
        for (let i = 0; i < 14; i++) x.fillRect((i * 21) % w, (i * 33) % h, 6, 3);
        x.globalAlpha = 1;
      }
    }, { repeat: true });
  }
  function clothMat(hex, kind) {
    const key = 'cm|' + kind + '|' + hex;
    if (_matCache[key]) return _matCache[key];
    const m = new T.MeshLambertMaterial({ map: clothTexture(hex, kind), color: 0xffffff });
    _matCache[key] = m;
    return m;
  }
  function playerFaceTexture(armor) {
    const key = 'pface_' + armor.id;
    if (_playerTex[key]) return _playerTex[key];
    const css = hexCss(armor.colors.skin);
    const tex = makeCanvasTexture(key, 128, 128, function (x, w, h) {
      x.clearRect(0, 0, w, h);
      // ten gölgeleri
      const gr = x.createRadialGradient(w * 0.5, h * 0.45, 8, w * 0.5, h * 0.5, w * 0.62);
      gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      // kaşlar
      x.fillStyle = '#2a1c12';
      x.fillRect(25, 43, 30, 6); x.fillRect(73, 43, 30, 6);
      x.save(); x.translate(40, 46); x.rotate(-0.12); x.fillRect(-15, -3, 30, 6); x.restore();
      x.save(); x.translate(88, 46); x.rotate(0.12); x.fillRect(-15, -3, 30, 6); x.restore();
      // gözler
      x.fillStyle = '#f4f1ea'; x.fillRect(30, 54, 24, 11); x.fillRect(74, 54, 24, 11);
      x.fillStyle = armor.id === 'ranger' ? '#4f8b4a' : (armor.id === 'crimson' ? '#b3121f' : '#3d7fb8');
      x.beginPath(); x.arc(42, 59, 5.5, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(86, 59, 5.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#0c0c0c'; x.beginPath(); x.arc(42, 59, 2.6, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(86, 59, 2.6, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(39, 56, 2, 2); x.fillRect(83, 56, 2, 2);
      // kaş üstü gölge
      x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(26, 50, 32, 3); x.fillRect(70, 50, 32, 3);
      // burun
      x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 58); x.lineTo(59, 78); x.lineTo(68, 81); x.stroke();
      x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(58, 78, 12, 4);
      // ağız
      x.strokeStyle = '#5a2a22'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(46, 96); x.quadraticCurveTo(64, 101, 82, 95); x.stroke();
      x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.beginPath(); x.moveTo(50, 103); x.quadraticCurveTo(64, 106, 78, 103); x.stroke();
      // çene gölgesi
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.beginPath(); x.arc(64, 114, 20, 0, Math.PI); x.fill();
      // kamuflaj boyası (ormanci)
      if (armor.id === 'ranger' || armor.id === 'steel' || armor.id === 'ghost') {
        x.fillStyle = armor.id === 'ghost' ? 'rgba(160,205,230,0.42)' : 'rgba(40,70,30,0.4)';
        x.fillRect(24, 64, 20, 6); x.fillRect(84, 64, 20, 6); x.fillRect(52, 36, 24, 5);
      }
    });
    tex.colorSpace = T.SRGBColorSpace;
    _playerTex[key] = tex;
    return tex;
  }

  function buildPlayer(armorDef) {
    const A = armorDef || (Z.ARMOR_BY_ID && Z.ARMOR_BY_ID.recruit) || {
      id: 'recruit', colors: { shirt: 0x2f7de1, pants: 0x2b3a55, armor: 0x1c4f94, trim: 0xd9e2ec, cap: 0xd93a3a, skin: 0xffcc66, visor: 0x7fe0ff }, helmet: false
    };
    const C0 = A.colors;
    const matShirt = clothMat(C0.shirt, 'fabric');
    const matPants = clothMat(C0.pants, 'fabric');
    const matArmor = clothMat(C0.armor, 'armor');
    const matTrim = lam(C0.trim, { studs: false });
    const matSkin = lam(C0.skin, { studs: false });
    const matCap = clothMat(C0.cap, 'fabric');
    const matDark = lam(0x1d2229, { studs: false });
    const matBoot = clothMat(0x23272e, 'leather');
    const matVisor = lam(C0.visor, { studs: false, emissive: C0.visor, ei: 0.85 });
    const fpsHidden = [];
    const g = new T.Group();

    function leg(x, side) {
      const lg = new T.Group();
      lg.position.set(x, 0.88, 0);
      lg.add(mxCyl(0.17, 0.145, 0.46, 8, matPants, { y: -0.23 }));
      lg.add(mxBox(0.32, 0.16, 0.36, matArmor, { y: -0.47, z: 0.05 })); // dizlik
      lg.add(mxCyl(0.135, 0.115, 0.4, 8, matPants, { y: -0.68 }));
      lg.add(mxBox(0.27, 0.19, 0.05, matPants, { y: -0.68, z: 0.125 })); // tozluk
      lg.add(mxBox(0.32, 0.17, 0.46, matBoot, { y: -0.87, z: 0.06 }));
      lg.add(mxBox(0.34, 0.06, 0.48, matDark, { y: -0.955, z: 0.06 }));
      lg.add(mxBox(0.28, 0.06, 0.12, matTrim, { y: -0.78, z: 0.16 })); // bot bağcığı
      if (side > 0) lg.add(mxBox(0.08, 0.16, 0.14, matDark, { x: 0.19, y: -0.42, z: 0.05 })); // tabanca kılıfı
      return lg;
    }
    const legL = leg(-0.21, -1), legR = leg(0.21, 1);

    const torso = new T.Group();
    torso.add(mxBox(0.62, 0.22, 0.4, matPants, { y: 0.98 }));
    torso.add(mxBox(0.7, 0.1, 0.45, matDark, { y: 1.06 }));
    torso.add(mxBox(0.14, 0.1, 0.06, matTrim, { y: 1.06, z: 0.23 })); // toka
    torso.add(mxBox(0.58, 0.5, 0.38, matShirt, { y: 1.31 }));
    torso.add(mxBox(0.66, 0.26, 0.4, matShirt, { y: 1.5 }));
    // yelek / göğüs zırhı
    torso.add(mxBox(0.64, 0.5, 0.16, matArmor, { y: 1.36, z: 0.15 }));
    torso.add(mxBox(0.68, 0.08, 0.18, matTrim, { y: 1.6, z: 0.15 }));
    torso.add(mxBox(0.3, 0.16, 0.2, matArmor, { y: 1.14, z: 0.14 }));
    torso.add(mxBox(0.26, 0.09, 0.18, matDark, { y: 1.44, z: 0.235 }));
    torso.add(mxBox(0.12, 0.1, 0.18, matTrim, { y: 1.3, z: 0.235 }));
    torso.add(mxBox(0.12, 0.1, 0.18, matTrim, { x: -0.16, y: 1.3, z: 0.235 }));
    torso.add(mxBox(0.12, 0.1, 0.18, matTrim, { x: 0.16, y: 1.3, z: 0.235 }));
    // kemer göğüs cepleri
    torso.add(mxBox(0.14, 0.16, 0.12, matDark, { x: -0.2, y: 1.0, z: 0.22 }));
    torso.add(mxBox(0.14, 0.16, 0.12, matDark, { x: 0.2, y: 1.0, z: 0.22 }));
    // sırt çantası + telsiz anteni
    torso.add(mxBox(0.5, 0.55, 0.22, matDark, { y: 1.34, z: -0.3 }));
    torso.add(mxBox(0.42, 0.16, 0.24, matArmor, { y: 1.56, z: -0.31 }));
    torso.add(mxBox(0.1, 0.14, 0.1, matTrim, { x: 0.17, y: 1.22, z: -0.32 }));
    torso.add(mxCyl(0.014, 0.018, 0.52, 6, matDark, { x: -0.2, y: 1.86, z: -0.34 }));
    // omuz askıları
    torso.add(mxBox(0.1, 0.44, 0.06, matTrim, { x: -0.24, y: 1.4, z: 0.23 }));
    torso.add(mxBox(0.1, 0.44, 0.06, matTrim, { x: 0.24, y: 1.4, z: 0.23 }));

    function arm(x, side) {
      const ag = new T.Group();
      ag.position.set(x, 1.65, 0);
      const inner = new T.Group();
      inner.add(mxSph(side < 0 ? 0.19 : 0.18, matArmor, { y: 0.02, sx: 1.15, sy: 0.8, sz: 1.05 })); // omuz zırhı
      if (A.helmet) inner.add(mxBox(0.08, 0.16, 0.26, matTrim, { x: side * 0.11, y: -0.02 }));
      inner.add(mxCyl(0.125, 0.11, 0.36, 8, matShirt, { y: -0.24 }));
      inner.add(mxCyl(0.11, 0.105, 0.34, 8, matSkin, { y: -0.58 }));
      inner.add(mxBox(0.2, 0.14, 0.22, matArmor, { y: -0.43, z: 0.03 })); // dirsek koruması
      inner.add(mxBox(0.22, 0.24, 0.24, matDark, { y: -0.56, z: 0.02 })); // eldiven bileği
      inner.add(mxSph(0.13, matDark, { y: -0.78, sx: 0.9, sy: 0.85, sz: 1.05 })); // eldiven
      inner.add(mxBox(0.05, 0.1, 0.16, matTrim, { x: side * 0.1, y: -0.78, z: 0.02 }));
      ag.add(inner);
      ag.userData.inner = inner;
      if (side < 0) fpsHidden.push(ag);
      else fpsHidden.push(inner);
      return ag;
    }
    const armL = arm(-0.56, -1), armR = arm(0.56, 1);

    const head = new T.Group();
    head.position.set(0, 1.74, 0);
    head.add(mxCyl(0.11, 0.13, 0.16, 8, matSkin, { y: 0.06 }));
    head.add(mxSph(0.265, matSkin, { y: 0.31, sx: 1.0, sy: 1.08, sz: 0.96 }));
    // kulaklar
    head.add(mxSph(0.055, matSkin, { x: -0.26, y: 0.3, sx: 0.55, sy: 1.0, sz: 0.8 }));
    head.add(mxSph(0.055, matSkin, { x: 0.26, y: 0.3, sx: 0.55, sy: 1.0, sz: 0.8 }));
    // yüz
    const faceMat = new T.MeshBasicMaterial({ map: playerFaceTexture(A), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    const face = new T.Mesh(new T.PlaneGeometry(0.44, 0.47), faceMat);
    face.position.set(0, 0.31, 0.257);
    head.add(face);
    if (A.helmet) {
      // taktik kask + vizör + çene koruması
      head.add(mxCyl(0.05, 0.06, 0.2, 8, matDark, { x: -0.28, y: 0.44, z: -0.02 }));
      head.add(mxSph(0.31, matArmor, { y: 0.42, sx: 1.0, sy: 0.82, sz: 0.98, seg: 12, seg2: 8 }));
      head.add(mxBox(0.5, 0.13, 0.14, matArmor, { y: 0.43, z: 0.21 }));
      head.add(mxBox(0.43, 0.095, 0.05, matVisor, { y: 0.4, z: 0.285 }));
      head.add(mxBox(0.46, 0.06, 0.08, matTrim, { y: 0.48, z: 0.27 }));
      head.add(mxBox(0.38, 0.1, 0.22, matArmor, { y: 0.16, z: 0.12 }));
      head.add(mxBox(0.14, 0.07, 0.06, matDark, { x: -0.17, y: 0.24, z: 0.235 }));
      head.add(mxBox(0.14, 0.07, 0.06, matDark, { x: 0.17, y: 0.24, z: 0.235 }));
      head.add(mxBox(0.06, 0.3, 0.34, matTrim, { x: 0.31, y: 0.38, z: -0.02 }));
      head.add(mxBox(0.06, 0.3, 0.34, matTrim, { x: -0.31, y: 0.38, z: -0.02 }));
      head.add(mxCyl(0.025, 0.025, 0.26, 6, matDark, { x: 0.28, y: 0.62, z: -0.06 }));
    } else {
      // şapka
      head.add(mxSph(0.285, matCap, { y: 0.5, sx: 1.0, sy: 0.62, sz: 1.0, seg: 12, seg2: 8 }));
      head.add(mxBox(0.36, 0.045, 0.24, matCap, { y: 0.47, z: 0.26 }));
      head.add(mxBox(0.42, 0.05, 0.08, matTrim, { y: 0.49, z: 0.1 }));
      head.add(mxCyl(0.02, 0.02, 0.05, 6, matTrim, { y: 0.66 }));
    }

    g.add(legL, legR, torso, armL, armR, head);
    const shadow = blobShadow(0.62, 0.3);
    g.add(shadow);
    fpsHidden.push(legL, legR, torso, armL, head, shadow);
    g.scale.setScalar(0.88);
    return {
      group: g, legL: legL, legR: legR, armL: armL, armR: armR, head: head, torso: torso,
      weaponMount: armR, weapon: null, weaponId: null, muzzle: new T.Object3D(), fpsHidden: fpsHidden, armorId: A.id
    };
  }

  /* ============================================================
     ZOMBİLER — hiper-gerçekçi prosedürel çürümüş yaratıklar
     ============================================================ */
  const Z_SKINS = {
    walker: [0x8b9b62, 0x7a8a58, 0x95a06c],
    runner: [0xaab08a, 0x9ea67e],
    brute:  [0x6a7b52, 0x5f7049],
    boss:   [0x51445e, 0x463b54]
  };
  const Z_SHIRTS = {
    walker: [0x4d4a58, 0x6b4a3a, 0x3f505e, 0x6e3d3d, 0x4a5a4a],
    runner: [0x8a2f2f, 0xa3542a, 0x594a6b],
    brute:  [0x383d42, 0x4f382c],
    boss:   [0x2a1e3a]
  };
  const Z_PANTS = [0x2f3a45, 0x3a3540, 0x46413a, 0x27303a];
  const _zMatCache = {};
  function zSkinTexture(hex, type) {
    const key = 'zskin_' + hex + '_' + type;
    return makeCanvasTexture(key, 128, 128, function (x, w, h) {
      x.fillStyle = hexCss(hex); x.fillRect(0, 0, w, h);
      // çürük lekeler
      for (let i = 0; i < 26; i++) {
        const cx = (i * 53 + 11) % w, cy = (i * 71 + 7) % h, r = 5 + (i % 5) * 4;
        x.fillStyle = i % 3 === 0 ? shadeCss(hex, 0.62) : (i % 3 === 1 ? shadeCss(hex, 1.22) : shadeCss(0x5a3a4a, 0.9));
        x.globalAlpha = 0.34;
        x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      }
      // damarlar
      x.globalAlpha = 0.55; x.strokeStyle = '#5c2b33'; x.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        let px = (i * 37) % w, py = (i * 23) % h;
        x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 4; k++) { px += ((i + k) % 2 ? 1 : -1) * (8 + (k * 5) % 9); py += 9 + (k * 3) % 8; x.lineTo(px, py); }
        x.stroke();
      }
      // yaralar
      x.globalAlpha = 0.78;
      for (let i = 0; i < 3; i++) {
        const wx = 20 + i * 39, wy = 24 + ((i * 47) % 74);
        x.fillStyle = '#4a1218'; x.beginPath(); x.arc(wx, wy, 11, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#a5242c'; x.beginPath(); x.arc(wx, wy, 6, 0, Math.PI * 2); x.fill();
      }
      x.globalAlpha = 1;
    }, { repeat: true });
  }
  function zSkinMat(hex, type) {
    const key = 'zsm|' + type + '|' + hex;
    if (_zMatCache[key]) return _zMatCache[key];
    const m = new T.MeshLambertMaterial({ map: zSkinTexture(hex, type), color: 0xffffff });
    _zMatCache[key] = m;
    return m;
  }
  function zClothTexture(hex, kind) {
    const key = 'zcloth_' + kind + '_' + hex;
    return makeCanvasTexture(key, 64, 64, function (x, w, h) {
      x.fillStyle = hexCss(hex); x.fillRect(0, 0, w, h);
      // kir & leke
      for (let i = 0; i < 22; i++) {
        x.fillStyle = i % 3 === 0 ? 'rgba(30,22,16,0.35)' : (i % 3 === 1 ? 'rgba(96,18,20,0.4)' : 'rgba(210,200,170,0.14)');
        x.beginPath(); x.arc((i * 29 + 3) % w, (i * 43 + 5) % h, 2 + (i % 4) * 2.2, 0, Math.PI * 2); x.fill();
      }
      // yırtık dokuma
      x.globalAlpha = 0.22; x.fillStyle = '#000';
      for (let i = 0; i < 64; i += 4) x.fillRect(0, i, w, 1);
      x.globalAlpha = 1;
    }, { repeat: true });
  }
  function zClothMat(hex, kind) {
    const key = 'zcm|' + kind + '|' + hex;
    if (_zMatCache[key]) return _zMatCache[key];
    const m = new T.MeshLambertMaterial({ map: zClothTexture(hex, kind), color: 0xffffff });
    _zMatCache[key] = m;
    return m;
  }
  function zFaceTexture(skinHex, type) {
    const key = 'zface_' + type + '_' + skinHex;
    return makeCanvasTexture(key, 192, 192, function (x, w, h) {
      x.clearRect(0, 0, w, h);
      const boss = type === 'boss', brute = type === 'brute', runner = type === 'runner';
      // göz çukurları (koyu, çökük)
      x.fillStyle = 'rgba(18,14,12,0.72)';
      if (x.ellipse) {
        x.beginPath(); x.ellipse(62, 76, 26, 19, -0.12, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.ellipse(130, 76, 26, 19, 0.12, 0, Math.PI * 2); x.fill();
      } else {
        x.beginPath(); x.arc(62, 76, 22, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(130, 76, 22, 0, Math.PI * 2); x.fill();
      }
      // parlayan gözler
      const eyeCol = boss ? '#ff3b1f' : (runner ? '#e8ff5a' : (brute ? '#ff8a1f' : '#ff5a2e'));
      const glow = boss ? 'rgba(255,50,20,' : (runner ? 'rgba(220,255,80,' : 'rgba(255,110,40,');
      const eg = x.createRadialGradient(62, 78, 1, 62, 78, 17);
      eg.addColorStop(0, '#fff6d8'); eg.addColorStop(0.35, eyeCol); eg.addColorStop(1, glow + '0)');
      x.fillStyle = eg; x.beginPath(); x.arc(62, 78, 17, 0, Math.PI * 2); x.fill();
      const eg2 = x.createRadialGradient(130, 78, 1, 130, 78, 17);
      eg2.addColorStop(0, '#fff6d8'); eg2.addColorStop(0.35, eyeCol); eg2.addColorStop(1, glow + '0)');
      x.fillStyle = eg2; x.beginPath(); x.arc(130, 78, 17, 0, Math.PI * 2); x.fill();
      // kaş çıkıntısı gölgesi
      x.strokeStyle = 'rgba(10,8,8,0.55)'; x.lineWidth = 6;
      x.beginPath(); x.moveTo(34, 58); x.quadraticCurveTo(62, 48, 90, 62); x.stroke();
      x.beginPath(); x.moveTo(102, 62); x.quadraticCurveTo(130, 48, 158, 58); x.stroke();
      // burun kemiği / çürük
      x.fillStyle = 'rgba(20,12,10,0.65)';
      if (x.ellipse) { x.beginPath(); x.ellipse(84, 100, 12, 9, 0.2, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(108, 100, 12, 9, -0.2, 0, Math.PI * 2); x.fill(); }
      else { x.beginPath(); x.arc(84, 100, 9, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(108, 100, 9, 0, Math.PI * 2); x.fill(); }
      // yanak çöküntüsü
      x.fillStyle = 'rgba(0,0,0,0.24)';
      if (x.ellipse) { x.beginPath(); x.ellipse(42, 118, 16, 26, 0.25, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(150, 118, 16, 26, -0.25, 0, Math.PI * 2); x.fill(); }
      // ağız / kan
      const mouthY = brute || boss ? 138 : 142;
      x.fillStyle = boss ? '#1a0508' : '#26090c';
      if (x.ellipse) { x.beginPath(); x.ellipse(96, mouthY, boss || brute ? 46 : 36, boss || brute ? 22 : 16, 0, 0, Math.PI * 2); x.fill(); }
      else { x.beginPath(); x.arc(96, mouthY, 30, 0, Math.PI * 2); x.fill(); }
      // kan sızıntısı
      const bg = x.createLinearGradient(0, mouthY, 0, mouthY + 44);
      bg.addColorStop(0, 'rgba(170,20,24,0.85)'); bg.addColorStop(1, 'rgba(90,8,12,0)');
      x.fillStyle = bg;
      x.fillRect(70, mouthY, 8, 42); x.fillRect(96, mouthY + 2, 7, 48); x.fillRect(118, mouthY, 8, 34);
      if (boss) { x.fillStyle = 'rgba(255,110,30,0.55)'; x.fillRect(64, 26, 64, 8); }
      // yara izleri
      x.strokeStyle = 'rgba(110,24,28,0.7)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(140, 90); x.lineTo(158, 122); x.stroke();
      x.beginPath(); x.moveTo(40, 132); x.lineTo(58, 158); x.stroke();
    });
  }
  function zFaceMat(skinHex, type) {
    const key = 'zfm|' + skinHex + '|' + type;
    if (_zMatCache[key]) return _zMatCache[key];
    const tex = zFaceTexture(skinHex, type);
    const m = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: -2 });
    _zMatCache[key] = m;
    return m;
  }

  function buildZombieModel(typeId) {
    const def = Z.ZOMBIE_TYPES[typeId] || Z.ZOMBIE_TYPES.walker;
    const type = def.id || typeId;
    const isBoss = type === 'boss', isBrute = type === 'brute', isRunner = type === 'runner', isBig = isBoss || isBrute;
    const skinHex = isBoss ? Z.pick(Z_SKINS.boss) : Z.pick(Z_SKINS[type] || Z_SKINS.walker);
    const shirtHex = Z.pick(Z_SHIRTS[type] || Z_SHIRTS.walker);
    const pantsHex = Z.pick(Z_PANTS);
    const skinMat = zSkinMat(skinHex, type);
    const shirtMat = zClothMat(shirtHex, 'shirt');
    const pantsMat = zClothMat(pantsHex, 'pants');
    const boneMat = lam(0xd8d0b8, { studs: false });
    const goreMat = lam(0x4a1218, { studs: false });
    const darkMat = lam(0x1a1a1c, { studs: false });
    const metalMat = lam(0x5a6570, { studs: false });
    const toothMat = lam(0xe9e2c8, { studs: false });
    const eyeCol = isBoss ? 0xff3b1f : (isRunner ? 0xe8ff5a : (isBrute ? 0xff8a1f : 0xff5a2e));
    const eyeMat = basic(eyeCol);
    const g = new T.Group();
    const bw = isBig ? 1.28 : (isRunner ? 0.86 : 1);

    // kollar için omuz genişliği
    const armX = 0.58 * bw;

    function leg(x, side) {
      const lg = new T.Group();
      lg.position.set(x, 0.88, 0);
      lg.add(mxCyl(0.165, 0.15, 0.48, 8, pantsMat, { y: -0.23 }));
      if (type !== 'runner' && Math.random() < 0.8) lg.add(mxBox(0.29, 0.13, 0.3, darkMat, { y: -0.48, z: 0.05 })); // paçavra/diz
      lg.add(mxCyl(0.14, 0.115, 0.42, 8, skinMat, { y: -0.66 }));
      if (Math.random() < 0.55) lg.add(mxCyl(0.075, 0.06, 0.44, 6, pantsMat, { y: -0.66, z: 0.04, rz: side * 0.15 }));
      lg.add(mxBox(0.32, 0.15, 0.44, darkMat, { y: -0.86, z: 0.07 }));
      if (isBig) lg.add(mxCyl(0.19, 0.17, 0.12, 8, metalMat, { y: -0.38 }));
      if (Math.random() < 0.4) lg.add(mxBox(0.05, 0.24, 0.06, goreMat, { x: side * 0.13, y: -0.62, z: 0.13, rz: side * 0.2 }));
      return lg;
    }
    const legL = leg(-0.21 * bw, -1), legR = leg(0.21 * bw, 1);

    const torso = new T.Group();
    // kalça
    torso.add(mxBox(0.64 * bw, 0.26, 0.4 * bw, pantsMat, { y: 0.94 }));
    torso.add(mxBox(0.7 * bw, 0.1, 0.44 * bw, darkMat, { y: 1.06 }));
    // karın (açık yara / çürük)
    torso.add(mxSph(0.3 * bw, skinMat, { y: 1.17, sx: 1.08 * bw, sy: 0.85, sz: 0.86 }));
    torso.add(mxBox(0.26 * bw, 0.24, 0.06, goreMat, { y: 1.17, z: 0.25 * bw }));
    for (let i = 0; i < 3; i++) torso.add(mxBox(0.3 * bw, 0.035, 0.03, boneMat, { y: 1.09 + i * 0.08, z: 0.29 * bw, rz: (i % 2 ? 0.1 : -0.1) }));
    // göğüs kafesi
    if (isBig) {
      // çıplak dev göğüs + kaburga
      torso.add(mxSph(0.44 * bw, skinMat, { y: 1.42, sx: 1.25, sy: 1.02, sz: 0.9 }));
      for (let i = 0; i < 4; i++) {
        torso.add(mxBox(0.52 * bw, 0.045, 0.05, boneMat, { y: 1.2 + i * 0.11, z: 0.35 * bw, rz: i % 2 ? 0.12 : -0.12 }));
      }
      torso.add(mxBox(0.14 * bw, 0.36, 0.07, goreMat, { y: 1.36, z: 0.4 * bw }));
    } else {
      torso.add(mxBox(0.7 * bw, 0.56, 0.4 * bw, shirtMat, { y: 1.38 }));
      // yırtık gömlekten görünen göğüs
      torso.add(mxBox(0.34, 0.3, 0.06, goreMat, { x: 0.12, y: 1.38, z: 0.21 }));
      torso.add(mxSph(0.22, skinMat, { x: -0.14, y: 1.34, z: 0.19, sx: 0.9, sy: 1.1, sz: 0.4 }));
      for (let i = 0; i < 3; i++) torso.add(mxBox(0.3, 0.03, 0.035, boneMat, { x: 0.12, y: 1.29 + i * 0.09, z: 0.245, rz: i % 2 ? 0.12 : -0.05 }));
      // yırtık gömlek paçavraları
      torso.add(mxBox(0.2, 0.2, 0.04, shirtMat, { x: -0.24, y: 1.02, z: 0.23, rz: 0.2 }));
      torso.add(mxBox(0.16, 0.26, 0.04, shirtMat, { x: 0.26, y: 1.0, z: 0.23, rz: -0.25 }));
    }
    // omuzlar / köprücük kemiği
    torso.add(mxSph(0.2 * bw, isBig ? skinMat : shirtMat, { x: -0.4 * bw, y: 1.58, sx: 1.1, sy: 0.75, sz: 1.0 }));
    torso.add(mxSph(0.2 * bw, isBig ? skinMat : shirtMat, { x: 0.4 * bw, y: 1.58, sx: 1.1, sy: 0.75, sz: 1.0 }));
    torso.add(mxBox(0.32 * bw, 0.04, 0.05, boneMat, { y: 1.62, z: 0.17 * bw }));
    // omurga çıkıntıları
    for (let i = 0; i < 4; i++) torso.add(mxCone(0.055, 0.14, 5, boneMat, { y: 1.16 + i * 0.13, z: -0.23 * bw, rx: -1.2 }));

    if (isBrute) {
      // ağır riot zırhı kalıntıları
      torso.add(mxBox(0.9 * bw * 0.66, 0.34, 0.5 * bw, metalMat, { y: 1.46 }));
      torso.add(mxBox(0.56, 0.08, 0.54, darkMat, { y: 1.63 }));
      torso.add(mxBox(0.14, 0.14, 0.14, goreMat, { y: 1.46, z: 0.33 * bw }));
      torso.add(mxCone(0.1, 0.42, 6, boneMat, { x: -0.46, y: 1.86, z: 0, rz: 0.6 }));
      torso.add(mxCone(0.1, 0.42, 6, boneMat, { x: 0.46, y: 1.86, z: 0, rz: -0.6 }));
    }
    if (isBoss) {
      // kor çekirdekli göğüs + kemik taç / dikenler
      torso.add(mxTorus(0.2, 0.06, metalMat, { y: 1.42, z: 0.36 * bw }));
      torso.add(mxSph(0.15, basic(0xff7a1f), { y: 1.42, z: 0.39 * bw }));
      torso.add(mxSph(0.085, basic(0xffe27a), { y: 1.42, z: 0.44 * bw }));
      torso.add(mxBox(0.18, 0.18, 0.05, darkMat, { y: 1.42, z: 0.33 * bw }));
      // sırt dikenleri
      for (let i = 0; i < 5; i++) torso.add(mxCone(0.11, 0.42, 6, 0x2a2018, { y: 1.18 + i * 0.12, z: -0.36 * bw, rx: -0.9 }));
      torso.add(mxBox(0.72, 0.34, 0.2, 0x2a2433, { y: 1.5, z: -0.22 }));
    }

    function arm(x, side) {
      const ag = new T.Group();
      ag.position.set(x, 1.64, 0);
      const r = isBig ? 0.2 : (isRunner ? 0.12 : 0.15);
      ag.add(mxSph(r + 0.03, isBig ? (isBrute ? metalMat : skinMat) : shirtMat, { y: 0.0, sx: 1.05, sy: 0.85, sz: 1.0 }));
      // üst kol (yırtık kılıf ya da çıplak çürük ten)
      ag.add(mxCyl(r, r * 0.85, 0.4, 8, isBig || isRunner ? skinMat : shirtMat, { y: -0.24 }));
      ag.add(mxSph(r * 0.86, skinMat, { y: -0.45, sx: 0.9, sy: 0.9, sz: 0.95 }));
      // ön kol
      ag.add(mxCyl(r * 0.82, r * 0.64, 0.38, 8, skinMat, { y: -0.64 }));
      if (!isBig && !isRunner) ag.add(mxBox(r * 1.5, 0.14, r * 1.6, shirtMat, { y: -0.4 }));
      if (isBig) ag.add(mxCyl(r * 0.95, r * 0.8, 0.2, 8, metalMat, { y: -0.66 }));
      if (isBoss) {
        ag.add(mxCone(0.09, 0.42, 6, boneMat, { x: side * 0.22, y: -0.42, z: 0, rz: -side * 0.8 }));
      }
      // el & pençeler
      ag.add(mxSph(r * 0.72, skinMat, { y: -0.86, sx: 0.95, sy: 0.8, sz: 1.0 }));
      for (let i = 0; i < 3; i++) {
        ag.add(mxCone(isBig ? 0.04 : 0.028, isBig ? 0.19 : 0.14, 5, i === 1 ? goreMat : boneMat, { x: (i - 1) * 0.07, y: -0.99, z: 0.05, rx: 0.35 }));
      }
      return ag;
    }
    const armL = arm(-armX, -1), armR = arm(armX, 1);
    if (isBrute) {
      armL.add(mxBox(0.5, 0.3, 0.54, metalMat, { y: 0.03, x: -0.05 }));
      armR.add(mxBox(0.5, 0.3, 0.54, metalMat, { y: 0.03, x: 0.05 }));
    }
    if (isBoss) {
      armL.add(mxCone(0.2, 0.68, 6, boneMat, { x: -0.25, y: 0.1, z: 0, rz: 0.75 }));
      armR.add(mxCone(0.2, 0.68, 6, boneMat, { x: 0.25, y: 0.1, z: 0, rz: -0.75 }));
    }

    // ---- KAFA ----
    const head = new T.Group();
    head.position.set(0, 1.74, 0);
    head.add(mxCyl(0.12, 0.15, 0.18, 8, skinMat, { y: 0.04 }));
    const hr = isBig ? 13.5 : 12;
    // kafatası
    head.add(mxSph(0.27, skinMat, { y: 0.34, sx: isBoss ? 1.12 : 1.0, sy: 1.05, sz: 1.0, seg: hr, seg2: 10 }));
    // yüz dokusu
    const face = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), zFaceMat(hexCss(skinHex), type));
    face.position.set(0, 0.32, 0.262);
    head.add(face);
    // elmacık kemikleri & kaş
    head.add(mxSph(0.09, skinMat, { x: -0.16, y: 0.27, z: 0.19, sx: 1.1, sy: 0.7, sz: 0.8 }));
    head.add(mxSph(0.09, skinMat, { x: 0.16, y: 0.27, z: 0.19, sx: 1.1, sy: 0.7, sz: 0.8 }));
    head.add(mxBox(0.4, 0.07, 0.12, skinMat, { y: 0.45, z: 0.2, rx: 0.12 }));
    // gözler (parlayan)
    head.add(mxSph(0.047, eyeMat, { x: -0.105, y: 0.36, z: 0.255, seg: 8, seg2: 6 }));
    head.add(mxSph(0.047, eyeMat, { x: 0.105, y: 0.36, z: 0.255, seg: 8, seg2: 6 }));
    if (isBoss) {
      head.add(mxSph(0.028, eyeMat, { x: -0.185, y: 0.31, z: 0.235, seg: 6, seg2: 5 }));
      head.add(mxSph(0.028, eyeMat, { x: 0.185, y: 0.31, z: 0.235, seg: 6, seg2: 5 }));
    }
    // kulaklar
    head.add(mxSph(0.065, skinMat, { x: -0.275, y: 0.34, z: 0.0, sx: 0.5, sy: 1.0, sz: 0.8 }));
    head.add(mxSph(0.065, skinMat, { x: 0.275, y: 0.34, z: 0.0, sx: 0.5, sy: 1.0, sz: 0.8 }));
    // ağız boşluğu & çene
    const mouthW = isBig ? 0.36 : 0.28;
    head.add(mxBox(mouthW, 0.14, 0.1, goreMat, { y: 0.16, z: 0.22 }));
    head.add(mxBox(mouthW * 1.08, 0.1, 0.16, skinMat, { y: 0.13, z: 0.18, rx: 0.18 }));
    // dişler
    const toothN = isBig ? 6 : 5;
    for (let i = 0; i < toothN; i++) {
      const tx = -mouthW * 0.42 + i * (mouthW * 0.84 / (toothN - 1));
      head.add(mxCone(0.024, 0.075, 5, toothMat, { x: tx, y: 0.205, z: 0.255, rx: Math.PI }));
      if (i % 2 === 0) head.add(mxCone(0.022, 0.065, 5, toothMat, { x: tx + 0.01, y: 0.14, z: 0.25 }));
    }
    if (isBrute || isBoss) {
      head.add(mxCone(0.05, 0.18, 5, toothMat, { x: -mouthW * 0.46, y: 0.17, z: 0.25, rz: 0.2 }));
      head.add(mxCone(0.05, 0.18, 5, toothMat, { x: mouthW * 0.46, y: 0.17, z: 0.25, rz: -0.2 }));
    }
    // saç / kafa derisi kalıntısı / kask
    if (isBrute) {
      head.add(mxBox(0.6, 0.2, 0.56, metalMat, { y: 0.56, z: -0.02 }));
      head.add(mxBox(0.64, 0.08, 0.2, darkMat, { y: 0.46, z: 0.24 }));
    } else if (isBoss) {
      // kemik taç
      for (let i = 0; i < 7; i++) {
        const a = -1.0 + i * 0.33;
        head.add(mxCone(0.075, 0.38 + (i % 2) * 0.14, 6, i % 3 === 0 ? goreMat : boneMat, {
          x: Math.sin(a) * 0.24, y: 0.62 + Math.cos(a) * 0.05, z: -0.04 + Math.cos(a) * 0.16, rz: -Math.sin(a) * 0.7, rx: 0.15
        }));
      }
      head.add(mxBox(0.16, 0.1, 0.26, boneMat, { y: 0.56, z: -0.16 }));
    } else {
      // dağınık saç tutamları
      for (let i = 0; i < 6; i++) {
        head.add(mxCone(0.06, 0.16, 4, lam(0x1c1712, { studs: false }), {
          x: -0.18 + (i % 3) * 0.18, y: 0.6, z: -0.12 + Math.floor(i / 3) * 0.16, rx: Math.random() * 0.5 - 0.2, rz: (Math.random() - 0.5) * 0.7
        }));
      }
      if (isRunner) head.add(mxBox(0.3, 0.045, 0.2, lam(0x7a2a2a, { studs: false }), { y: 0.54, z: 0.06, rx: -0.1 })); // alın bandı
    }
    // boyun omurları
    head.add(mxCyl(0.075, 0.09, 0.12, 6, boneMat, { y: 0.06, z: 0.03 }));

    g.add(legL, legR, torso, armL, armR, head);
    g.add(blobShadow(isBig ? 0.86 : 0.62, 0.34));
    const sc = def.scale * 0.88;
    g.scale.setScalar(sc);

    // Can barı (kamera yönüne çevrilir)
    const bar = new T.Group();
    bar.position.y = 2.62;
    const barBg = new T.Mesh(new T.PlaneGeometry(1.0, 0.14), basic(0x111111, { opacity: 0.75 }));
    const fgGeo = new T.PlaneGeometry(0.94, 0.09);
    fgGeo.translate(0.47, 0, 0);
    const barFg = new T.Mesh(fgGeo, basic(typeId === 'boss' || isBoss ? 0xff3b30 : 0x7dff5a));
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
    makeFlag: makeFlag, flagPole: flagPole, skinCss: skinCss,
    buildPlayer: buildPlayer, buildZombieModel: buildZombieModel, buildGuardModel: buildGuardModel,
    buildWeapon: buildWeapon, buildTurretModel: buildTurretModel,
    buildF16: buildF16, buildHeli: buildHeli, buildBomber: buildBomber
  };
})(window.ZBD);
