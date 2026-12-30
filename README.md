# İçerik Üretim v18

Instagram ve Facebook için yapay zekâ ile görsel içerik + açıklama metni (5 hashtag dahil) üreten, tek kullanıcılı web uygulaması.

Yayın adresi: `https://icerik.girisimcell.com.tr`
Depo: `icerik-uretim-v18` (önceki fazlar: `icerik-uretim-v1` … `v17`)

---

## v18'de neler değişti?

- **Ek özellikler menüsü:** Sol menüde *Veriler*'in üstünde. Yapay zekâ kullanmayan, ücretsiz araçlar burada toplanır.
- **3'lü Grid:** Geniş tasarımı (3240 × 1350 px, 12:5) üç ayrı gönderiye (her biri 1080 × 1350 px, 4:5) böler. Yükleyince bölme çizgileriyle önizleme görünür.
  - *Kırp ve doldur*: oran 12:5 değilse kenarlardan kırpılır. Kırpma odağı: Orta, Sol / Üst, Sağ / Alt ya da Otomatik (en canlı bölge).
  - *Tamamını sığdır*: hiçbir yer kırpılmaz, boşluklar bulanık, beyaz ya da siyah doldurulur.
  - Görsel 3240 × 1350 px'ten küçükse büyütüldüğü için uyarı verilir.
  - Her parça tek tek ya da hepsi ZIP olarak indirilir (1-sol, 2-orta, 3-sag, tam tasarım ve paylaşım sırası notu). Profilde 1-2-3 sırasıyla görünmesi için önce 3, sonra 2, en son 1 paylaşılır.
  - Önceki gridler listelenir, yeniden açılabilir, indirilebilir ya da silinebilir. Gridler yedeğe dahildir.

## v17'de neler değişti?

- **Sektör şablonları:** Her işletmeye bir sektör seçilir. Hazır sektörler: Tekstil / Moda, Oyuncak, Gıda / Kafe / Restoran, Kozmetik / Kişisel bakım, Mobilya / Ev dekorasyonu, Elektronik / Teknoloji, Genel (diğer). Ayarlar → **Sektörler** bölümünden yeni sektör eklenebilir, mevcutlar düzenlenebilir. Hazır sektörler *Varsayılana döndür* ile ilk hâline alınabilir. Kendi eklediğin sektör silinirse işletmeleri "Genel"e geçer.
- Her sektörde şunlar ayarlanır: yeni işletmede Manken / Kalıp bölümlerinin açık gelip gelmeyeceği, **ürün kategorileri** ve yapay zekâya giden iki talimat. Talimatlardan biri metin ve konsept için (Türkçe, plana gider), diğeri görsel için (İngilizce, görsel modeline aynen gider).
- **Açılıp kapatılabilen bölümler:** İşletme sayfasında *İçerik Üret'te görünecek bölümler*: Manken ve Kalıp. Sektör değiştirince sektörün varsayılanları gelir, istersen ayrıca değiştirirsin. Manken kapalıysa İçerik Üret'te manken ve "Ürün ve kombin" kutusu görünmez. Kalıp kapalıysa kumaşlarda "Kalıp" seçeneği ve "Kalıba dönüştür" düğmesi çıkmaz.
- **Ürün kategorisi:** Manken bölümü kapalı işletmelerde ürün görselinin ayrıntısında *Ürün tipi* yerine sektörün kategorileri seçilir (ör. Peluş oyuncak). Yapay zekâ ürünün ne olduğunu buradan anlar.
- Mevcut işletmeler **Tekstil / Moda** sektörüne, Manken ve Kalıp açık olarak geçer; kullanımın değişmez. Yeni işletmeler varsayılan olarak "Genel (diğer)" ile açılır.
- İşletme sayfasındaki eski "Sektör" alanının adı **Ne iş yapıyor?** oldu (serbest metin, eskisi gibi kullanılır).

## v16'da neler değişti?

