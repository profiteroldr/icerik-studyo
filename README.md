# İçerik Üretim v1

Instagram ve Facebook için yapay zekâ ile görsel içerik + açıklama metni (5 hashtag dahil) üreten, tek kullanıcılı web uygulaması.

Yayın adresi: `https://icerik.girisimcell.com.tr`
Depo: `icerik-uretim-v1` (sonraki fazlar `v2`, `v3` … olarak yeni depolarda)

---

## Özellikler

**İşletmeler**
- İşletme oluşturma / düzenleme / silme
- Logo(lar), telefon, e-posta, Instagram, web, adres, sektör ve kısa açıklama
- Marka kimliği: HEX renk paleti (en fazla 6), ses tonu, hedef kitle, “kullanılmayacaklar” listesi
- Logo konumu (sistem yerleştirdiğinde): sol üst, sağ üst, orta üst, sol alt, sağ alt
- İşletmeye özel görsel kütüphanesi (ürün / model / logo) – bir kez yükle, tekrar tekrar kullan

**İçerik üretimi**
- İşletme seç → ürün ve model görsellerini seç/yükle → içerik türü → not → boyut → **İçerik Üret**
- İçerik türleri: Reklam, Tanıtım, Bilgi, Kampanya / İndirim, Özel Gün
- Boyutlar: 3:4 (varsayılan, 1080×1440), 4:5 (1080×1350), 1:1 (1080×1080), 9:16 (1080×1920)
- Logo ve iletişim bilgisi için ayrı ayrı seçenek:
  - **Sistem üstüne yerleştirsin** – yapay zekâ çizmez, sistem hatasız şekilde basar (önerilen)
  - **Yapay zekâ tasarıma işlesin**
  - **Eklenmesin**
- Görsel üstü metni (başlık, destek metni, eylem çağrısı) yapay zekâ önerir
- Çıktı: tam piksel ölçüsünde PNG görsel + açıklama metni + sektöre uygun 5 hashtag
- **Görseli revize et** (notla) ve **Açıklamayı yenile**
- Üretim arka planda çalışır (Cloudflare 100 sn zaman aşımına takılmaz)

**Arşiv**
- Tüm üretimler işletme bazında, indirme ve açıklama kopyalama
- Her üretimin maliyeti (OpenRouter’ın bildirdiği) + aylık / toplam harcama

**Ayarlar**
- API sağlayıcıları sistemden girilir (Coolify’a API anahtarı girilmez), AES-256-GCM ile şifreli saklanır
  - OpenRouter (varsayılan)
  - Google Gemini (AI Studio anahtarı ile doğrudan)
  - OpenAI uyumlu diğer sağlayıcılar (base URL + anahtar)
- Bağlantı testi, sağlayıcının model listesinden metin ve görsel modeli seçimi (fiyatlarıyla)
- İçerik türlerinin yapay zekâ talimatları (istem şablonları) düzenlenebilir, varsayılana dönülebilir
- Kullanıcı adı / şifre değiştirme
- Tek tıkla yedek (ZIP) indirme ve geri yükleme

---

## Nasıl çalışır?

```
1) Metin modeli (görsel okuyabilen, ör. Gemini Flash)
   işletme bilgisi + içerik türü + not + referans görseller
   → JSON: başlık, destek metni, CTA, İngilizce görsel talimatı, açıklama, 5 hashtag

2) Görsel modeli (ör. Nano Banana Pro)
   görsel talimatı + birebir yazılacak Türkçe metinler + referans görseller + oran
   → ham görsel

3) Son işlem (sharp)
   tam piksel ölçüsüne getirme + (seçildiyse) logo ve iletişim şeridi basma
```

Revize işleminde önceki ham görsel referans olarak gönderilir ve yalnızca istenen değişiklik yapılır.

---

## Teknoloji

| Katman | Seçim |
|---|---|
| Uygulama | Next.js 16 (App Router), React 19, TypeScript |
| Veritabanı | SQLite (better-sqlite3), WAL modu |
| Görsel işleme | sharp |
| Depolama | Kalıcı disk: `/data` (veritabanı, yüklemeler, çıktılar, şifreleme anahtarı) |
| Yayın | Docker (tek imaj) + Coolify |

### Klasör yapısı

```
icerik-uretim-v1/
├─ Dockerfile
├─ KURULUM.md                 # Coolify adım adım kurulum rehberi
├─ src/
│  ├─ app/
│  │  ├─ (auth)/kurulum, giris  # ilk kurulum ve giriş ekranları
│  │  ├─ (panel)/               # İçerik Üret, Arşiv, İşletmeler, Ayarlar
│  │  └─ api/                   # tüm API uçları
│  ├─ components/               # arayüz bileşenleri
│  └─ lib/
│     ├─ db.ts                  # SQLite + otomatik migration
│     ├─ crypto.ts              # şifreleme, şifre hash
│     ├─ providers.ts           # OpenRouter / Google / OpenAI uyumlu istemci
│     ├─ jobs.ts                # üretim hattı (iş kuyruğu)
│     ├─ overlay.ts             # logo + iletişim şeridi basma
│     ├─ content.ts             # içerik türleri, boyutlar, varsayılan istemler
│     └─ backup.ts              # yedekleme / geri yükleme
└─ test/mock-openrouter.mjs     # yerel test için sahte OpenRouter/Google sunucusu
```

---

## Yerelde çalıştırma

```bash
npm install
npm run dev        # http://localhost:3000
```

Veriler `./data` klasörüne yazılır. İlk açılışta kurulum ekranı gelir, yönetici hesabını oluşturursunuz.

### Ortam değişkenleri (hepsi isteğe bağlı)

| Değişken | Açıklama | Varsayılan |
|---|---|---|
| `DATA_DIR` | Veri klasörü | `./data` (Docker’da `/data`) |
| `APP_SECRET` | API anahtarlarını şifreleyen ana anahtar. Verilmezse ilk açılışta otomatik üretilip `DATA_DIR/secret.key` dosyasına yazılır. | – |
| `APP_URL` | OpenRouter’a gönderilen site adresi | `https://icerik.girisimcell.com.tr` |

> Hiçbir değişken girmeden de çalışır. API anahtarları **Ayarlar** sayfasından girilir.

---

## Önerilen model ayarı (OpenRouter)

| Amaç | Öneri |
|---|---|
| Metin modeli | Görsel okuyabilen hızlı bir model (ör. `google/gemini-2.5-flash` veya güncel Flash sürümü) |
| Görsel modeli | Referans görseli koruyabilen bir model (ör. Nano Banana Pro – `google/gemini-3-pro-image-preview`) |

Model kimlikleri zamanla değişebilir; Ayarlar’daki liste sağlayıcıdan canlı olarak çekilir.

---

## Güvenlik notları

- Tek kullanıcı, oturum çerezi `httpOnly`, 30 gün geçerli; 5 hatalı girişte 5 dakika bekleme
- API anahtarları veritabanında şifreli; arayüzde yalnızca maskeli görünür
- Dosyalar yalnızca oturum açıkken `/api/files/...` üzerinden sunulur
- Yedek ZIP dosyası şifreli anahtarları **ve** onları çözen `secret.key` dosyasını içerir – güvenli saklayın

---

## Kapsam dışı (v1)

Carousel, çoklu kullanıcı, doğrudan Instagram/Facebook’a paylaşım.
