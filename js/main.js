/* ============================================================
   BAŞLATICI (main.js) — oyunu kurar, döngüyü ve pencere
   olaylarını yönetir.
   ============================================================ */
(function () {
  'use strict';

  function fail(msg) {
    const note = document.getElementById('load-note');
    if (note) { note.textContent = msg; note.classList.add('err'); }
    const bar = document.querySelector('#loading .load-bar');
    if (bar) bar.style.display = 'none';
  }

  function boot() {
    const Z = window.ZBD;
    if (typeof THREE === 'undefined' || !Z || !Z.Game || !Z.UI) {
      fail('Oyun dosyaları yüklenemedi. Lütfen sayfayı yenile.');
      return;
    }
    const canvas = document.getElementById('game');
    const loading = document.getElementById('loading');
    if (!canvas) { fail('Oyun alanı bulunamadı.'); return; }

    let game, ui;
    try {
      game = new Z.Game(canvas);
      game.menuMode = true;
      ui = new Z.UI(game);
    } catch (err) {
      if (window.console && console.error) console.error(err);
      fail('3B motor başlatılamadı. Tarayıcınız WebGL desteklemiyor olabilir.');
      return;
    }
    window.__ZBD = { game: game, ui: ui, Z: Z };

    /* ---------- ses: ilk kullanıcı hareketinde başlat ---------- */
    const unlockAudio = function () {
      try {
        game.sfx.init();
        game.sfx.resume();
      } catch (e) { /* ses yoksa sessiz devam */ }
    };
    ['pointerdown', 'touchstart', 'keydown', 'mousedown'].forEach(function (evt) {
      window.addEventListener(evt, unlockAudio, { passive: true, capture: true });
    });

    /* ---------- WebGL bağlamı koptuğunda duraklat ---------- */
    canvas.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault();
      game.hiddenPaused = true;
      if (ui.toast) ui.toast('⚠️ Grafik bağlamı koptu, bekleniyor...', 'bad');
    }, false);
    canvas.addEventListener('webglcontextrestored', function () {
      game.hiddenPaused = false;
      last = now();
      if (ui.toast) ui.toast('✅ Grafik yeniden yüklendi.', 'good');
    }, false);

    /* ---------- boyutlandırma ---------- */
    let resizeRaf = 0;
    const onResize = function () {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = 0;
        try { game.resize(); } catch (e) { /* yok */ }
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 120); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

    /* ---------- sekme / görünürlük ---------- */
    let last = now();
    function now() {
      return (window.performance && performance.now) ? performance.now() : Date.now();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        game.hiddenPaused = true;
        ui.clearMotion();
        game.save();
      } else {
        game.hiddenPaused = false;
        last = now();
      }
    });
    window.addEventListener('pagehide', function () { game.save(); });
    window.addEventListener('beforeunload', function () { game.save(); });
    window.addEventListener('blur', function () {
      // pencere odak dışına çıkınca (ör. sistem bildirimi) tuşları bırak
      if (ui.clearMotion) ui.clearMotion();
    });

    /* ---------- ana döngü ---------- */
    function frame(ts) {
      requestAnimationFrame(frame);
      const t = typeof ts === 'number' ? ts : now();
      let dt = (t - last) / 1000;
      last = t;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.05) {
        // büyük zaman sıçramalarında (sekme değişimi, donma) en fazla 2 alt adım işle
        let left = Math.min(dt, 0.1);
        let steps = 0;
        while (left > 0.0005 && steps < 2) {
          const s = Math.min(left, 0.05);
          game.loop(s);
          left -= s; steps++;
        }
      } else {
        game.loop(dt);
      }
    }

    // ilk kare çizildikten sonra yükleme ekranını kaldır
    game.loop(0);
    requestAnimationFrame(function (ts) {
      if (loading) loading.classList.add('done');
      last = typeof ts === 'number' ? ts : now();
      requestAnimationFrame(frame);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