- **Şablon düzeni – yazı paneli (hatasız tam tasarım):** Yeni metin modu *Sistem tasarlasın – yazı paneli*. Yapay zekâ yalnızca fotoğrafı üretir ve seçtiğin tarafı (sol, sağ, üst, alt) boş bırakır. Logo, başlık, alt başlık, ikonlu maddeler, buton ve iletişim satırını sistem bu panele basar; yazım hatası olmaz. Panelin rengi fotoğrafın o bölgesinden alınır. Buton yazısında "WhatsApp" geçerse buton yeşil olur.
- **Tam tasarım formatlarında seçim:** Format düzenleme panelinde *Tasarımın yazılarını kim yapsın?* → **Yapay zekâ** (örneğe en yakın, nadiren harf hatası) ya da **Sistem – yazı paneli** (hatasız). Sistem seçilince panelin tarafı da seçilir; yeni yüklenen örneklerde taraf otomatik önerilir.
- Yazı panelli içeriklerde *Metni / öğeleri düzenle* bölümünde maddeler ve panel tarafı da ücretsiz değiştirilebilir.
- **Başlık varyantları (A/B):** Yazısını sistemin bastığı tamamlanmış içeriklerde *Başlık varyantları (A/B)* düğmesi. Tek kısa metin çağrısıyla 3 farklı başlık/alt metin/buton seti yazılır ve aynı görsele ücretsiz basılır. Sonuç ekranında "Başlık varyantları" bölümünde asıl görsel ve varyantlar yan yana durur. Beğendiğini 👍 ile işaretle; sistem beğenilen başlıkları sonraki planlarda örnek alır.
- **Arşiv filtreleri:** *Filtreler* düğmesiyle içerik amacı (Satış / Tanıtım / Özel Gün veya alt türü), format, manken, değerlendirme (👍 / 👎 / değerlendirilmemiş), durum, tarih (son 7 gün, son 30 gün, bu ay) ve tür (asıl içerikler / türetilenler) filtrelenir.
- **Buton yazısı seçimi:** İçerik Üret'te (Not alanının üstünde) *Buton yazısı*: *Yapay zekâ seçsin*, hazır seçenekler (Hemen İncele, Sipariş Ver, WhatsApp'tan Yaz, Bilgi Al, Numune İste, Hemen Ara, Fiyat Al, Mağazamıza Bekleriz, Fırsatı Kaçırma, Detaylar Profilde), *Buton olmasın* ya da *Diğer* (kendi yazın). Seçilen yazı plana ve görsele aynen geçer, seride tüm gönderilerde kullanılır, işletme varsayılanı olarak kaydedilebilir. Plan onayı ve *Metni / öğeleri düzenle* ekranlarında da aynı seçici var.
- **Otomatik yedek:** Ayarlar → Yedekleme → *Otomatik yedek*. Varsayılan olarak açıktır; günde bir kez sunucudaki veri klasörüne (`/data/backups`) yedek alır ve son 7 yedeği tutar (3–30 arası seçilebilir). Listeden indirilebilir ya da silinebilir; *Şimdi yedekle* ile anında yedek alınır. Yedekler aynı diskte durduğu için ara ara birini indirip başka yerde saklamak önerilir.

## v15'te neler değişti?

- **Manken yarat:** Mankenler sayfasında *✦ Manken yarat*. Ad (Model ID) ve Master Model Identity alanları açılır listelerden seçilir: cinsiyet, yaş (yalnızca yetişkin), boy, vücut tipi ve oranları, görünüm, ten rengi ve alt tonu, yüz ve göz şekli, göz/saç rengi, saç uzunluğu/dokusu/modeli, ayırt edici özellik; isteğe bağlı ek not. Her alanda "–" seçeneği var: seçilmezse yapay zekâ uyumlu biçimde kendisi belirler.
- Sırayla 4 referans görsel üretilir, her biri bir öncekini referans alır: **Ana kimlik (3:4)** → **360° vücut (4:3)** → **Yüz açıları (16:9)** → **İfadeler (4:5)**. Bitince görünüm tanımı otomatik çıkarılır. İşlem arka planda sürer; sayfadan ayrılabilirsin, bitince bildirim çıkar.
- Her görselde *Yeniden üret* (ana kimlik yeniden üretilirse dördü birden yenilenir), yarım kalırsa *Kalan görselleri üret*.
- **Ayarlar → Manken yaratma şablonları:** dört istem (Master Model Identity, Full Body Turnaround, Facial Reference, Expression Sheet) düzenlenebilir; varsayılanları yüklediğin şablonlardır.
- Veriler sayfasında maliyet "Manken yaratma" olarak görünür.

