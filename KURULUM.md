# Kurulum Rehberi – İçerik Üretim v2

Hedef: `https://icerik.girisimcell.com.tr`

---

## 0. v1'den v2'ye geçiş (v1 kuruluysa bunu oku)

Veritabanı otomatik güncellenir; işletmeler, görseller, içerikler ve API anahtarları korunur.

**Önerilen yol – aynı Coolify uygulamasında depo değiştirmek:**
1. v1'de **Ayarlar → Yedekleme → Yedek indir** (güvenlik için).
2. GitHub'da `icerik-uretim-v2` deposunu oluştur ve kodu gönder (aşağıdaki 1. adım).
3. Coolify'da mevcut uygulama → **Configuration → General** → **Repository** alanını `icerik-uretim-v2` yap (Source/Git bölümü) → **Save** → **Redeploy**.
4. Persistent Storage (`/data`) aynı kaldığı için veriler olduğu gibi gelir; ilk açılışta veritabanı v2'ye yükseltilir.
5. **İşletmeler → (işletme) → Görsel kütüphanesi → “Tanımı olmayanları analiz et”** ile eski görsellerin tanımlarını oluştur.

**Alternatif – yeni Coolify uygulaması:** v2'yi yeni uygulama olarak kur (aşağıdaki adımlar), kurulum ekranında geçici hesap aç, **Ayarlar → Yedekten geri yükle** ile v1 yedeğini yükle, sonra alan adını eski uygulamadan alıp yenisine ver.

> Not: v1'de “İstem şablonları”nın ana talimatını değiştirdiysen v2'de de seninki kullanılır. v2'nin yeni (daha kısa) talimatı için **Ayarlar → İstem şablonları → Varsayılana dön**.

---

## 1. GitHub deposunu oluştur

1. GitHub’da **New repository** → ad: `icerik-uretim-v2` → **Private** → README eklemeden oluştur.
2. ZIP’i aç, klasörün içinde terminalden:

```bash
git init
git add .
git commit -m "İçerik Üretim v2"
git branch -M main
git remote add origin https://github.com/profiteroldr/icerik-uretim-v2.git
git push -u origin main
```

> `data/`, `node_modules/`, `.next/` klasörleri `.gitignore` ile dışarıda bırakılmıştır.

---

## 2. Cloudflare DNS

1. `girisimcell.com.tr` → **DNS** → **Add record**
   - Tür: `A`
   - Ad: `icerik`
   - IPv4: sunucunun IP adresi
   - Proxy: **Açık (turuncu bulut)**
2. **SSL/TLS** modu: **Full** (Coolify kendi sertifikasını alır; sorun yaşarsan önce Proxy’yi kapatıp sertifika alındıktan sonra tekrar aç).

---

## 3. Coolify’da uygulamayı oluştur

1. Proje seç → **+ New** → **Private Repository (with GitHub App)** → `icerik-uretim-v2` → branch `main`.
2. **Build Pack:** `Dockerfile` (Nixpacks değil).
3. **Ports Exposes:** `3000`
4. **Domains:** `https://icerik.girisimcell.com.tr`
5. **Persistent Storage** sekmesi → **+ Add** → **Volume**
   - Name: `icerik-uretim-data`
   - Destination Path: `/data`

   ⚠️ Bu adım atlanırsa her yeniden dağıtımda tüm veriler (işletmeler, görseller, ayarlar) silinir.
6. **Health Check** (isteğe bağlı ama önerilir): Path `/api/health`, Port `3000`.
7. **Environment Variables:** gerek yok. (İstersen `APP_SECRET` olarak uzun rastgele bir değer girebilirsin; girmezsen sistem kendisi üretip `/data/secret.key` içine kaydeder.)
8. **Deploy**.

İlk derleme birkaç dakika sürer. Bitince adres açılır.

---

## 4. İlk kullanım

1. `https://icerik.girisimcell.com.tr` → **Kurulum** ekranı → kullanıcı adı ve şifre belirle.
2. **Ayarlar → API sağlayıcıları**
   - Tür: OpenRouter, API anahtarını yapıştır → **Ekle** → **Test et**
   - (İsteğe bağlı) Google Gemini anahtarını da ayrı sağlayıcı olarak ekleyebilirsin.
3. **Ayarlar → Modeller**
   - Metin modeli: görsel okuyabilen bir model (ör. Gemini Flash)
   - Görsel modeli: ör. Nano Banana Pro
   - **Kaydet**
4. **İşletmeler → Yeni işletme** → bilgileri gir → **Oluştur** → logo ve ürün/model görsellerini yükle.
5. **Ayarlar → Üretim ayarları**: düşünme seviyesi “Düşük”, çözünürlük 1K ile başla.
6. **İçerik Üret** → **Plan Oluştur** → planı kontrol et → **Görseli üret**.

---

## 5. Güncelleme

Koddaki değişikliği GitHub’a gönder (`git push`). Coolify’da otomatik dağıtım açıksa kendiliğinden, değilse **Redeploy** ile güncellenir. `/data` hacmi korunduğu için veriler kaybolmaz.

---

## 6. Yedekleme

- **Ayarlar → Yedekleme → Yedek indir (ZIP)** ile düzenli yedek al.
- Yeni sunucuya taşırken: uygulamayı kur → kurulum ekranında geçici bir hesap aç → **Yedekten geri yükle** → yedekteki hesapla tekrar giriş yap.

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Her dağıtımda veriler gidiyor | Persistent Storage `/data` eklenmemiş |
| “Ayarlar’da sağlayıcı ve model seçilmemiş” | Ayarlar → Modeller’den seçip Kaydet |
| “401 / No auth credentials” | API anahtarı hatalı → Ayarlar → Anahtarı değiştir |
| “Model görsel döndürmedi” | Seçilen görsel modeli görsel üretmiyor ya da isteği reddetti; başka model seç veya notu değiştir |
| Görsel üstü yazı/iletişim şeridi görünmüyor veya kare harfler | `fonts/` klasörü depoya gönderilmemiş; klasörün GitHub'da olduğundan emin ol |
| Görsel analizi “Tanım yok” | Metin modeli görsel okuyamıyor olabilir; görsel okuyabilen bir model seç ve “Yeniden analiz et” |
| Üretim “Sunucu yeniden başlatıldığı için yarıda kaldı” | Üretim sırasında yeniden dağıtım yapıldı; tekrar dene |
