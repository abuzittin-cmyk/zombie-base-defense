/* ============================================================
   ZOMBIE BASE DEFENSE — Oyun Dengesi ve Tanımlar (config.js)
   Tüm silah, üs, taret, bekçi, hava aracı, zombi, gün ve
   ekonomi sayıları burada tutulur. Dengeyi değiştirmek için tek yer.
   ============================================================ */
window.ZBD = window.ZBD || {};

(function () {
  const Z = ZBD;

  Z.MAX_UPG = 10;
  Z.SAVE_KEY = 'zbd_save_v2';
  Z.LEADERBOARD_KEY = 'zbd_leaderboard_v1';
  Z.LEADERBOARD_MAX = 20;

  /* ---------------- LİDERLİK TABLOSU ----------------
     Yerel tarayıcı deposunda tutulan oyuncu rekorları (gün sayısına göre).
  */
  Z.leaderboardRead = function () {
    try {
      const raw = window.localStorage ? window.localStorage.getItem(Z.LEADERBOARD_KEY) : null;
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (e) { return e && typeof e.days === 'number'; }) : [];
    } catch (e) { return []; }
  };
  Z.leaderboardSubmit = function (name, days) {
    const n = Math.max(0, Math.round(days || 0));
    if (n <= 0) return Z.leaderboardRead();
    const nm = String(name || 'Avcı').slice(0, 18) || 'Avcı';
    const list = Z.leaderboardRead();
    let found = false;
    for (let i = 0; i < list.length; i++) {
      if (list[i].name === nm) { list[i].days = Math.max(list[i].days, n); list[i].at = Date.now(); found = true; break; }
    }
    if (!found) list.push({ name: nm, days: n, at: Date.now() });
    list.sort(function (a, b) { return b.days - a.days || (a.at || 0) - (b.at || 0); });
    const out = list.slice(0, Z.LEADERBOARD_MAX);
    try { if (window.localStorage) window.localStorage.setItem(Z.LEADERBOARD_KEY, JSON.stringify(out)); } catch (e) { /* yok */ }
    return out;
  };

  /* ---------------- SİLAHLAR ----------------
     kind: 'melee' | 'gun' | 'flame' | 'rocket'
     dmg: tek isabet hasarı (pompalıda saçma başına)
     rate: saniyedeki atış / vuruş
     range: menzil (m)
     mag / reload: şarjör ve doldurma (sn)
     pellets / spread / splash / burn / spinup: ek özellikler
  */
  Z.WEAPONS = [
    { id: 'fists',   name: 'Yumruk',                 icon: '👊', tier: 'Başlangıç', price: 0,       kind: 'melee',  dmg: 12,  rate: 2.4,  range: 2.8,  desc: 'Çıplak elle başla. Hızlı ama zayıf; ilk paranla sopa al.' },
    { id: 'bat',     name: 'Beyzbol Sopası',         icon: '🏏', tier: 'Başlangıç', price: 120,     kind: 'melee',  dmg: 26,  rate: 2.2,  range: 3.0,  desc: 'Sert ve ucuz. İlk yükseltmen için mükemmel.' },
    { id: 'crowbar', name: 'Levye',                  icon: '🔧', tier: 'Başlangıç', price: 420,     kind: 'melee',  dmg: 52,  rate: 2.6,  range: 3.1,  desc: 'Hızlı, ağır ve dayanıklı.' },
    { id: 'axe',     name: 'Balta',                  icon: '🪓', tier: 'Başlangıç', price: 1500,    kind: 'melee',  dmg: 110, rate: 1.9,  range: 3.2,  desc: 'Yakın dövüşün son kademesi. Kafa kırar.' },
    { id: 'pistol',  name: 'Tabanca',                icon: '🔫', tier: 'Hafif',     price: 550,     kind: 'gun',    dmg: 20,  rate: 4.5,  range: 15,   mag: 12,  reload: 1.1, spread: 0.02,  desc: 'İlk ateşli silahın. Sınırsız mermi, hızlı doldurma.' },
    { id: 'shotgun', name: 'Pompalı Tüfek',          icon: '💥', tier: 'Hafif',     price: 2400,    kind: 'gun',    dmg: 15,  pellets: 6, rate: 1.3, range: 11, mag: 6, reload: 1.7, spread: 0.17, desc: 'Yakından 6 saçma. Kalabalığı paramparça eder.' },
    { id: 'smg',     name: 'Hafif Makineli (SMG)',   icon: '🔫', tier: 'Otomatik',  price: 9500,    kind: 'gun',    dmg: 13,  rate: 11,   range: 15,   mag: 30,  reload: 1.5, spread: 0.07,  desc: 'Yüksek atış hızı, düşük hasar. Mermi yağmuru.' },
    { id: 'ak47',    name: 'AK-47',                  icon: '🔫', tier: 'Otomatik',  price: 38000,   kind: 'gun',    dmg: 28,  rate: 9,    range: 19,   mag: 30,  reload: 1.8, spread: 0.045, desc: 'Dengeli hasar ve menzil. Efsanevi güvenilirlik.' },
    { id: 'ar',      name: 'Taarruz Tüfeği',         icon: '🔫', tier: 'Otomatik',  price: 140000,  kind: 'gun',    dmg: 44,  rate: 11,   range: 21,   mag: 35,  reload: 1.5, spread: 0.03,  desc: 'Gelişmiş nişancı tüfeği. İsabetli ve ölümcül.' },
    { id: 'lmg',     name: 'Ağır Makineli (LMG)',    icon: '🔫', tier: 'Ağır',      price: 520000,  kind: 'gun',    dmg: 50,  rate: 12,   range: 21,   mag: 100, reload: 3.4, spread: 0.06,  desc: '100 mermilik şarjör. Uzun süre susmaz.' },
    { id: 'flame',   name: 'Alev Makinesi',          icon: '🔥', tier: 'Ağır',      price: 1100000, kind: 'flame',  dmg: 16,  rate: 12,   range: 9,    mag: 180, reload: 2.4, spread: 0.10, burn: 1,      desc: 'Yakın mesafe alev püskürtür ve zombileri yakmaya devam eder.' },
    { id: 'minigun', name: 'Minigun',                icon: '🌀', tier: 'Ağır',      price: 1500000, kind: 'gun',    dmg: 40,  rate: 20,   range: 20,   mag: 200, reload: 4.0, spread: 0.08,  spinup: 0.7,  desc: 'Namlu ısınır, zombiler erir. Saniyede 20 mermi!' },
    { id: 'rocket',  name: 'Roketatar',              icon: '🚀', tier: 'Ağır',      price: 2800000, kind: 'rocket', dmg: 650, rate: 0.9,  range: 26,   mag: 4,   reload: 2.6, splash: 4.4,   desc: 'Alan hasarı devasa. Dev zombilere ve sürülere karşı.' }
  ];
  Z.WEAPON_BY_ID = {};
  Z.WEAPONS.forEach(function (w) { Z.WEAPON_BY_ID[w.id] = w; });

  /* ---------------- SİLAH DESENLERİ (TÜCCAR) ----------------
     Tüccar her 8 günde bir üsse gelir ve aşağıdaki desenleri satar.
     Desenler tüm kuşanılan silahların görünümüne uygulanır.
     colors: body (gövde), accent (vurgu), dark (koyu parça), metal (metal)
     pattern: 'solid' | 'camo' | 'stripe' | 'blood' | 'ice' | 'gold' | 'fire' | 'void' | 'rainbow'
  */
  Z.WEAPON_SKINS = [
    { id: 'default', name: 'Fabrika Çıkışı',    icon: '🛠️', rarity: 'Başlangıç', price: 0,      currency: 'cash', pattern: 'solid',   colors: { body: 0x3b424c, accent: 0x8a6532, dark: 0x1f232a, metal: 0x8d99a6 }, desc: 'Standart mat kaplama. Tüm silahlarda kullanılabilir.' },
    { id: 'gold',    name: 'Altın Kaplama',     icon: '🏆', rarity: 'Efsanevi',  price: 6000,   currency: 'cash', pattern: 'gold',    colors: { body: 0xffc83d, accent: 0xfff0a8, dark: 0x6e4a08, metal: 0xffd86a }, desc: 'Işıl ışıl altın kaplama. Zengin avcıların gözdesi.' },
    { id: 'camo',    name: 'Orman Kamuflajı',   icon: '🌿', rarity: 'Sıradan',   price: 9000,   currency: 'cash', pattern: 'camo',    colors: { body: 0x4f6b3a, accent: 0x8a9a5b, dark: 0x2c3b22, metal: 0x7c8a6b }, desc: 'Orman yeşili kamuflaj deseni.' },
    { id: 'neon',    name: 'Neon Devre',        icon: '⚡', rarity: 'Nadir',     price: 18000,  currency: 'cash', pattern: 'stripe',  colors: { body: 0x121722, accent: 0x2ef2ff, dark: 0x070b12, metal: 0x2ef2ff }, desc: 'Karanlık gövdede parlayan siber devre çizgileri.' },
    { id: 'blood',   name: 'Kan Lekesi',        icon: '🩸', rarity: 'Nadir',     price: 30000,  currency: 'cash', pattern: 'blood',   colors: { body: 0x3a1416, accent: 0xc1121f, dark: 0x1d090b, metal: 0xb33a3a }, desc: 'Kırmızı lekelerle kaplı karanlık bir kabus.' },
    { id: 'desert',  name: 'Çöl Fırtınası',     icon: '🏜️', rarity: 'Nadir',     price: 45000,  currency: 'cash', pattern: 'camo',    colors: { body: 0xc2a46b, accent: 0xe6d3a3, dark: 0x6f5a35, metal: 0xb8a074 }, desc: 'Çöl kumlarına karışan sıcak tonlar.' },
    { id: 'ice',     name: 'Buz Kristali',      icon: '❄️', rarity: 'Destansı',  price: 75000,  currency: 'cash', pattern: 'ice',     colors: { body: 0x8fdcff, accent: 0xffffff, dark: 0x1e4a6b, metal: 0xc9f2ff }, desc: 'Donmuş çelik gibi parlayan buz mavisi doku.' },
    { id: 'fire',    name: 'Cehennem Alevi',    icon: '🔥', rarity: 'Destansı',  price: 120000, currency: 'cash', pattern: 'fire',    colors: { body: 0x3a0f05, accent: 0xff7a1f, dark: 0x1c0602, metal: 0xffb347 }, desc: 'İçten içe yanan kor ve alev desenleri.' },
    { id: 'void',    name: 'Hiçlik Yankısı',    icon: '🔮', rarity: 'Mitik',     price: 15,     currency: 'gems', pattern: 'void',    colors: { body: 0x1c1030, accent: 0xc26bff, dark: 0x0a0514, metal: 0x9a5cff }, desc: 'Mor enerji damarlarıyla örülmüş gizemli bir kaplama.' },
    { id: 'rainbow', name: 'Gökkuşağı Krom',    icon: '🌈', rarity: 'Mitik',     price: 30,     currency: 'gems', pattern: 'rainbow', colors: { body: 0xff6b6b, accent: 0xffe066, dark: 0x2b1f55, metal: 0x7be0ff }, desc: 'Her açıdan farklı renklerde parlayan krom.' }
  ];
  Z.WEAPON_SKIN_BY_ID = {};
  Z.WEAPON_SKIN_ORDER = Z.WEAPON_SKINS.map(function (s) { Z.WEAPON_SKIN_BY_ID[s.id] = s; return s.id; });

  /* ---------------- KARAKTER ZIRHLARI (ANA MENÜ → SKİN) ----------------
     unlock: { type: 'free' } | { type: 'days', n } | { type: 'cash', n } | { type: 'gems', n }
     colors: shirt (üst), pants, armor (göğüs zırhı), trim, cap (başlık/kask), skin, visor
  */
  Z.ARMOR_SKINS = [
    {
      id: 'recruit', name: 'Acemi Avcı', icon: '🧢', rarity: 'Başlangıç',
      desc: 'Mavi eşofman üstü, kırmızı şapka. Her kahraman böyle başlar.',
      unlock: { type: 'free' },
      colors: { shirt: 0x2f7de1, pants: 0x2b3a55, armor: 0x1c4f94, trim: 0xd9e2ec, cap: 0xd93a3a, skin: 0xffcc66, visor: 0x7fe0ff }, helmet: false
    },
    {
      id: 'ranger', name: 'Orman Bekçisi', icon: '🌲', rarity: 'Başlangıç',
      desc: 'Haki yeşil saha üniforması ve kamuflaj yeleği.',
      unlock: { type: 'free' },
      colors: { shirt: 0x4b6b3c, pants: 0x33422b, armor: 0x3a4f30, trim: 0x9aa36b, cap: 0x3f4a2b, skin: 0xe0ac69, visor: 0x9be26a }, helmet: false
    },
    {
      id: 'steel', name: 'Çelik Muhafız', icon: '🛡️', rarity: 'Nadir',
      desc: 'Ağır çelik göğüs zırhı ve tam kapalı kask.',
      unlock: { type: 'days', n: 4 },
      colors: { shirt: 0x3b4a5e, pants: 0x263040, armor: 0x7f8fa3, trim: 0xd6e2f0, cap: 0x6b7c92, skin: 0xe8b98a, visor: 0x8fe9ff }, helmet: true
    },
    {
      id: 'crimson', name: 'Kızıl Avcı', icon: '🩸', rarity: 'Nadir',
      desc: 'Kızıl zırh plakaları ve tehditkâr siyah kask.',
      unlock: { type: 'cash', n: 25000 },
      colors: { shirt: 0x3a1418, pants: 0x1d1012, armor: 0xb3121f, trim: 0xffb3b3, cap: 0x8f0d18, skin: 0xe0ac69, visor: 0xff5a5a }, helmet: true
    },
    {
      id: 'ghost', name: 'Beyaz Hayalet', icon: '👻', rarity: 'Destansı',
      desc: 'Kutup kamuflajı: buz beyazı zırh ve soluk mavi vizör.',
      unlock: { type: 'days', n: 12 },
      colors: { shirt: 0xd9e6f2, pants: 0x9fb3c8, armor: 0xf2f7fc, trim: 0x8fd8ff, cap: 0xdce8f5, skin: 0xe8b98a, visor: 0x5ae0ff }, helmet: true
    },
    {
      id: 'shadow', name: 'Gece Operasyonu', icon: '🌑', rarity: 'Destansı',
      desc: 'Siyah taktik zırh, neon camgöbeği ayrıntılar.',
      unlock: { type: 'cash', n: 60000 },
      colors: { shirt: 0x14161c, pants: 0x0c0e12, armor: 0x232833, trim: 0x2ef2ff, cap: 0x181b21, skin: 0xd9a77c, visor: 0x2ef2ff }, helmet: true
    },
    {
      id: 'golden', name: 'Altın Şövalye', icon: '👑', rarity: 'Mitik',
      desc: 'Efsanevi altın zırh. Cehennem Kapısı\'nın gerçek efendisi.',
      unlock: { type: 'gems', n: 25 },
      colors: { shirt: 0x3a2c12, pants: 0x241a0a, armor: 0xffc83d, trim: 0xfff0a8, cap: 0xd9a520, skin: 0xe8b98a, visor: 0xfff2a8 }, helmet: true
    }
  ];
  Z.ARMOR_BY_ID = {};
  Z.ARMOR_ORDER = Z.ARMOR_SKINS.map(function (a) { Z.ARMOR_BY_ID[a.id] = a; return a.id; });

  /* ---------------- ÜS AŞAMALARI ----------------
     hw: yarım genişlik (x), frontZ: ön duvar hattı, backZ: arka duvar hattı
     turretSlots / guardPosts: dünya koordinatları (x, y, z)
  */
  Z.BASES = [
    {
      level: 1, name: 'Baraka', title: 'Küçük Üs', cost: 0, hp: 140, hw: 4.6, frontZ: -4.4, backZ: 3.0,
      desc: 'Tahta barikatlar, basit çitler ve tek kişilik sığınak.',
      turretSlots: [[3.2, 1.52, -3.3]],
      guardPosts: [[-3.2, 0, -5.0], [-1.0, 0, -5.2], [1.2, 0, -5.2], [3.1, 0, -5.0], [-2.1, 0, -5.4], [0.1, 0, -5.5]],
      upgradeBonus: '1 taret yuvası, 1 bekçi, 2x daha fazla dayanıklılık'
    },
    {
      level: 2, name: 'Kuleler ve Duvarlar', title: 'Müstahkem Üs', cost: 1100, hp: 290, hw: 6.6, frontZ: -6.0, backZ: 4.4,
      desc: 'Beton duvarlar, gözetleme kuleleri, dikenli teller ve ilk mevziler.',
      turretSlots: [[-4.6, 2.92, -5.75], [0, 3.24, -5.75], [4.6, 2.92, -5.75]],
      guardPosts: [[-2.4, 2.6, -5.9], [2.4, 2.6, -5.9], [-5.7, 2.6, -5.8], [5.7, 2.6, -5.8], [-3.3, 2.6, -5.9], [3.3, 2.6, -5.9]],
      upgradeBonus: '2 taret yuvası, 1 bekçi, lazer taret açılır'
    },
    {
      level: 3, name: 'Şato / Kale', title: 'Taş Kale', cost: 22000, hp: 430, hw: 8.6, frontZ: -8.0, backZ: 5.0,
      desc: 'Yüksek taş surlar, burçlar, büyük kapılar ve geniş bir iç avlu.',
      turretSlots: [[-5.4, 4.5, -7.85], [-3.0, 5.22, -7.55], [0, 4.78, -7.75], [3.0, 5.22, -7.55], [5.4, 4.5, -7.85]],
      guardPosts: [[-0.98, 4.77, -8.05], [0.98, 4.77, -8.05], [-4.62, 4.2, -7.9], [4.62, 4.2, -7.9], [-6.05, 4.2, -7.9], [6.05, 4.2, -7.9]],
      upgradeBonus: '2 taret yuvası, 1 bekçi, havan topu açılır'
    },
    {
      level: 4, name: 'Askeri Üs', title: 'Askeri Karargâh', cost: 240000, hp: 570, hw: 10.2, frontZ: -9.3, backZ: 5.2,
      desc: 'Çelik hangarlar, radar, ağır makineli mevziler ve zırhlı araç garajı.',
      turretSlots: [[-8.7, 3.66, -9.0], [-5.8, 3.66, -9.0], [-2.9, 3.66, -9.0], [0, 4.42, -8.95], [2.9, 3.66, -9.0], [5.8, 3.66, -9.0], [8.7, 3.66, -9.0]],
      guardPosts: [[-7.25, 3.5, -9.12], [-4.35, 3.5, -9.12], [4.35, 3.5, -9.12], [7.25, 3.5, -9.12], [-1.7, 4.42, -8.95], [1.7, 4.42, -8.95]],
      upgradeBonus: '2 taret yuvası, 1 bekçi, HAVA ÜSSÜ ve füze rampası açılır'
    },
    {
      level: 5, name: 'Hava Üssü', title: 'Hava Kuvvetleri Üssü', cost: 1200000, hp: 720, hw: 12.2, frontZ: -4.6, backZ: 4.4,
      desc: 'Devasa uçuş pisti, kontrol kulesi, hangarlar ve savaş uçakları.',
      turretSlots: [[-10.4, 3.45, -4.35], [-7.8, 3.45, -4.35], [-5.2, 3.45, -4.35], [-2.6, 3.45, -4.35], [0, 4.32, -4.45], [2.6, 3.45, -4.35], [5.2, 3.45, -4.35], [7.8, 3.45, -4.35], [10.4, 3.45, -4.35]],
      guardPosts: [[-3.9, 3.3, -4.4], [3.9, 3.3, -4.4], [-6.5, 3.3, -4.4], [6.5, 3.3, -4.4], [-9.1, 3.3, -4.4], [9.1, 3.3, -4.4]],
      upgradeBonus: 'MAKSİMUM SEVİYE!'
    }
  ];
  Z.AIRFIELD = { z: -7.7, halfLen: 33, halfW: 2.3, jetParkX: -23, bomberParkX: 24 };

  /* ---------------- TARETLER ---------------- */
  Z.TURRET_TYPES = {
    mg:      { id: 'mg',      name: 'Makineli Taret', icon: '🔫', minBase: 1, cost: 1200,    growth: 1.60, dmg: 18,  rate: 6,    range: 16, proj: 'bullet',  desc: 'Hızlı ateş eden otomatik taret. Ekonomik ve güvenilir.' },
    laser:   { id: 'laser',   name: 'Lazer Taret',    icon: '⚡', minBase: 3, cost: 40000,   growth: 1.50, dmg: 52,  rate: 5,    range: 18, proj: 'laser',   desc: 'Anında isabet eden enerji ışını. Delici mermilerle 2 hedef.' },
    mortar:  { id: 'mortar',  name: 'Havan Topu',     icon: '💣', minBase: 4, cost: 260000,  growth: 1.45, dmg: 240, rate: 0.45, range: 26, proj: 'mortar',  splash: 4.6, desc: 'Uzağa bombalar yağdırır. Zombi kümelerini havaya uçurur.' },
    missile: { id: 'missile', name: 'Füze Rampası',   icon: '🚀', minBase: 5, cost: 1000000, growth: 1.40, dmg: 540, rate: 0.5,  range: 34, proj: 'missile', splash: 5.4, desc: 'Güdümlü füzeler. Dev zombilerin kâbusu.' }
  };
  Z.TURRET_ORDER = ['mg', 'laser', 'mortar', 'missile'];
  Z.MAX_TURRET_LV = 10;

  // Taret mühimmat yükseltmeleri (tek seferlik alınır, biri aktif edilir)
  Z.AMMO_TYPES = {
    normal:    { id: 'normal',    name: 'Normal Mermi',  icon: '⚪', cost: 0,     desc: 'Standart mühimmat.' },
    pierce:    { id: 'pierce',    name: 'Delici Mermi',  icon: '🔱', cost: 6000,  desc: 'Mermiler ilk hedefi geçip arkadaki zombiye de %60 hasar verir.' },
    explosive: { id: 'explosive', name: 'Patlayıcı Mermi', icon: '💥', cost: 45000, desc: 'Her isabet çevredeki zombilere %40 alan hasarı verir.' },
    flame:     { id: 'flame',     name: 'Alevli Mermi',  icon: '🔥', cost: 180000, desc: 'İsabet eden zombiler 3 saniye boyunca yanar.' }
  };
  Z.AMMO_ORDER = ['normal', 'pierce', 'explosive', 'flame'];

  /* ---------------- BEKÇİ ASKERLER ---------------- */
  Z.GUARDS = {
    baseCost: 350, costGrowth: 1.85, maxLv: 10, lvBaseCost: 600, lvCostGrowth: 2.0,
    dmg: 24, rate: 3.2, range: 15
  };

  /* ---------------- HAVA ARAÇLARI ---------------- */
  Z.AIR = {
    heli:   { id: 'heli',   name: 'Savaş Helikopteri', icon: '🚁', cost: 500000,  upCost: 250000,  maxLv: 5, dmg: 34, rate: 10, range: 23, rocketDmg: 320, rocketCd: 7, desc: 'Üssün üzerinde tur atar, zombileri tarar ve roket atar.' },
    f16:    { id: 'f16',    name: 'F-16 Savaş Uçağı',  icon: '✈️', cost: 2000000, upCost: 1000000, maxLv: 5, bombDmg: 900, bombs: 7, splash: 6.5, cooldown: 16, desc: 'Pistten kalkar, sürünün üzerinden bombalar bırakır. Büyük hedef!' },
    bomber: { id: 'bomber', name: 'Bombardıman Uçağı', icon: '🛩️', cost: 5000000, upCost: 2500000, maxLv: 5, bombDmg: 1600, bombs: 14, splash: 7, cooldown: 28, desc: 'Halı bombardımanı. Tüm cepheyi alevler içinde bırakır.' }
  };
  Z.AIR_ORDER = ['heli', 'f16', 'bomber'];

  /* ---------------- ZOMBİLER ---------------- */
  Z.ZOMBIE_TYPES = {
    walker: { id: 'walker', name: 'Yürüyen',    hpMult: 1,    speed: [1.9, 2.5],  dmg: 5,  atkInt: 1.2, scale: 1.0, radius: 0.5,  dropMult: 1,    gems: 0 },
    runner: { id: 'runner', name: 'Koşucu',     hpMult: 0.62, speed: [4.2, 5.0],  dmg: 4,  atkInt: 0.8, scale: 0.9, radius: 0.42, dropMult: 0.65, gems: 0 },
    brute:  { id: 'brute',  name: 'Kaba',       hpMult: 6,    speed: [1.25, 1.6], dmg: 16, atkInt: 1.4, scale: 1.6, radius: 0.85, dropMult: 5,    gems: 0 },
    boss:   { id: 'boss',   name: 'DEV ZOMBİ',  hpMult: 28,   speed: [1.05, 1.3], dmg: 55, atkInt: 1.5, scale: 2.7, radius: 1.45, dropMult: 28,   gems: 2 }
  };

  /* ---------------- GÜN SİSTEMİ ----------------
     Klasik dalga yapısı yerine günler vardır. Oyuncu her günü
     zombilerden hayatta kalarak tamamlar. Her 8. günde tüccar gelir.
  */
  Z.TRADER_INTERVAL = 8;
  Z.dayCount = function (n) { return Math.min(8 + 2 * n, 64); };
  Z.zombieHpMult = function (n) { return Math.pow(1.25, n - 1); };
  Z.zombieDrop = function (n, mult) { return Math.max(1, Math.round(14 * Math.pow(1.34, n - 1) * (mult || 1))); };
  Z.dayBonus = function (n) { return Math.round(70 * Math.pow(1.46, n - 1)); };
  Z.bossDay = function (n) { return n > 0 && n % 5 === 0; };
  Z.traderDay = function (n) { return n > 0 && n % Z.TRADER_INTERVAL === 0; };
  Z.nextTraderDay = function (day) {
    if (day > 0 && day % Z.TRADER_INTERVAL === 0) return day;
    return (Math.floor(Math.max(0, day) / Z.TRADER_INTERVAL) + 1) * Z.TRADER_INTERVAL;
  };

  Z.dayComposition = function (n) {
    const total = Z.dayCount(n);
    const bosses = (n >= 15 && n % 15 === 0) ? 2 : (n % 5 === 0 ? 1 : 0);
    let brutes = n >= 6 ? Math.min(Math.floor(total * 0.2), 1 + Math.floor((n - 6) / 2)) : 0;
    if (bosses) brutes = Math.floor(brutes * 0.6);
    const runners = n >= 3 ? Math.round(total * Math.min(0.35, 0.14 + 0.02 * (n - 3))) : 0;
    const walkers = Math.max(0, total - brutes - runners - bosses);
    const list = [];
    for (let i = 0; i < walkers; i++) list.push('walker');
    for (let i = 0; i < runners; i++) list.push('runner');
    for (let i = 0; i < brutes; i++) list.push('brute');
    // karıştır (Fisher-Yates) — boss'lar en sona
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = list[i]; list[i] = list[j]; list[j] = t;
    }
    for (let i = 0; i < bosses; i++) list.push('boss');
    return list;
  };

  /* ---------------- EKONOMİ YARDIMCILARI ---------------- */
  Z.roundNice = function (n) {
    if (n <= 0) return 0;
    if (n < 100) return Math.ceil(n / 5) * 5;
    const p = Math.pow(10, Math.floor(Math.log10(n)));
    const step = p / 4;
    return Math.ceil(n / step) * step;
  };

  Z.weaponStats = function (id, ws) {
    const d = Z.WEAPON_BY_ID[id];
    const lv = ws || {};
    const dmgLv = Math.min(Z.MAX_UPG, lv.dmgLv || 0);
    const magLv = Math.min(Z.MAX_UPG, lv.magLv || 0);
    const relLv = Math.min(Z.MAX_UPG, lv.relLv || 0);
    return {
      dmg: d.dmg * Math.pow(1.12, dmgLv),
      mag: d.mag ? Math.max(1, Math.round(d.mag * Math.pow(1.14, magLv))) : 0,
      reload: d.reload ? Math.max(0.25, d.reload * Math.pow(0.94, relLv)) : 0,
      rate: d.rate, range: d.range
    };
  };

  Z.weaponUpgradeCost = function (id, stat, curLv) {
    const d = Z.WEAPON_BY_ID[id];
    const P = Math.max(d.price, 200);
    const mult = stat === 'dmg' ? 0.30 : 0.20;
    return Z.roundNice(P * mult * Math.pow(1.55, curLv));
  };

  Z.turretStats = function (typeId, lv) {
    const t = Z.TURRET_TYPES[typeId];
    const L = Math.max(1, lv || 1);
    return {
      dmg: t.dmg * (1 + 0.25 * (L - 1)),
      rate: t.rate * (1 + 0.08 * (L - 1)),
      range: t.range + 0.25 * (L - 1),
      splash: t.splash || 0
    };
  };
  Z.turretBuildCost = function (typeId, slotIndex) {
    const t = Z.TURRET_TYPES[typeId];
    return Z.roundNice(t.cost * Math.pow(t.growth, slotIndex));
  };
  Z.turretUpgradeCost = function (typeId, slotIndex, curLv) {
    const t = Z.TURRET_TYPES[typeId];
    return Z.roundNice(t.cost * Math.pow(t.growth, slotIndex) * 0.55 * Math.pow(1.5, curLv - 1));
  };

  Z.guardHireCost = function (owned) {
    return Z.roundNice(Z.GUARDS.baseCost * Math.pow(Z.GUARDS.costGrowth, owned));
  };
  Z.guardLvCost = function (lv) {
    return Z.roundNice(Z.GUARDS.lvBaseCost * Math.pow(Z.GUARDS.lvCostGrowth, lv));
  };
  Z.guardStats = function (lv) {
    const g = Z.GUARDS;
    return { dmg: g.dmg * (1 + 0.3 * lv), rate: g.rate * (1 + 0.05 * lv), range: g.range };
  };

  Z.airStats = function (id, lv) {
    const a = Z.AIR[id];
    const L = Math.max(1, lv || 1);
    return {
      dmg: (a.dmg || a.bombDmg || 0) * (1 + 0.3 * (L - 1)),
      rocketDmg: (a.rocketDmg || 0) * (1 + 0.3 * (L - 1)),
      bombs: a.bombs || 0, splash: a.splash || 0, cooldown: a.cooldown || 0
    };
  };
  Z.airUpgradeCost = function (id, curLv) {
    const a = Z.AIR[id];
    return Z.roundNice(a.upCost * Math.pow(1.6, curLv - 1));
  };

  Z.maxTurretSlots = function (baseLevel) { return Z.BASES[baseLevel - 1].turretSlots.length; };
  Z.maxGuards = function (baseLevel) { return baseLevel + 1; };
  Z.baseHpMax = function (baseLevel) { return Z.BASES[baseLevel - 1].hp; };
  Z.playerHpMax = function (baseLevel) { return 100 + 20 * (baseLevel - 1); };

  /* ---------------- REKLAM ÖDÜLLERİ (SİMÜLE) ---------------- */
  Z.AD_REWARDS = {
    doubleWave: { id: 'doubleWave', icon: '💵', title: 'Günden 2x Para', desc: 'Bir sonraki günde düşen tüm paralar ve gün bonusu 2 katına çıkar.' },
    minigun:    { id: 'minigun',    icon: '🌀', title: '1 dk Minigun Dene', desc: '60 saniye boyunca bedava Minigun ile ateş et.' },
    f16:        { id: 'f16',        icon: '✈️', title: '1 dk F-16 Dene',    desc: '60 saniye boyunca F-16 üssünü korur ve zombileri bombalar.' },
    overdrive:  { id: 'overdrive',  icon: '⚡', title: 'Taretlere 2x Ateş Hızı', desc: '60 saniye boyunca tüm taretler iki kat hızlı ateş eder.' }
  };
  Z.AD_ORDER = ['doubleWave', 'minigun', 'f16', 'overdrive'];

  /* ---------------- MAĞAZA (SİMÜLE IAP) ---------------- */
  Z.SHOP_ITEMS = [
    { id: 'starter', icon: '🎁', name: 'Başlangıç Paketi', price: '$4.99', desc: 'Tabanca + Pompalı Tüfek + $5.000 nakit + 25 💎', once: true },
    { id: 'vip',     icon: '👑', name: 'VIP — Kalıcı 2x Para', price: '$9.99', desc: 'Ömür boyu tüm para kazanımları 2 katına çıkar.', once: true },
    { id: 'noads',   icon: '🚫', name: 'Reklamları Kaldır', price: '$2.99', desc: 'Geçiş reklamları tamamen kalkar. (Ödüllü reklamlar isteğe bağlı kalır.)', once: true },
    { id: 'gems_s',  icon: '💎', name: '50 Elmas', price: '$1.99', desc: 'Elmasları nakde çevir veya elinde tut.', gems: 50 },
    { id: 'gems_m',  icon: '💎', name: '150 Elmas', price: '$4.99', desc: 'En avantajlı orta paket.', gems: 150 },
    { id: 'gems_l',  icon: '💎', name: '400 Elmas', price: '$9.99', desc: 'Dev paket!', gems: 400 }
  ];

  /* ---------------- ÇEVRİMDIŞI KAZANÇ ---------------- */
  Z.OFFLINE = {
    minSeconds: 60,        // en az 1 dk geçmişse göster
    capMinutes: 240,       // en fazla 4 saat birikir
    perMinute: function (day, turretCount, guardCount) {
      // temel hız: zombi başına düşen para (gün ekonomisiyle aynı 14 × 1.34^(gün-1))
      const base = Z.zombieDrop(Math.max(1, day), 1);
      const defenders = 0.6 + 0.35 * turretCount + 0.2 * guardCount;
      return base * Math.min(defenders, 14);
    }
  };

  Z.GEM_TO_CASH = function (day) {
    // 10 elmas ≈ 50 zombi düşüşü değerinde nakit (gün ilerledikçe artar)
    return Math.round(Z.zombieDrop(Math.max(1, day), 1) * 50 / 5) * 5;
  };
})();