## v14'te neler değişti?

- **Tam tasarım formatı:** Grafik ağırlıklı örneklerde (ikonlu kutular, madde satırları, buton, logo) yapay zekâ örnekteki tasarımın **tamamını** yeni metinlerle yeniden yapar. Formatı açıp *Tam tasarım* kutusunu işaretle; yeni yüklenen örneklerde sistem bunu kendisi algılar.
- Tam tasarımda plan, örnekteki madde sayısı kadar **madde satırı** da yazar (plan ekranında "Maddeler" alanından düzenlenebilir). Yazılar, logo ve iletişim bilgileri tasarımın içine görsel modeli tarafından yerleştirilir (sistem yazı bloğu ve iletişim şeridi kullanılmaz).
- Kalite kontrol tüm yazıları (başlık, maddeler, buton) kontrol eder; yazım hatası ya da düzen farkı bulursa bir kez otomatik yeniden üretir.
- Öneri: tam tasarım formatlarında güçlü bir görsel modeli (Kalite profili) kullan ve planı onaylamadan önce metinleri kontrol et.

## v13'te neler değişti?

- **Format = örnek içerik.** İşletme sayfasında *Formatlar → Örnek içerik yükle*. Her yüklenen paylaşım bir format olur; sistem ona bir kez bakar ve ad, içerik türü, boyut, kompozisyon, yazı konumu ile kısa bir **format özeti** çıkarır (düzen, renk, yazı tarzı, grafik öğeler). Ad ve özet düzeltilebilir; özete kural da yazılabilir (ör. "Sabit hashtag: #e2etekstil").
- **İçerik Üret:** üstte formatlar küçük resim olarak durur. Birini seçince tür, boyut, kompozisyon ve yazı konumu otomatik ayarlanır, ayarlar "Ayarlar ▾" çekmecesine katlanır. Ürünü seç, notu yaz, üret.
- Örnek görsel her üretimde "bu düzeni birebir uygula" talimatıyla gider; başlık ve açıklama aynı tarzda yazılır. Kalite kontrol düzeni örnekle karşılaştırır, uymazsa bir kez otomatik yeniden üretir (Ayarlar'dan kapatılabilir).
- **Kaldırıldı:** ayrı "İçerik türü örnekleri" kartı ve tür rehberi, sadakat seviyesi, metin kuralları formu, "Format olarak kaydet". Eski tür örnekleri otomatik formata dönüştü; v12'nin ayar paketi formatları silindi (arşiv etkilenmez).

## v12'de neler değişti?

- **Formatlar (işletmeye özel, kilitli hazır ayarlar):** İçerik Üret'te ayarları yapıp *Format olarak kaydet*. Format; içerik türü, boyut, kompozisyon, metin modu/konumu, logo, iletişim, şerit/çerçeve, manken + poz/kadraj/ifade/bakış/kombin, 9:16 hikâye ve format örneğini tutar. Aynı adla kaydetmek ayarları günceller.
- **Formatla üretim:** İçerik Üret'in üst kısmında *Format* seçilince ayarlar kilitlenir ve gizlenir; yalnızca ürün, ürünün mankende kullanımı, fiyat/indirim ve not girilir. Kilit sunucu tarafında da uygulanır. *Formattan çık* ayarları forma bırakır.
- **Metin kuralları (işletme sayfası → Formatlar):** başlık kalıbı (`{urun} – %{indirim} İndirim`; {indirim}/{fiyat} sistemce doldurulur), başlık/destek metni kelime sınırı, başlık büyük harf, CTA seçenek listesi, açıklama yapısı, sabit hashtag'ler. Kurala uymayan plan bir kez düzelttirilir; büyük harf, CTA ve sabit hashtag'ler sistemce kesin uygulanır.
- **Sadakat seviyesi:** *Serbest* (tür rehberi ve örnek kullanılmaz), *Rehberli* (varsayılan), *Sıkı* (seçili format örneği her zaman gider, "birebir uy" talimatı; kalite kontrol düzeni örnekle karşılaştırır, uymazsa isteğe bağlı olarak bir kez otomatik yeniden üretir).
- Arşivde içeriğin hangi formatla üretildiği görünür.

## v11'de neler değişti?

- **Kalıplar (ortak kütüphane):** Sol menüde *Kalıplar*. Etek, elbise, gömlek gibi kıyafet görselleri kalıp olarak yüklenir: ad, tür (etek, pantolon, elbise, takım, gömlek, bluz, ceket, diğer) ve kesim tanımı (*Kesimi analiz et* ile otomatik; renk/desen yazılmaz). Tür dosya adından tahmin edilir.
- **Kalıba dönüştür:** İşletme kütüphanesinde kumaş olmayan bir ürün görseli (ör. etek fotoğrafı) tek tıkla Kalıplar'a taşınır.
- **Kumaş → "Kalıptan dikilmiş":** İçerik Üret'te kumaşın kullanımı olarak seçilir, altında kalıp seçici açılır. Her kumaş kendi kalıbını alabilir. *Bu kumaşın varsayılanı yap* ile bir sonraki üretimde kalıp kendiliğinden seçili gelir – tekrar yazmak gerekmez.
- **Görsel talimatı:** Kalıp görseli "yalnızca kesim/biçim şablonu – rengini, desenini, malzemesini kullanma"; kıyafet tamamen kumaştan, kumaşın rengi/deseni/dokusu birebir. Kalıbın türü kombin kurallarına ve çakışma uyarılarına da yansır (ör. etek = alt giyim).
- **Kalite kontrol:** Mankenin giydiği kıyafetin kumaşın renk ve desenini taşıyıp taşımadığını kontrol eder.

## v10'da neler değişti?

- **Ürün tipi + tipe göre kullanım:** Her ürüne bir tip verilir (Kumaş, Hazır giyim, Ayakkabı, Çanta, Aksesuar/takı, Diğer). Tip, analiz/ad/içe aktarma bilgisinden otomatik tahmin edilir (ek maliyet yok) ve değiştirilebilir; seçim ürüne kaydedilir.
- Kullanım listesi tipe göre değişir. Kumaş: gömlek, bluz, elbise, ceket, pantolon, etek, takım, şal/eşarp olarak dikilmiş · omzuna/koluna atılı · elinde top/kupon · yanında top. Hazır giyim: giyer / elinde / askıda. Ayakkabı: giyer / elinde / yanında. Çanta: omzunda / elinde / çapraz / yanında. Aksesuar: takar / elinde gösterir. Diğer: elinde / kullanırken / yanında. Her ürünün varsayılan kullanımı kütüphanede, içerik bazında değişikliği üretim ekranında yapılır.
- **"Diğer kıyafetler" → "Kombinin geri kalanı":** Ürünle ilişkisi otomatik kurulur – ürün elbise/takımsa yalnızca ayakkabı ve aksesuar, ürün giyilmiyorsa mankenin tüm kıyafeti için geçerli olur; ekranda açıklaması çıkar.
- **Tek blok:** İçerik Üret'te "Manken ve kombin" kartı. Ürün tipi manken seçilmeden de plana gider; kullanım manken seçilince uygulanır.
- **Çakışma uyarıları:** aynı yere iki ürün, elbise/takım + ayrıca üst/alt, ikiden fazla elde tutulan ürün, poz–elde tutma çelişkisi.
- v9 kullanım seçimleri otomatik çevrilir (ör. "Omzuna/koluna atılı" → Kumaş + Omzuna atılı).

## v9'da neler değişti?

- **"Model" görsel türü kaldırıldı.** Kişi içeren görseller için yalnızca **Mankenler** kullanılır. Güncellemede her işletmenin mevcut model görselleri otomatik olarak Mankenler'e taşınır ("İşletme adı – Model 1" gibi); bu görsellerle üretilmiş eski içerikler yeni mankene bağlanır. Linkten içe aktarma artık yalnızca ürün ekler.
- **İçerik türü örnekleri (işletmeye özel):** İşletme sayfasında *İçerik türü örnekleri* kartı. Her tür (Reklam, Tanıtım, Bilgi, Kampanya/İndirim, Özel Gün) için en fazla 6 örnek paylaşım yüklenir.
- **Tür rehberi:** *Analiz et* örnekleri bir kez inceler ve o işletme + tür için rehber yazar (düzen, fon/ışık, renk, yazı yeri/uzunluğu/tonu, grafik öğeler) ve yazı konumu ile düzen önerir. Rehber düzenlenebilir; örnekler değişirse yeniden analiz uyarısı çıkar.
- **Üretimde kullanım:** Rehber plan aşamasına (metin modeli) işletmeye özel tür talimatı olarak eklenir; genel tür şablonuyla çelişirse rehber geçerlidir. Görsel modeline bir örnek düzen referansı olarak gider (Otomatik / belirli örnek / Örnek gönderme) – yazısı, logosu ve ürünleri kopyalanmaz. Tür örneği varsa genel stil görseli yerine o gider (en fazla bir stil referansı). İçerik türü seçilince rehberin yazı konumu ve düzen önerisi otomatik seçilir.
- Token: örnekler yalnızca analizde bir kez okunur (~0,2 sent); üretimde kısa rehber metni + en fazla 1 görsel.

## v8'de neler değişti?

- **Mankenler (ortak kütüphane):** Sol menüde *Mankenler*. Her manken tüm işletmelerde kullanılır. Ad, not, en fazla 8 referans görsel (rol: Tam boy, Çok açılı vücut, Yüz açıları, İfadeler, Diğer) ve "Görünüm tanımı" (*Görünümü analiz et* ile otomatik çıkarılır, elle düzenlenebilir).
- **Üretimde manken seçimi:** İçerik Üret'te manken çipleri; seçilince Poz (ayakta, eller cepte, kollar kavuşturulmuş, el belde, yürürken, yaslanmış, sandalyede/koltukta/yerde oturur, omuz üstünden bakış, arkadan, profil, ürüne dokunurken), Kadraj (tam boy, diz üstü, bel üstü, portre), İfade, Bakış ve Diğer kıyafetler (şık kombin / sade nötr / referanstaki kıyafet) seçilir.
- **Ürünün mankende kullanımı:** Her ürün görseline varsayılan bir kullanım verilir (kütüphanede ürünü düzenle → *Mankende kullanım*): üst giyim, alt giyim, tam kıyafet, dış giyim, ayakkabı, aksesuar, çanta, elinde tutar, omzuna/koluna atılı (kumaş için), yanında durur. Üretim ekranında içerik bazında değiştirilebilir. Çelişen poz seçilirse (eller cepte + elinde tutar) uyarı çıkar ve ürün önceliklidir.
- **Görsel istemi:** Manken referansları ilk sırada gönderilir (en fazla 4; yüz → tam boy → çok açılı → ifadeler), "tek fotoğraf, kolaj değil" ve "kimliği koru" talimatlarıyla. Metin modeline görseller değil yalnızca görünüm tanımı gider (token tasarrufu).
- **Kalite kontrol:** Kişinin referansla aynı olup olmadığı ve görselin kolaj olup olmadığı da denetlenir. Revizyonlarda yüz referansı tekrar verilir.
- İşletme varsayılanı manken ve poz ayarlarını da kaydeder (ürün kullanımları hariç). Arşivde içeriğin hangi mankenle üretildiği görünür.

**Sınırlar:** Kimlik tutarlılığı görsel modeline bağlıdır; karmaşık pozlarda eller ve yüz kayabilir — kalite kontrol bunu yakalarsa *Yeniden üret* veya revizyon kullan. Gerçek kişilerin görsellerini yalnızca izinleriyle kullan.

## v7'de neler değişti?

**Veriler** sayfası (sol menü) ve her yapay zekâ çağrısının kaydı.

| Gösterilen | Açıklama |
|---|---|
| Toplam maliyet, toplam token (giriş/çıkış) | Seçilen dönemde tüm çağrılar: plan, seri planı, görsel, revizyon, kalite kontrolü, açıklama yenileme, görsel analizi, stil özeti |
| Üretilen içerik | Tamamlanan yeni içerikler + görsel revizyonları; ücretsiz türetilenler (metni yeniden basma, başka boyut) ayrıca |
| İçerik başına maliyet / token | Toplam ÷ içerik sayısı |
| İşletmelere göre tablo | Her işletme için içerik, token, maliyet, içerik başına $ ve token; toplam satırı |
| Çağrı türüne ve modele göre | Paranın nereye gittiğini gösterir |
| Günlük maliyet grafiği | Dönem içindeki günler |
| Filtreler | Bu ay, geçen ay, son 30 gün, bu yıl, tümü, özel tarih aralığı; işletme seçimi |
| CSV indir | İşletme tablosu Excel'de açılır (`;` ayraçlı, Türkçe karakter uyumlu) |

Notlar:
- Tokenlar sağlayıcının bildirdiği değerlerdir (OpenRouter: `usage`, Google: `usageMetadata`). Google'a doğrudan bağlantı maliyet bildirmediği için o çağrılar $0 görünür; tokenları sayılır.
- v7 öncesi içeriklerin yalnızca maliyeti biliniyor (token kaydı yoktu); bunlar “v7 öncesi kayıt” olarak taşınır. İçerik başına token yalnızca token bilgisi olan içerikler üzerinden hesaplanır.

## v6'da neler değişti?

| Yenilik | Açıklama |
|---|---|
| **Grafik öğeler (sistem basar, ücretsiz)** | Fiyat etiketi, indirim rozeti (“30” yazarsan “%30” olur), köşe bandı (YENİ, SINIRLI STOK, ÜCRETSİZ KARGO… veya kendi metnin) ve ince çerçeve. Marka yazı tipi ve renkleriyle, Türkçe hatasız basılır. Rozet/bant rengi: marka renklerinin **3. rengi** (yoksa kırmızı); fiyat etiketi ve çerçeve: 1. renk. |
| – Akıllı yerleşim | Öğeler logo köşesinden ve metin alanından kaçınan köşelere yerleşir; görsel modeline o köşeleri sade bırakması söylenir, metin modeline bu öğelerin ekleneceği bildirilir. |
| – Ücretsiz düzenleme | Sonuç ekranında “Metni / öğeleri düzenle”: fiyatı, rozeti, bandı değiştirip yapay zekâya gitmeden yeniden bas. |
| **Toplu seçim ve silme** | Arşiv → “Toplu seç” → içerikleri seç (veya “Görünenlerin tümü”) → **Seçilenleri sil**. Üretimi süren içerikler atlanır; başka bir içeriğin kullandığı görsel dosyaları korunur. |
| **Toplu indirme** | Arşiv → “Toplu seç” → içerikleri seç → **Seçilenleri indir** → ZIP: görseller, her görsel için açıklama .txt dosyası ve Excel'de açılan `aciklamalar.csv` (başlık, açıklama, hashtagler…). |
| **Ürün linkinden ekle** | Ürün sayfası linkini yapıştır → ad, fiyat, açıklama ve görseller okunur (schema.org Product → Open Graph → sayfa başlığı). Her alan **elle düzeltilebilir**, görseller seçilir, ek görsel bağlantısı eklenebilir. Ad ve fiyat görselin tanımına yazılır; fiyat “Fiyat etiketi”ne ve nota aktarılır. İsteğe bağlı yapay zekâ analizi tanımın sonuna eklenir. |
| – Hangi siteler? | Standart ürün etiketlerini yayınlayan çoğu site: ikas, Shopify, WooCommerce, Ticimax, IdeaSoft vb. Bazı pazar yerleri (Trendyol, Hepsiburada, Amazon) otomatik okumayı engelleyebilir; o durumda bilgiler elle girilir, görsel yüklenir. |
| – Güvenlik | Yerel/özel ağ adresleri (localhost, 10.x, 192.168.x, 169.254.x …) engellenir; her yönlendirme kontrol edilir; sayfa 6 MB, görsel 20 MB ile sınırlı. |

## v5'te neler değişti?

| Yenilik | Açıklama |
|---|---|
| **Arşivde plan** | Her içerikte **Planı göster**: başlık, destek metni, CTA, kompozisyon, not, tasarım talimatı ve planın kaynağı. |
| **Bu planla yeni içerik** | Arşivdeki plandan tek tıkla İçerik Üret ekranına geçilir; plan seçili gelir. |
| **Arşivden plan kullan** | İçerik Üret → Plan: “Arşivden plan kullan”. Planlarda arama, tüm işletmelerde arama. |
| – Aynen kullan | Metin modeline gitmez (ücretsiz). Plan onay ekranında düzenlenip görsel üretilir; “Planı görmeden doğrudan üret” açıksa doğrudan görsele geçer. |
| – Örnek al | Plan yapay zekâya örnek olarak verilir; seçilen ürünlere ve nota göre yeniden yazılır (seri üretimde de çalışır). |
| **Arşivde arama** | Başlık, açıklama ve nota göre arama. |

## v4'te neler değişti?

Amaç: daha kaliteli sonuç, aynı ya da daha az token.

| Yenilik | Ne yapar | Maliyet |
|---|---|---|
| **Marka stil özeti** | İşletmeye 2–3 beğenilen paylaşım yüklenir; “Stil özeti çıkar” bir kez ortak stili özetler (düzenlenebilir). Özet her planda kısa metin olarak, en son stil örneği görsel modeline stil referansı olarak gider. | Özet: bir kez ~0,1 sent |
| **Kompozisyon şablonları** | Stüdyo, flat lay, yaşam tarzı, ikiye bölünmüş, minimal, detay yakın çekim. Denenmiş İngilizce tarif doğrudan görsel modeline gider; metin modeli kısa yazar. | Daha az token |
| **👎 sebepleri** | Yazı bozuk, ürün değişmiş, renkler yanlış, sıradan, kalabalık, metin zayıf. İşletmedeki en sık 3 sebep sonraki üretimlerde kural olur. | Birkaç kelime |
| **Yüklemede iyileştirme** | Düz kenarlar kırpılır, soluk fotoğrafların kontrastı açılır; düşük çözünürlük / bulanıklık uyarısı. | Ücretsiz |
| **Aynı planla yeniden üret** | Metin modeline gitmeden yalnızca görsel yeniden üretilir. | Yalnız görsel |
| **Seri üretim (2–6)** | Tek metin çağrısıyla N farklı plan; ortak kampanya dili, seri sekmeleri. | Metin maliyeti paylaşılır |
| **Başka boyut / hikâye sürümü** | Aynı görsel yapay zekâsız başka orana uyarlanır: daha uzun formatta bulanık arka planla genişletilir, daha kısa formatta ortadan kırpılır; yazılar yeniden basılır. | Ücretsiz |
| **Otomatik kalite kontrolü** | Ham görselde ürün değişimi, istenmeyen/bozuk yazı, çizilmiş logo, kadraj ve bozulma kontrol edilir; sorun varsa uyarı (otomatik yeniden üretim yok). | ~0,1 sent |

Ayarlar → Üretim ayarları: kalite kontrolü, yüklemede iyileştirme ve stil görseli gönderimi açılıp kapatılabilir.

## v3'te neler değişti?

| Yenilik | Açıklama |
|---|---|
| **Model profilleri** | Metin + görsel modeli (ve sağlayıcıları) isimli profil olarak kaydedilir: “G1 – Ekonomik”, “G2 – Kalite” gibi. Biri varsayılandır. |
| **Sağlayıcı model hafızası** | Her API anahtarı en son kendisiyle seçilen modelleri hatırlar; profilde sağlayıcıyı değiştirince modeller otomatik gelir. |
| **Üretimde profil seçimi** | İçerik Üret ekranında her üretim için profil seçilir; revize ve açıklama yenileme aynı profille yapılır. Arşivde profil görünür. |
| **Profil bazında harcama** | Arşivde bu ayın harcaması profillere göre ayrılır. |
| **İşletme varsayılanları** | “Bu ayarları işletme varsayılanı yap” → içerik türü, boyut, metin/logo/iletişim modu, profil ve plan onayı tercihi kaydedilir; işletme seçilince form dolar. |
| **Kayıtlı notlar** | Not alanındaki metin adıyla kaydedilir (tüm işletmeler veya yalnızca bir işletme); listeden seçilince nota eklenir. |
| **Model listesinde arama ve sıralama** | Yüzlerce model arasında ada göre arama, ucuzdan pahalıya / pahalıdan ucuza sıralama. |

v2'deki “Modeller” ayarı ilk açılışta otomatik olarak **Varsayılan** adlı profile dönüştürülür.

## v2'de neler değişti?

Amaç: daha az token, daha az boşa giden görsel, daha sağlıklı sonuç.

| # | Yenilik | Kazanç |
|---|---|---|
| 1 | **Plan onayı** – önce metin planı gelir (≈1 sentin altında), düzenle/onayla, sonra görsel üretilir. İstenirse “Planı görmeden doğrudan üret”. | Yanlış başlıkla görsel üretilmez |
| 2 | **Görsel analizi** – ürün/model görseli yüklenince yapay zekâ bir kez kısa tanım yazar; düzenlenebilir. Metin modeline görsel yerine bu tanım gider. | Metin modeli girdisi büyük ölçüde azalır |
| 3 | **Metni sistem bassın** (varsayılan) – görsel yazısız üretilir; başlık/alt metin/CTA marka yazı tipi ve rengiyle hatasız basılır. Konum: üst/orta/alt. | Türkçe yazım hatası sıfır |
| 4 | **Metni ücretsiz yeniden bas** – sistem basan içeriklerde başlığı/konumu değiştir, yapay zekâya gitmeden yeni görsel. | $0 |
| 5 | **Kural kontrolü** – 5 hashtag, başlık uzunluğu, “kullanılmayacaklar” listesi otomatik denetlenir; ihlalde yalnızca metin bir kez düzeltilir. | Görsel tekrarı yok |
| 6 | **Yapılandırılmış çıktı (JSON şema)**, düşük düşünme seviyesi, çıktı sınırı; desteklemeyen modelde otomatik geri düşüş. | Daha az token, hatasız JSON |
| 7 | **Önbellek dostu istem** – sabit kısım (talimat + içerik türü + işletme) başta, değişen kısım sonda. | Önbellek indirimi |
| 8 | **Ucuz takip işlemleri** – açıklama yenileme görselsiz; revize yalnızca önceki görsel + ürün görselleriyle. | Daha az token |
| 9 | **👍 / 👎 beğeni** – beğenilen 2 içerik örnek, beğenilmeyen başlıklar kaçınılacak tarz olarak modele verilir. | İsabet zamanla artar |
| 10 | **Yazı tipleri** (8 set, Türkçe uyumlu, işletme bazında) ve **2K çözünürlük** seçeneği. | Daha profesyonel çıktı |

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
- Boyutlar: 4:5 (varsayılan, 1080×1350), 3:4 (1080×1440), 1:1 (1080×1080), 9:16 (1080×1920)
- Görsel üstü metin: **Sistem bassın** (önerilen) / Yapay zekâ yazsın / Metin olmasın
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
1) Plan (metin modeli – ucuz)
   [sabit] talimat + içerik türü + işletme   ← önbelleğe alınır
   [değişen] boyut, metin/logo/iletişim modu, görsel tanımları, beğeni örnekleri, not
   → JSON şema: başlık, destek metni, CTA, İngilizce görsel talimatı, açıklama, 5 hashtag
   → kural kontrolü; ihlal varsa yalnızca metin 1 kez düzeltilir

2) Onay (isteğe bağlı) – plan düzenlenir

3) Görsel modeli
   görsel talimatı + referans görseller + oran (+2K)
   “Sistem bassın” modunda yazısız görsel istenir

4) Son işlem (sharp)
   tam piksel ölçüsü + metin (marka yazı tipi) + logo + iletişim şeridi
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
icerik-uretim-v18/
├─ Dockerfile
├─ fonts/                     # Türkçe uyumlu yazı tipleri (OFL lisanslı)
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
│     ├─ overlay.ts             # metin + logo + iletişim şeridi basma
│     ├─ fonts.ts               # yazı tipi setleri
│     ├─ profiles.ts            # model profilleri
│     ├─ productImport.ts       # ürün linkinden içe aktarma
│     ├─ usage.ts               # yapay zekâ çağrı kaydı (token + maliyet)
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

## Kapsam dışı

Carousel, çoklu kullanıcı, doğrudan Instagram/Facebook’a paylaşım.

## Lisanslar

`fonts/` klasöründeki yazı tipleri SIL Open Font License 1.1 ile dağıtılır (lisans metinleri aynı klasörde).
