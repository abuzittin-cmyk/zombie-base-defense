/* Yardımcı fonksiyonlar (utils.js) */
window.ZBD = window.ZBD || {};

(function (Z) {
  Z.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  Z.lerp = function (a, b, t) { return a + (b - a) * t; };
  Z.damp = function (a, b, lambda, dt) { return a + (b - a) * (1 - Math.exp(-lambda * dt)); };
  Z.rand = function (a, b) { return a + Math.random() * (b - a); };
  Z.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  Z.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  Z.dist2D = function (ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); };
  Z.easeOutBack = function (t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  Z.easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  Z.easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  // 1234567 -> "1.234.567"
  Z.fmtNum = function (n) {
    const v = Math.round(n || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  Z.fmtMoney = function (n) { return '$' + Z.fmtNum(n); };
  // kısa gösterim: 1450 -> "1,5B", 2450000 -> "2,45M"
  Z.fmtShort = function (n) {
    n = n || 0;
    if (n < 10000) return Z.fmtNum(n);
    if (n < 1000000) return (n / 1000).toFixed(n < 100000 ? 1 : 0).replace('.', ',') + 'B';
    if (n < 1000000000) return (n / 1000000).toFixed(n < 10000000 ? 2 : 1).replace('.', ',').replace(',0M', 'M').replace(',00M', 'M') + 'M';
    return (n / 1000000000).toFixed(2).replace('.', ',') + 'Mr';
  };
  Z.fmtMoneyShort = function (n) { return '$' + Z.fmtShort(n); };
  Z.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m > 0 ? (m + ' dk ' + s + ' sn') : (s + ' sn');
  };
  Z.fmtDuration = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h > 0) return h + ' sa ' + m + ' dk';
    return m + ' dk';
  };
})(window.ZBD);
