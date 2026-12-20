# 🧟 Zombi Üs Savunması — Cehennem Kapısı

Tasarım dokümanındaki **3B zombi dalga savunması + üs büyütme tycoon** oyununun oynanabilir HTML5 / Three.js prototipi.
Tek sayfadır, harici sunucu veya internet gerektirmez; `index.html` doğrudan açılarak (`file://`) çalışır.
Tüm arayüz ve oyun metinleri Türkçedir.

> **Özet:** Üssünü koru → zombileri öldürüp para topla → silah, taret, bekçi ve üs yükselt → 5 aşamada
> **Baraka → Kuleler ve Duvarlar → Şato / Kale → Askeri Üs → Hava Üssü**'ne ulaş → 2.000.000 $'lık
> **F-16** ve 5.000.000 $'lık **Bombardıman Uçağı** ile sonsuz dalgalarda hayatta kal.

---

## 🚀 Çalıştırma

### Android / Termux (bu cihaz)
```bash
cd ~/zombie-base-defense

# 1) Doğrudan tarayıcıda aç (dosya olarak, sunucusuz):
termux-open --content-type text/html index.html
#   (açılan uygulama tarayıcı değilse: termux-open --chooser --content-type text/html index.html → Chrome'u seç)

# 2) Ya da yerel sunucu ile:
python -m http.server 8080
#   → Chrome'da: http://localhost:8080
```

### Masaüstü
`index.html` dosyasına çift tıklayın (Chrome / Edge / Firefox). Alternatif: klasörde `python3 -m http.server 8080`.

### Gereksinimler
- WebGL destekli modern tarayıcı (Chrome, Edge, Firefox, Safari).
- İnternet bağlantısı **gerekmez** — Three.js r158 (`lib/three.min.js`) ve tüm kodlar yereldir.
- Konsolda Three.js'in "Scripts build/three.js are deprecated…" uyarısı görünebilir; zararsızdır (UMD sürümünün son sürümü kullanılıyor).
- Ses, ilk dokunuş / tuş basışından sonra WebAudio ile sentezlenerek başlar (harici ses dosyası yoktur).
- WebGL başlatılamazsa yükleme ekranında Türkçe bir hata mesajı gösterilir.

---

## 🎮 Kontroller

| İşlem | Dokunmatik | Klavye / Fare |
|---|---|---|
| Hareket | Sol joystick | `W A S D` veya ok tuşları |
| Ateş | 🔥 **ATEŞ** butonu (basılı tut) | `Boşluk` (basılı tut) |
| Otomatik ateş | 🎯 **Oto** butonu (varsayılan: **AÇIK**) | Ayarlar veya 🎯 butonu |
| Silah değiştir | 🔄 butonu (sahip olunan silahlar arasında döner) | `Q` / `E` / `Tab` |
| Mağaza | 🛒 **Mağaza** | `B` |
| Dalgayı hemen başlat | Karttaki **▶ Hemen Başlat** | `Enter` |
| Modal / reklam kapat | ✕ / ekrana dokun | `Esc` |

