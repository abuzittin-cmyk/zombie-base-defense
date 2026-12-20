/* WebAudio ile sentezlenen ses efektleri (audio.js) — harici ses dosyası yok */
window.ZBD = window.ZBD || {};

(function (Z) {
  function SFX() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.noiseBuf = null;
    this._last = {};
  }

  SFX.prototype.init = function () {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // 1 sn beyaz gürültü tamponu
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch (e) { this.ctx = null; }
  };

  SFX.prototype.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  };

  SFX.prototype.setEnabled = function (v) {
    this.enabled = !!v;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
  };

  SFX.prototype._ok = function (key, minGap) {
    if (!this.ctx || !this.enabled) return false;
    const t = this.ctx.currentTime;
    if (key) {
      if (this._last[key] && t - this._last[key] < (minGap || 0.03)) return false;
      this._last[key] = t;
    }
    return true;
  };

  SFX.prototype._tone = function (o) {
    const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    const v = o.vol || 0.2, a = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + o.dur + 0.02);
  };

  SFX.prototype._noise = function (o) {
    const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t0 + o.dur);
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    const v = o.vol || 0.25, a = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + o.dur + 0.02);
  };

  /* ---------- Efektler ---------- */
  SFX.prototype.click = function () { if (this._ok('click', 0.04)) this._tone({ freq: 660, to: 880, dur: 0.06, vol: 0.12, type: 'triangle' }); };
  SFX.prototype.denied = function () { if (this._ok('denied', 0.15)) { this._tone({ freq: 180, to: 120, dur: 0.18, vol: 0.18, type: 'sawtooth' }); } };
  SFX.prototype.pistol = function () { if (this._ok('pistol', 0.04)) { this._noise({ dur: 0.09, vol: 0.22, freq: 2600, to: 500, filter: 'bandpass', q: 0.7 }); this._tone({ freq: 260, to: 90, dur: 0.08, vol: 0.14, type: 'square' }); } };
  SFX.prototype.smg = function () { if (this._ok('smg', 0.035)) this._noise({ dur: 0.055, vol: 0.15, freq: 2200, to: 700, filter: 'bandpass', q: 0.8 }); };
  SFX.prototype.rifle = function () { if (this._ok('rifle', 0.04)) { this._noise({ dur: 0.1, vol: 0.24, freq: 1800, to: 380, filter: 'lowpass' }); this._tone({ freq: 170, to: 60, dur: 0.1, vol: 0.16, type: 'square' }); } };
  SFX.prototype.minigun = function () { if (this._ok('minigun', 0.045)) { this._noise({ dur: 0.05, vol: 0.14, freq: 1500, to: 600, filter: 'highpass' }); this._tone({ freq: 120, to: 70, dur: 0.05, vol: 0.08, type: 'sawtooth' }); } };
  SFX.prototype.shotgun = function () { if (this._ok('shotgun', 0.08)) { this._noise({ dur: 0.28, vol: 0.42, freq: 1400, to: 160, filter: 'lowpass' }); this._tone({ freq: 120, to: 45, dur: 0.22, vol: 0.26, type: 'square' }); } };
  SFX.prototype.flame = function () { if (this._ok('flame', 0.09)) this._noise({ dur: 0.22, vol: 0.14, freq: 600, to: 1400, filter: 'bandpass', q: 0.5 }); };
  SFX.prototype.rocket = function () { if (this._ok('rocket', 0.1)) { this._noise({ dur: 0.5, vol: 0.3, freq: 300, to: 2400, filter: 'bandpass', q: 1.2 }); this._tone({ freq: 90, to: 200, dur: 0.4, vol: 0.2, type: 'sawtooth' }); } };
  SFX.prototype.melee = function () { if (this._ok('melee', 0.06)) { this._noise({ dur: 0.12, vol: 0.18, freq: 900, to: 300, filter: 'bandpass', q: 1.4 }); this._tone({ freq: 300, to: 110, dur: 0.1, vol: 0.12, type: 'triangle' }); } };
  SFX.prototype.hit = function () { if (this._ok('hit', 0.045)) this._tone({ freq: 220 + Math.random() * 60, to: 90, dur: 0.07, vol: 0.1, type: 'square' }); };
  SFX.prototype.zdie = function (big) {
    if (!this._ok('zdie', 0.07)) return;
    this._tone({ freq: big ? 110 : 170, to: big ? 40 : 60, dur: big ? 0.5 : 0.22, vol: big ? 0.26 : 0.14, type: 'sawtooth' });
    this._noise({ dur: big ? 0.4 : 0.15, vol: big ? 0.2 : 0.1, freq: 500, to: 120, filter: 'lowpass' });
  };
  SFX.prototype.bossRoar = function () {
    if (!this._ok('roar', 0.5)) return;
    this._tone({ freq: 70, to: 38, dur: 1.1, vol: 0.35, type: 'sawtooth' });
    this._tone({ freq: 105, to: 55, dur: 0.9, vol: 0.22, type: 'square', delay: 0.08 });
    this._noise({ dur: 1.0, vol: 0.22, freq: 400, to: 90, filter: 'lowpass', delay: 0.05 });
  };
  SFX.prototype.coin = function () { if (this._ok('coin', 0.045)) { const f = 880 + Math.random() * 220; this._tone({ freq: f, dur: 0.07, vol: 0.1, type: 'triangle' }); this._tone({ freq: f * 1.5, dur: 0.1, vol: 0.09, type: 'triangle', delay: 0.045 }); } };
  SFX.prototype.gem = function () { if (this._ok('gem', 0.1)) { this._tone({ freq: 880, dur: 0.1, vol: 0.12, type: 'sine' }); this._tone({ freq: 1320, dur: 0.12, vol: 0.12, type: 'sine', delay: 0.07 }); this._tone({ freq: 1760, dur: 0.18, vol: 0.12, type: 'sine', delay: 0.14 }); } };
  SFX.prototype.buy = function () { if (this._ok('buy', 0.08)) { this._tone({ freq: 523, dur: 0.09, vol: 0.14, type: 'triangle' }); this._tone({ freq: 659, dur: 0.09, vol: 0.14, type: 'triangle', delay: 0.07 }); this._tone({ freq: 784, dur: 0.16, vol: 0.16, type: 'triangle', delay: 0.14 }); } };
  SFX.prototype.upgrade = function () {
    if (!this._ok('upgrade', 0.15)) return;
    [392, 523, 659, 784, 1046].forEach((f, i) => this._tone({ freq: f, dur: 0.16, vol: 0.15, type: 'triangle', delay: i * 0.07 }));
  };
  SFX.prototype.build = function () { if (this._ok('build', 0.09)) { this._tone({ freq: 140, to: 70, dur: 0.12, vol: 0.22, type: 'square' }); this._noise({ dur: 0.08, vol: 0.15, freq: 1800, filter: 'bandpass' }); } };
  SFX.prototype.waveStart = function () {
    if (!this._ok('wave', 0.5)) return;
    this._tone({ freq: 196, dur: 0.45, vol: 0.2, type: 'sawtooth' });
    this._tone({ freq: 294, dur: 0.6, vol: 0.2, type: 'sawtooth', delay: 0.28 });
  };
  SFX.prototype.victory = function () {
    if (!this._ok('victory', 0.4)) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) => this._tone({ freq: f, dur: 0.22, vol: 0.14, type: 'triangle', delay: i * 0.09 }));
  };
  SFX.prototype.explosion = function (big) {
    if (!this._ok('expl', 0.06)) return;
    this._noise({ dur: big ? 0.9 : 0.45, vol: big ? 0.5 : 0.3, freq: big ? 900 : 700, to: 60, filter: 'lowpass' });
    this._tone({ freq: big ? 90 : 120, to: 30, dur: big ? 0.7 : 0.35, vol: big ? 0.4 : 0.22, type: 'sine' });
  };
  SFX.prototype.laser = function () { if (this._ok('laser', 0.06)) { this._tone({ freq: 1400, to: 420, dur: 0.12, vol: 0.1, type: 'sawtooth' }); } };
  SFX.prototype.jet = function () { if (this._ok('jet', 0.5)) { this._noise({ dur: 2.2, vol: 0.26, freq: 500, to: 1600, filter: 'bandpass', q: 0.6, attack: 0.4 }); } };
  SFX.prototype.heli = function () { if (this._ok('heli', 0.25)) { this._tone({ freq: 85, to: 70, dur: 0.12, vol: 0.06, type: 'square' }); } };
  SFX.prototype.hurt = function () { if (this._ok('hurt', 0.2)) { this._tone({ freq: 200, to: 80, dur: 0.2, vol: 0.22, type: 'sawtooth' }); } };
  SFX.prototype.baseHit = function () { if (this._ok('basehit', 0.15)) { this._tone({ freq: 110, to: 55, dur: 0.16, vol: 0.2, type: 'square' }); this._noise({ dur: 0.12, vol: 0.12, freq: 600, filter: 'lowpass' }); } };
  SFX.prototype.alarm = function () {
    if (!this._ok('alarm', 0.8)) return;
    for (let i = 0; i < 3; i++) {
      this._tone({ freq: 660, dur: 0.22, vol: 0.16, type: 'square', delay: i * 0.5 });
      this._tone({ freq: 440, dur: 0.22, vol: 0.16, type: 'square', delay: i * 0.5 + 0.24 });
    }
  };

  Z.SFX = SFX;
})(window.ZBD);
