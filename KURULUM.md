# Kurulum Rehberi – İçerik Üretim v14

Hedef: `https://icerik.girisimcell.com.tr`

---

## 0. Önceki sürümden geçiş (v1–v13 kuruluysa bunu oku)

Veritabanı otomatik güncellenir; işletmeler, görseller, içerikler ve API anahtarları korunur. v2'deki model seçimin **Varsayılan** adlı profile dönüştürülür.

**Önerilen yol – aynı Coolify uygulamasında depo değiştirmek:**
1. v1'de **Ayarlar → Yedekleme → Yedek indir** (güvenlik için).
2. GitHub'da `icerik-uretim-v14` deposunu oluştur ve kodu gönder (aşağıdaki 1. adım).
3. Coolify'da mevcut uygulama → **Configuration → General** → **Repository** alanını `icerik-uretim-v14` yap (Source/Git bölümü) → **Save** → **Redeploy**.
4. Persistent Storage (`/data`) aynı kaldığı için veriler olduğu gibi gelir; ilk açılışta veritabanı v14'ye yükseltilir.
5. v1'den geliyorsan: **İşletmeler → (işletme) → Görsel kütüphanesi → “Tanımı olmayanları analiz et”** ile eski görsellerin tanımlarını oluştur.
6. **Ayarlar → Model profilleri**'nden ek profillerini (G1, G2 …) oluştur.
7. Her işletme için **İşletmeler → Marka stili** bölümüne 2–3 beğendiğin paylaşımı yükleyip **Stil özeti çıkar**.

**Alternatif – yeni Coolify uygulaması:** v14'yi yeni uygulama olarak kur (aşağıdaki adımlar), kurulum ekranında geçici hesap aç, **Ayarlar → Yedekten geri yükle** ile eski yedeği yükle, sonra alan adını eski uygulamadan alıp yenisine ver.

> Not: v1'de “İstem şablonları”nın ana talimatını değiştirdiysen yeni sürümde de seninki kullanılır. Yeni (daha kısa) talimat için **Ayarlar → İstem şablonları → Varsayılana dön**.

---

## 1. GitHub deposunu oluştur

1. GitHub’da **New repository** → ad: `icerik-uretim-v14` → **Private** → README eklemeden oluştur.
2. ZIP’i aç, klasörün içinde terminalden:

```bash
git init
git add .
git commit -m "İçerik Üretim v14"
git branch -M main
git remote add origin https://github.com/profiteroldr/icerik-uretim-v14.git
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

1. Proje seç → **+ New** → **Private Repository (with GitHub App)** → `icerik-uretim-v14` → branch `main`.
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
3. **Ayarlar → Model profilleri → + Yeni profil**
   - Profil adı (ör. “OpenRouter – Ekonomik”), varsayılan işaretli
   - Metin modeli: görsel okuyabilen bir model (ör. Gemini Flash / Flash Lite) – “Listeden seç” ile ara/sırala
   - Görsel modeli: ör. Nano Banana 2.1 / 3
   - **Kaydet**
4. **İşletmeler → Yeni işletme** → bilgileri gir → **Oluştur** → logo ve ürün/model görsellerini yükle.
5. **Ayarlar → Üretim ayarları**: düşünme seviyesi “Düşük”, çözünürlük 1K ile başla.
6. **İçerik Üret** → **Plan Oluştur** → planı kontrol et → **Görseli üret**.

---

## 5. Güncelleme

Koddaki değişikliği GitHub’a gönder (`git push`). Coolify’da otomatik dağıtım açıksa kendiliğinden, değilse **Redeploy** ile güncellenir. `/data` hacmi korunduğu için veriler kaybolmaz.

**Yeni sürümü aynı depoya koyuyorsan:** yeni ZIP'i eskisinin üzerine kopyalama — eski sürümde olup yenide silinmiş dosyalar depoda kalır ve derleme hata verir (ör. `src/lib/formats.ts ... has no exported member`). Önce `.git` klasörü hariç depodaki her şeyi sil, sonra yeni sürümün dosyalarını koy:

```bash
cd icerik-studyo                      # depo klasörün
git rm -r -q .                        # .git hariç tüm dosyaları kaldır
# yeni ZIP'in içindeki (icerik-uretim-vN klasörünün içindeki) her şeyi buraya kopyala
git add -A
git commit -m "vN"
git push
```

GitHub Desktop kullanıyorsan: depo klasöründe `.git` dışındaki her şeyi sil, yeni dosyaları kopyala; silinen dosyalar "Changes" listesinde kırmızı görünür, hepsini commit'le.

---

## 6. Yedekleme

- **Ayarlar → Yedekleme → Yedek indir (ZIP)** ile düzenli yedek al.
- Yeni sunucuya taşırken: uygulamayı kur → kurulum ekranında geçici bir hesap aç → **Yedekten geri yükle** → yedekteki hesapla tekrar giriş yap.

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Her dağıtımda veriler gidiyor | Persistent Storage `/data` eklenmemiş |
| “Model profili oluşturun” / “profilinde … eksik” | Ayarlar → Model profilleri’nden profili oluştur/tamamla |
| Profilde “Eksik” etiketi | Profilin kullandığı API anahtarı silinmiş; profili düzenleyip yeni sağlayıcıyı seç |
| “401 / No auth credentials” | API anahtarı hatalı → Ayarlar → Anahtarı değiştir |
| “Model görsel döndürmedi” | Seçilen görsel modeli görsel üretmiyor ya da isteği reddetti; başka model seç veya notu değiştir |
| Görsel üstü yazı/iletişim şeridi görünmüyor veya kare harfler | `fonts/` klasörü depoya gönderilmemiş; klasörün GitHub'da olduğundan emin ol |
| Ürün linkinden ekle: “Site otomatik okumaya izin vermedi” | Pazar yeri botları engelliyor; bilgileri elle gir, görseli bilgisayardan yükle |
| Görsel analizi “Tanım yok” | Metin modeli görsel okuyamıyor olabilir; görsel okuyabilen bir model seç ve “Yeniden analiz et” |
| Üretim “Sunucu yeniden başlatıldığı için yarıda kaldı” | Üretim sırasında yeniden dağıtım yapıldı; tekrar dene |