- **Otomatik nişan her zaman açıktır:** Menzildeki en yakın zombiye (roket/havan gibi alan silahlarında en kalabalık kümeye veya boss'a)
  kendiliğinden nişan alınır. **Otomatik ateş** açıkken (varsayılan) hedefe otomatik ateş edilir;
  kapatırsan ATEŞ butonuna / boşluk tuşuna basılı tutman gerekir.
- Mağaza, ayarlar, çevrimdışı kazanç penceresi ve reklam katmanı açıkken **oyun duraklar**.
- Sekme arka plana atılırsa oyun duraklar ve kayıt yazılır; geri dönünce kaldığı yerden devam eder.
- Ayarlar → **Titreşim** açıksa vurulma, patlama ve satın alımlarda telefon titrer (destekleyen cihazlarda).

---

## 🕹️ Oyun Döngüsü

1. **Dalga başlar** → zombiler cephenin gerisinden (kuzeyden) üsse doğru yürür.
2. Zombileri öldür: düşen **para** (ve boss'lardan **elmas**) otomatik olarak oyuncuya uçar (yerleşik mıknatıs).
3. Dalga temizlenince **dalga bonusu** alınır, üs **%20 kendini onarır** ve 8 saniyelik mağaza molası başlar.
4. **Defend → Earn → Upgrade → Grow:** silah / taret / bekçi / üs yatırımlarıyla bir sonraki dalgaya hazırlan.
5. Her 5. dalga **💀 DEV ZOMBİ (boss)** dalgasıdır (15, 30, …'da 2 boss). Boss üsse çok ağır hasar verir.
6. Üs yıkılırsa o dalga ödülsüz biter, nakdinin **%20'si** kaybedilir ve üs tamamen onarılmış olarak yeniden kurulur.
7. Oyuncu ölürse 2,4 saniye sonra üssün önünde yeniden doğar (para kaybı yok).

### Düşmanlar
| Zombi | Özellik | İlk dalga |
|---|---|---|
| 🧟 Yürüyen | Standart, yavaş | 1 |
| 🏃 Koşucu | Hızlı, düşük can | 3 |
| 💪 Kaba (Brute) | 6× can, yavaş, üsse ağır vurur | 6 |
| 💀 DEV ZOMBİ (boss) | 28× can, 55 hasar/vuruş, öldürünce 2 💎 | 5 (her 5 dalgada) |

Dalga formülü: zombi sayısı `min(8 + 2×dalga, 64)`, can `26 × 1.25^(dalga−1) × tür çarpanı`, en fazla 34 zombi aynı anda sahnede.

---

## 🏰 Üs Aşamaları (5 seviye)

| Sv. | Üs | Maliyet | Dayanıklılık | Taret yuvası | Maks. bekçi | Oyuncu canı | Açılanlar |
|---|---|---|---|---|---|---|---|
| 1 | 🏕️ **Baraka** | Ücretsiz | 140 | 1 | 2 | 100 | Başlangıç |
| 2 | 🧱 **Kuleler ve Duvarlar** | $1.100 | 290 | 3 | 3 | 120 | 2 yuva, 1 bekçi, lazer taret |
| 3 | 🏯 **Şato / Kale** | $22.000 | 430 | 5 | 4 | 140 | 2 yuva, 1 bekçi, havan topu |
| 4 | 🏗️ **Askeri Üs** | $240.000 | 570 | 7 | 5 | 160 | 2 yuva, 1 bekçi, füze rampası, hava araçlarına hazırlık |
| 5 | ✈️ **Hava Üssü** | $1.200.000 | 720 | 9 | 6 | 180 | Pist, kontrol kulesi, hangarlar, F-16 / bombardıman / helikopter |

- Yükseltme anında **3,8 saniyelik sinematik dönüşüm** oynar (kamera üssün etrafında döner, yeni üs parça parça inşa edilir, altın konfeti + ekran parlaması).
- Yeni üs tam dayanıklılıkla gelir; oyuncu canı da üs seviyesiyle artar.
- Üs onarımı: eksik can oranına göre fiyatlanır, bir seferde %50 onarır. Her dalga sonunda ayrıca **%20 ücretsiz onarım**.

---

## ⚔️ Silahlar (13 adet, her biri yükseltilebilir)

| Sınıf | Silah | Fiyat | Hasar | Hız | Menzil | Şarjör | Doldurma | Not |
|---|---|---|---|---|---|---|---|---|
| Yakın | 👊 Yumruk | $0 | 12 | 2,4/sn | 2,8 m | — | — | Başlangıç |
| Yakın | 🏏 Beyzbol Sopası | $120 | 26 | 2,2/sn | 3,0 m | — | — | İlk yükseltme |
| Yakın | 🔧 Levye | $420 | 52 | 2,6/sn | 3,1 m | — | — | Hızlı ve sert |
| Yakın | 🪓 Balta | $1.500 | 110 | 1,9/sn | 3,2 m | — | — | Yakın dövüşün sonu |
| Hafif | 🔫 Tabanca | $550 | 20 | 4,5/sn | 15 m | 12 | 1,1 sn | İlk ateşli |
| Hafif | 💥 Pompalı Tüfek | $2.400 | 15×6 | 1,3/sn | 11 m | 6 | 1,7 sn | 6 saçma |
| Otomatik | 🔫 SMG | $9.500 | 13 | 11/sn | 15 m | 30 | 1,5 sn | Mermi yağmuru |
| Otomatik | 🔫 AK-47 | $38.000 | 28 | 9/sn | 19 m | 30 | 1,8 sn | Dengeli |
| Otomatik | 🔫 Taarruz Tüfeği | $140.000 | 44 | 11/sn | 21 m | 35 | 1,5 sn | İsabetli |
| Ağır | 🔫 LMG | $520.000 | 50 | 12/sn | 21 m | 100 | 3,4 sn | Uzun şarjör |
| Ağır | 🔥 Alev Makinesi | $1.100.000 | 16 | 12/sn | 9 m | 180 | 2,4 sn | 3 sn yanma etkisi |
| Ağır | 🌀 Minigun | $1.500.000 | 40 | 20/sn | 20 m | 200 | 4,0 sn | 0,7 sn namlu ısınması |
| Ağır | 🚀 Roketatar | $2.800.000 | 650 | 0,9/sn | 26 m | 4 | 2,6 sn | 4,4 m alan hasarı |

**Yükseltmeler (10 kademe, kalıcı):** 💥 Hasar +%12 · 📦 Şarjör +%14 · ⚡ Doldurma −%6 (kademe başına; yakın dövüş silahlarında yalnızca hasar).
Tüm ateşli silahlar sınırsız mermi kullanır, yalnızca şarjör doldurulur.

### Mühimmat (silahlar + taretler için, biri aktif)
| Mühimmat | Fiyat | Etki |
|---|---|---|
| ⚪ Normal Mermi | Her zaman | Standart |
| 🔱 Delici Mermi | $6.000 | İlk hedefi geçip arkadaki zombiye %60 hasar |
| 💥 Patlayıcı Mermi | $45.000 | İsabette çevreye %40 alan hasarı |
| 🔥 Alevli Mermi | $180.000 | İsabet eden zombi 3 saniye yanar |

---

## 🔫 Taretler, 🪖 Bekçiler ve ✈️ Hava Kuvvetleri

**Taretler** üssün önündeki yuvalara kurulur, menzildeki zombilere otomatik ateş eder, 10 kademeye kadar yükseltilir.
Yuva maliyeti her yeni yuvada sırasıyla ×1,60 (makineli) / ×1,50 (lazer) / ×1,45 (havan) / ×1,40 (füze) katına çıkar.

| Taret | Gerekli üs | Kurulum | Hasar | Hız | Menzil | Özellik |
|---|---|---|---|---|---|---|
| 🔫 Makineli Taret | Sv.1 | $1.200 | 18 | 6/sn | 16 m | Ekonomik |
| ⚡ Lazer Taret | Sv.2 | $40.000 | 52 | 5/sn | 18 m | Anında isabet, deliciyle 2 hedef |
| 💣 Havan Topu | Sv.4 | $260.000 | 240 | 0,45/sn | 26 m | 4,6 m alan hasarı |
| 🚀 Füze Rampası | Sv.5 | $1.000.000 | 540 | 0,5/sn | 34 m | 5,4 m alan, boss avcısı |

**Bekçi askerler** üs seviyesine göre 2–6 kişilik kadroyla ön mevzilerde nöbet tutar ve menzile giren zombilere otomatik ateş eder.
İşe alma her askerde %85 pahalılaşır; eğitim (10 kademe) tüm bekçilerin hasarını (+%30/kademe) ve atış hızını (+%5/kademe) artırır.

**Hava araçları** (yalnızca Hava Üssü'nde, 5 kademe yükseltilebilir):

| Araç | Fiyat | Görev |
|---|---|---|
| 🚁 Savaş Helikopteri | $500.000 | Üssün üzerinde tur atar, tarar ve roket atar |
| ✈️ F-16 Savaş Uçağı | **$2.000.000** | Pistten kalkar, sürünün üzerinden 7 bomba bırakır (16 sn bekleme) |
| 🛩️ Bombardıman Uçağı | **$5.000.000** | Halı bombardımanı: 14 bomba, geniş alan (28 sn bekleme) |

Hava araçlarının bomba hasarı dalga ilerledikçe hafifçe ölçeklenir (`1 + 0,12 × max(0, dalga − 12)`).

---

## 📺 Simüle Reklamlar, 💎 Mağaza ve 🌙 Çevrimdışı Kazanç

> **Önemli:** Reklamlar, ödeme ve mağaza tamamen **simülasyondur**. Gerçek reklam ağı, Google Play Billing veya ödeme altyapısı bağlı değildir; hiçbir ücret alınmaz.

- **Ödüllü reklamlar (5 sn sahte reklam ekranı):**
  - 💵 **Dalgadan 2x Para** — sonraki dalganın tüm düşüşleri ve bonusu 2 kat (VIP ile birlikte 4 kat).
  - 🌀 **1 dk Minigun Dene** — 60 sn bedava Minigun.
  - ✈️ **1 dk F-16 Dene** — 60 sn ücretsiz F-16 desteği (üs seviyesinden bağımsız).
  - ⚡ **Taretlere 2x Ateş Hızı** — 60 sn taretler iki kat hızlı ateş eder.
- **Geçiş reklamı:** Her 4 temizlenen dalgada bir (3,5 sn sahte reklam; "Reklamları Kaldır" paketi alınınca kapanır).
- **Mağaza (demo IAP):** Başlangıç Paketi ($4.99), VIP Kalıcı 2x Para ($9.99), Reklamları Kaldır ($2.99), 50/150/400 💎 paketleri.
  Hepsi tek dokunuşla ücretsiz tanımlanır. Elmaslar **10 💎 → 50 zombi düşüşü değerinde nakit** olarak çevrilir (dalga ilerledikçe artar).
- **Çevrimdışı kazanç:** Oyun kapalıyken 1 dakikadan uzun süre geçtiyse, dalga seviyesi ve taret/bekçi sayısına göre
  en fazla **4 saatlik** kazanç birikir; açılışta "Topla" ya da reklam izleyip **2x** alma seçeneği sunulur.

### 💾 Kayıt
- Otomatik kayıt: her 6 saniyede bir, dalga başlangıç/sonunda, satın almalarda, sekme gizlenince ve sayfa kapanırken.
- Konum: tarayıcının `localStorage` deposu (`zbd_save_v1`). Ayarlar ayrı anahtarda (`zbd_settings_v1`).
- Ayarlar → **💾 Şimdi Kaydet**, **🔄 Oyunu Sıfırla** (iki adımlı onay) ve en altta gizli **`+$500.000 (demo)`** düğmesi.

---

## 📈 Denge ve İlerleme Eğrisi

Ekonomi `js/config.js` içinde tek yerden ayarlanır:
- Zombi düşüşü: `14 × 1.34^(dalga−1)` (tür çarpanıyla)
- Dalga bonusu: `70 × 1.46^(dalga−1)`
- Çevrimdışı ve elmas takası aynı `zombieDrop` tabanını kullanır.

Akıllı bot simülasyonu (`test/smoke.js` bölüm 8, 34 dalga, rastgeleliğe göre ±1–2 dalga oynar):

| Kilometre taşı | Tipik dalga |
|---|---|
| İlk silah (Beyzbol Sopası) | 2 |
| İlk tabanca | 5–9 |
| Üs Sv.2 — Kuleler ve Duvarlar | 6 |
| Üs Sv.3 — Şato / Kale | 15 |
| Üs Sv.4 — Askeri Üs | 21 |
| Üs Sv.5 — Hava Üssü | 25–28 |
| F-16 | 28 |
| Bombardıman Uçağı | 30–31 |
| Tüm 13 silah | 29 civarı |

Bot 34 dalgada üs yıkımı 0–4 arasında kalır; 42. dalgaya kadar hayatta kalabildiği doğrulanmıştır.
Oyuncu gerçek zamanlı nişan ve hareketle bot'tan genellikle daha iyi performans gösterir.

---

## 🗂️ Proje Yapısı

```
zombie-base-defense/
├── index.html               # DOM iskeleti (HUD, modallar, ekranlar) + script sırası
├── css/style.css            # Koyu cam temalı mobil öncelikli arayüz, animasyonlar
├── lib/three.min.js         # Three.js r158 (UMD, yerel)
├── js/
│   ├── config.js            # TÜM denge verileri: silahlar, üsler, taretler, zombiler, ekonomi
│   ├── utils.js             # Matematik, biçimlendirme (Türkçe sayı/tarih/süre)
│   ├── audio.js             # WebAudio ile sentezlenen ses efektleri (dosyasız)
│   ├── models.js            # Prosedürel modeller: oyuncu, zombiler, 13 silah
│   ├── models_bases_a.js    # Üs modelleri: Sv.1 Baraka, Sv.2 Kuleler, Sv.3 Kale
│   ├── models_bases_b.js    # Üs modelleri: Sv.4 Askeri Üs, Sv.5 Hava Üssü, ortam + gökyüzü
│   ├── game.js              # Çekirdek: durum/kayıt, sahne, kamera, ekonomi, sinematik, parçacıklar
│   ├── game_combat.js       # Dalgalar, zombiler, düşüşler, oyuncu savaşı, hasar
│   ├── game_air.js          # Taretler, bekçiler, hava araçları, mermiler, bombalar
│   ├── ui.js                # Z.UI: HUD, girişler, reklamlar, sinematik, modallar
│   ├── ui_shop.js           # Z.UI prototipi: 7 mağaza sekmesi + ayarlar içeriği
│   └── main.js              # Başlatma, rAF döngüsü, boyutlandırma, görünürlük, WebGL olayları
├── test/
│   ├── harness.js           # Node için DOM/WebGL taklitleri, oyun çekirdeğini yükler
│   ├── smoke.js             # 158 kontrol: çekirdek, üsler, silahlar, hava, reklam, kayıt, 34 dalga bot
│   └── ui_smoke.js          # 138 kontrol: sahte DOM ile arayüz, mağaza, ayarlar, reklam, main.js, canlı dalga
└── README.md
```

Komut dosyaları klasik `<script>` etiketleriyle, `window.ZBD` ad alanı altında yüklenir (ES modülü yok → `file://` uyumlu).
Yükleme sırası `index.html` sonundadır: `three.min.js → config → utils → audio → models → models_bases_a → models_bases_b → game → game_combat → game_air → ui → ui_shop → main`.

---

## 🧪 Testler

```bash
cd ~/zombie-base-defense

# Çekirdek + denge testleri (Node gerekir; ~20 sn, son bölüm 34 dalgalık bot simülasyonu)
node test/smoke.js

# Arayüz testleri (sahte DOM; ~1 sn)
node test/ui_smoke.js
```

Son çalıştırma sonuçları:
- `test/smoke.js`: **158 geçti, 0 başarısız** — modeller/üsler, ilk dalga, satın alımlar, 1→5 üs sinematiği, taret/bekçi/hava, 13 silah + mühimmat + boss + üs yıkımı + nakavt, reklam/geçiş/çevrimdışı/kayıt, 34 dalga akıllı bot.
- `test/ui_smoke.js`: **138 geçti, 0 başarısız** — HUD güncellemeleri, 7 mağaza sekmesi ve delegasyonlu tıklamalar, tüm satın alma/yükseltme yolları, ayarlar/sıfırlama/gizli demo butonu, dalga/boss/reklam/çevrimdışı akışları, joystick/klavye/FIRE, `main.js` açılışı, rAF zaman sıçraması sınırı, görünürlük duraklatma + kayıt ve arayüz eşliğinde canlı dalga (pistol ile 1. dalga + FIRE tutarak 2. dalga).

Tarayıcı otomasyonu (headless browser) bu ortamda bulunmadığı için gerçek WebGL çizimi ve CSS yerleşimi otomatik test edilmez;
prototip Node testleri + `node --check` ile doğrulanmıştır.

---

## 🔌 Gerçek Servislere Bağlama Noktaları (yol haritası)

| Simülasyon | Kod içindeki yer | Gerçek entegrasyon |
|---|---|---|
| Ödüllü reklam | `Z.UI.prototype.openRewardAd(id)` → `game.grantAdReward(id)` | AdMob / Unity Ads `showRewardedAd` geri çağrısında `grantAdReward` çağır |
| Geçiş reklamı | `completeWave()` → `ui.showInterstitial(cb)` | `showInterstitial` içinde gerçek reklamı göster, kapanınca `cb()` |
| IAP | `game.buyIAP(id)` | Google Play Billing satın alma doğrulaması sonrası aynı fonksiyonu çağır |
| Kayıt | `game.save()` / `loadState()` (`localStorage`) | Capacitor / native köprü ile dosya veya bulut kaydı |
| Titreşim | `game.vibrate(ms)` | Capacitor Haptics / `navigator.vibrate` |
| Denge | `js/config.js` | Tek dosyadan tüm sayılar; bot simülasyonuyla yeniden test edin |

---

## ⚠️ Bilinen Sınırlamalar

- **Grafikler prosedüreldir:** Düşük poligonlu, dokusuz / vertex renkli modeller kullanılır; harici 3B varlık veya ses dosyası yoktur.
- **Reklam, ödeme, bulut kayıt simülasyondur** (yukarıdaki tabloya bakın).
- **Denge bot simülasyonuyla ayarlanmıştır**, gerçek oyuncu testiyle değil; sayılar `config.js`'ten kolayca değiştirilebilir.
- **Tarayıcı uyumluluğu:** Pointer Events ve WebGL gerektirir (iOS 13+, Android Chrome, masaüstü tarayıcılar).
- Three.js r158 UMD sürümü konsola kullanımdan kaldırma uyarısı yazar; işlevi etkilemez.
- Çok yüksek dalgalarda (40+) zombi sayısı 64'e ulaşır ve düşük donanımlı cihazlarda kare hızı düşebilir.
