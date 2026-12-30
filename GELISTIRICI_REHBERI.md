# İçerik Üretim: Geliştirici / Yapay Zekâ Devir Rehberi

> Bu dosya, projeyi devralacak bir geliştiricinin ya da yapay zekâ asistanının sistemi baştan sona anlayıp güvenle geliştirebilmesi için yazıldı.
> Güncel sürüm: **v18** (depo adı `icerik-uretim-v18`). Arayüz ve kullanıcı metinleri **Türkçedir**. Yapay zekâya giden görsel istemleri **İngilizcedir**.

---

## 1. Ürün özeti

Bir dijital pazarlama uzmanının (tek kullanıcı) müşteri işletmeleri için **Instagram/Facebook görsel içeriği** ürettiği web uygulaması.

- **Girdi:** işletme bilgileri (renk, ton, hedef kitle, kaçınılacaklar, logo, iletişim), ürün görselleri, manken (kişi) referansları, kıyafet kalıpları, içerik türü, boyut, not.
- **Çıktı:** 1 adet son görsel (metin, logo ve iletişim bandı sistem tarafından basılır), Türkçe açıklama (caption) ve 5 hashtag. İsteğe bağlı olarak 9:16 hikâye sürümü de üretilir.
- **Carousel YOK.** Bu bilinçli bir karardır, eklenmemeli.
- **Temel ilke:** *daha kaliteli sonuç, daha az token.* Her yeni özellik bu ilkeye göre tasarlanır:
  - Görsel analizleri bir kez yapılır ve metin olarak saklanır.
  - Metin modeline görsel yerine tanımlar gider.
  - Her stil türünden en fazla bir referans görsel gönderilir.
  - Yazı, logo, rozet gibi öğeleri sistem basar, yapay zekâya çizdirilmez.
- **Yayın:** GitHub, ardından Coolify (Docker) ile `icerik.girisimcell.com.tr` adresinde. API anahtarları **arayüzden** girilir (Coolify ortam değişkeni değil).
- **Sürümleme kuralı:** her yeni faz için yeni bir depo açılır: `icerik-uretim-v1`, `v2` … `v18`. Küçük yamalar mevcut sürümün üzerine uygulanır. Sürüm numarası `Sidebar.tsx` (`v18 · kullanıcı`), `package.json`, `README.md` ve `KURULUM.md` içinde güncellenir.

---

## 2. Teknoloji yığını

| Katman | Seçim | Not |
|---|---|---|
| Çatı | Next.js 16 (App Router, `output: "standalone"`), React 19 | Middleware **yok**. Oturum kontrolü `(panel)/layout.tsx` sunucu bileşeninde yapılır |
| Dil | TypeScript **5** (sabitlendi) | TS 7 uyumsuzluk çıkardı, yükseltme |
| Stil | Düz CSS (`src/app/globals.css`) | UI kütüphanesi yok; sınıflar: `card`, `stack`, `row`, `between`, `grid2/3/4`, `seg`, `btn primary/small/danger`, `msg ok/err/info`, `field`, `check` |
| Veritabanı | SQLite, `better-sqlite3`, WAL | `src/lib/db.ts` içinde `user_version` ile sıralı migration'lar |
| Görsel işleme | `sharp` | Metin `sharp({text:{fontfile…}})` ile basılır; fontlar `fonts/` klasöründe (OFL lisanslı) |
| ZIP | `adm-zip` | Yedek/geri yükleme ve arşiv dışa aktarma |
| Çalıştırma | Docker `node:22-bookworm-slim`, çok aşamalı | `DATA_DIR=/data`, port 3000, sağlık kontrolü `/api/health` |

**Ortam değişkenleri (hepsi isteğe bağlı):** `DATA_DIR` (varsayılan `./data`), `APP_SECRET` (yoksa `/data/secret.key` otomatik oluşturulur), `PORT`, `IMPORT_ALLOW_PRIVATE=1` (yalnızca test içindir, SSRF korumasını kapatır).
**Coolify:** `/data` için kalıcı depolama (persistent storage) **zorunludur**. Veritabanı, yüklemeler, çıktılar ve gizli anahtar orada durur.

---

## 3. Klasör yapısı

```
src/
  app/
    (auth)/giris, (auth)/kurulum        # giriş + ilk kullanıcı kurulumu
    (panel)/layout.tsx                  # oturum kontrolü + Sidebar
    (panel)/page.tsx                    # İçerik Üret (GenerateView)
    (panel)/arsiv | isletmeler | isletmeler/[id] | mankenler | mankenler/[id] | kaliplar | veriler | ayarlar
    api/...                             # tüm REST uçları (bkz. §6)
    globals.css
  components/                           # istemci bileşenleri ("use client")
    GenerateView.tsx    # ana üretim ekranı (en büyük bileşen)
    JobResult.tsx       # sonuç/iş detayı: plan onayı, metin düzenleme, revize, QC, beğeni
    ArchiveView.tsx     # arşiv, toplu seçim/silme/ZIP
    BusinessEditor.tsx  # işletme formu, kütüphane, stil, FormatsCard (örnek içerik = format)
    AssetPicker.tsx     # görsel kütüphanesi seçici + ürün düzenleme paneli
    MannequinSection.tsx# "Manken" ve "Ürün ve kombin" kutuları (iki ayrı card)
    MannequinList/Editor, PatternLibrary, FormatsCard, PlanPicker, NoteBar,
    ExtrasFields (grafik öğeler), ImportModal (linkten ürün), SettingsView,
    ProfilesCard, ModelPicker, DataView (Veriler), Sidebar, AuthForm
    Dialogs.tsx         # uygulama içi onay/metin pencereleri + bildirimler (ask, askText, notify)
    api.ts              # fetch sarmalayıcı: api<T>(url, {body|form|method}), fileUrl(), storageGet/Set
    types.ts            # istemci tipleri (sunucu tiplerinin aynası)
  lib/                                  # sunucu mantığı
    db.ts          # bağlantı + MIGRATIONS
    repo.ts        # tipler, satır→nesne eşleyiciler, getX/listX, fileInUse
    content.ts     # TÜM sabitler/seçenek listeleri (TR etiket + EN istem), yardımcılar
    jobs.ts        # üretim hattı, iş kuyruğu (çekirdek)
    providers.ts   # OpenRouter / Google / OpenAI-uyumlu istemciler, şemalar, model listesi
    overlay.ts     # son görsel kompozisyonu (sığdırma, metin, logo, rozet, iletişim bandı)
    storage.ts     # dosya kaydetme/okuma, toDataUrl (yeniden boyutlandırarak)
    settings.ts    # anahtar-değer ayarlar, istem şablonları, üretim ayarları
    profiles.ts    # model profilleri
    usage.ts       # usage_log yazımı (token/maliyet)
    productImport.ts # ürün linkinden veri çekme (SSRF korumalı)
    auth.ts, crypto.ts, http.ts, paths.ts, fonts.ts, backup.ts, businessInput.ts, providerView.ts
fonts/            # paketlenmiş TTF + OFL lisansları (Docker'a kopyalanır)
test/mock-openrouter.mjs   # sahte yapay zekâ sunucusu (bkz. §11)
Dockerfile, README.md (kullanıcı için sürüm notları), KURULUM.md (Coolify adımları)
```

**Kod kuralları:**
- API rotaları yalnızca HTTP metodlarını export eder. Yardımcı fonksiyonlar `lib/` içine konur (Next bunu zorunlu kılar).
- Her rota `route(async (req, ctx) => …)` sarmalayıcısını kullanır (`lib/http.ts`). Hata için `throw new HttpError(status, "Türkçe mesaj")`, yanıt için `json(x)`, kimlik numarası için `intParam(...)` kullanılır.
- Dinamik parametreler: `type Ctx = { params: Promise<{ id: string }> }` ve `(await params).id`.
- Kullanıcıya görünen tüm metinler Türkçedir. Görsel modeline giden istemler İngilizcedir.
- **Tarayıcının `alert` / `confirm` / `prompt` pencereleri ASLA kullanılmaz.** Yerine `components/Dialogs.tsx`: `await ask(mesaj, { danger, okLabel })` (onay), `await askText(mesaj, { title, value })` (metin girişi), `notify(mesaj, "ok" | "err" | "info")` (sağ altta bildirim). **Kaydet / sil / yükle gibi her kullanıcı eyleminin sonucu `notify` ile bildirilir** (başarı "ok", hata "err"); sayfa içi kalıcı mesaj kutusu yalnızca bilgi ve uyarı notları için kullanılır. `DialogHost` panel layout'unda bir kez bağlıdır.

---

## 4. Veri modeli (SQLite, `user_version = 18`)

| Tablo | Sütunlar (özet) | Not |
|---|---|---|
| `users` | id, username, password_hash | scrypt. Tek kullanıcı |
| `sessions` | token, user_id, expires_at | Çerez `iu_session`, 30 gün. Giriş: 5 deneme/5 dk sınırı |
| `settings` | key, value | `prompt.system`, `prompt.type.<tür>`, `gen.reasoning`, `gen.sendImages`, `gen.imageSize`, `gen.qc`, `gen.enhance`, `gen.styleImage` … |
| `providers` | id, name, type(`openrouter`/`google`/`openai_compatible`), base_url, api_key_enc, last_text_model, last_image_model | Anahtar AES-256-GCM ile şifreli |
| `model_profiles` | id, name, text_provider_id, text_model, image_provider_id, image_model, is_default | Üretimde profil seçilir |
| `businesses` | name, sector, description, phone, email, instagram, website, address, colors(JSON), tone, audience, avoid, logo_asset_id, logo_position, font, defaults(JSON), style_summary | `defaults`: içerik formundaki varsayılanlar (manken ve poz dahil) |
| `assets` | business_id, kind(`product`/`logo`/`style`), file, original_name, width, height, description, base_description, analysis_status, warning, source_url, **product_type**, **wear_mode**, **default_pattern_id** | `model` türü v9'da kaldırıldı (mankenlere taşındı) |
| `jobs` | business_id, kind, parent_id, status, step, content_type, aspect, logo_mode, contact_mode, logo_asset_id, note, revise_note, asset_ids(JSON), plan(JSON), caption, hashtags(JSON), output_file, raw_file, error, cost, text_model, image_model, text_mode, text_position, rating, auto_approve, profile_id/name, composition, feedback_reasons, qc(JSON), series_id/index, extra_story, plan_source, ref_job_id, extras(JSON), mannequin_id, styling(JSON), type_ref (eski), format_id, fidelity (`strict` = format kullanıldı), text_rules (kullanılmıyor, `{}`), strict_retry, strict_retries, full_design | Her içerik bir iştir. Türev işler `parent_id` taşır. `kind`: full, revise_image, caption, retext, resize, variant (v16) |
| `notes` | business_id, title, body | Kayıtlı notlar |
| `usage_log` | business_id, job_id, kind, provider, model, tokens_in, tokens_out, cost, legacy | Veriler sayfası buradan hesaplanır |
| `mannequins` / `mannequin_images` | name, description, notes, spec (JSON, "Manken yarat" seçimleri), status (`creating`/`failed`/``), step, error / role(`full`,`turnaround`,`face`,`expressions`,`other`), file | **Ortak** (işletmeden bağımsız), en fazla 8 görsel |
| `type_examples` / `type_guides` | – | **v13'ten beri kullanılmıyor** (içerikleri formatlara taşındı, tablolar boş) |
| `patterns` | name, category, description, file | **Ortak** kıyafet kalıpları (kesim şablonu) |
| `formats` | business_id, name, file, width, height, content_type, aspect, composition, text_position, summary (TR), summary_en (EN), status (`pending`/`done`/`failed`), full_design (0/1), design_mode (`ai`/`system`, v16), panel_side (`sol`/`sag`/`ust`/`alt`, v16) | **Format = işletmenin örnek paylaşımı** (v13). Yüklenince bir kez analiz edilir |

**Dosyalar:** `DATA_DIR/uploads/*` ve `DATA_DIR/outputs/*`. Veritabanında göreli yol tutulur (`uploads/…`). Bir dosyayı silmeden önce **her zaman** `fileInUse(file)` kontrol edilir, çünkü aynı dosyayı birden çok tablo paylaşabilir (asset, manken, kalıp, örnek, iş çıktısı). Dosyalar istemciye `/api/files/<yol>` üzerinden sunulur; yalnızca `uploads/` ve `outputs/` altı açıktır.

### Migration ekleme

`src/lib/db.ts` içindeki `MIGRATIONS` dizisinin **sonuna** yeni bir eleman eklenir. Eleman SQL string'i ya da `(db) => void` fonksiyonu olabilir. Mevcut elemanlar **asla değiştirilmez**. Açılışta yarım kalmış işler (`queued`/`running`) `failed` yapılır.
Sonra `repo.ts` içindeki tip, `components/types.ts` içindeki istemci tipi ve gerekiyorsa `jobs.ts` içindeki `insertJob` sütun listesi güncellenir. `insertJob`'da yer tutucu sayısına dikkat et.

---

## 5. Üretim hattı (`src/lib/jobs.ts`)

İş kuyruğu süreç içinde çalışır (`setImmediate`). Arayüz `/api/jobs/:id` uç noktasını yoklar (polling). Bu yapı Cloudflare'in 100 saniyelik zaman aşımını aşmamak için seçildi.

```
createJob / createSeries
  └─ runPlanStage   (metin modeli, JSON şema "plan")
       plan = { headline, subtext, cta, image_prompt(EN), caption, hashtags[5] }
       doğrulama + 1 yeniden deneme (validatePlan: uzunluk, kaçınılacak kelimeler, hashtag sayısı)
       auto_approve=false → status "awaiting" (kullanıcı planı düzenler → approveJob)
  └─ runImageStage  (görsel modeli)
       refs sırası: [manken görselleri (en fazla 4)] + ürünler + kalıplar + (logo: logo_mode=ai ise) + 1 stil referansı
       stil referansı = seçili formatın görseli (format_id) ?? işletme stil görseli
       imagePrompt(...) → İngilizce istem; "Image N" numaraları refs sırasıyla eşleşir (offset = manken görseli sayısı)
  └─ finalize → overlay.composeFinal (sığdır/kırp ya da bulanık dolgu, metin, logo, iletişim bandı, grafik öğeler)
  └─ afterImage → qualityCheck (metin modeli, görselli, şema "qc") + isteğe bağlı 9:16 deriveSize(internal=true)
```

**Sistem istemi (`staticSystem`):** sırasıyla ana talimat + içerik türü talimatı + işletme bilgileri + `style_summary` + beğenmeme kuralları. Bu sıra önbelleğe uygun olsun diye sabit tutulur. Format bilgisi işe özel olduğu için kullanıcı mesajında gider (`formatBlock`).

**Kullanıcı mesajı:** ürün tanımları (görsel yerine metin; `gen.sendImages=1` ise görsel de gider), not, grafik öğe satırı, kompozisyon, beğenilen örnekler (feedbackBlock), arşivden alınan referans plan, manken ve ürün kullanım satırları (`mannequinPlanLines`).

**Diğer işlemler:**
- `regenerateJob`: aynı ayarlarla yeniden üretir.
- `runReviseImage`: önceki görsel + revize notu (+ mankenin yüz referansı).
- `runCaption`: yalnızca metin üretir.
- `retextJob`: görsel çağrısı yapmadan metni yeniden basar (ücretsiz).
- `deriveSize`: başka bir orana çevirir (yapay zekâ kullanmaz).
- `replanJob`: planı yeniden üretir.
- `analyzeAssets`: ürünün tek seferlik Türkçe tanımını çıkarır, ardından `fillProductType`.

**Plan kaynağı:** `plan_source` değeri `ai`, `copy` (arşivden aynen alır, metin modeline gitmez) ya da `reference` (arşivdeki planı örnek alır) olabilir.

**Maliyet:** her çağrı `usage_log` tablosuna `kind` ile yazılır: `plan`, `series`, `image`, `revise`, `qc`, `caption`, `analysis`, `style`, `mannequin`, `type_guide`, `pattern`. Yeni bir analiz türü eklenirse `DataView.tsx` içindeki `KIND_LABEL` da güncellenmelidir.

---

## 6. API uçları (özet)

| Alan | Uçlar |
|---|---|
| Kimlik | `POST /api/auth/setup`, `login`, `logout`, `password` |
| İşletme | `GET/POST /api/businesses`, `GET/PUT/DELETE /api/businesses/:id`, `POST …/analyze` (stil özeti), `POST …/style`, `POST …/assets` (multipart: kind, files), `POST …/import-url` + `…/import-url/save` |
| Görsel (asset) | `PATCH /api/assets/:id` (`description`, `product_type`, `wear_mode`, `default_pattern_id`), `DELETE`, `POST …/analyze`, `POST …/to-pattern` |
| Üretim | `POST /api/generate`, `GET /api/jobs` (sayfalı), `GET/DELETE /api/jobs/:id`, `approve`, `replan`, `regenerate`, `revise`, `caption`, `retext`, `resize`, `rate`, `POST /api/jobs/bulk-delete`, `GET /api/plans`, `GET /api/export` (ZIP+CSV) |
| Manken | `POST /api/mannequins/create {name, spec}` (Manken yarat), `POST /api/mannequins/:id/generate {roles?}` (eksik/belirli görselleri yeniden üret), `GET/POST /api/mannequins`, `GET/PUT/DELETE /api/mannequins/:id`, `POST …/images`, `POST …/analyze`, `PATCH/DELETE /api/mannequin-images/:id` |
| Kalıp | `GET/POST /api/patterns`, `PUT/DELETE /api/patterns/:id`, `POST …/analyze` |
| Format | `GET/POST /api/businesses/:id/formats` (POST multipart `files` → her görsel bir format, arka planda analiz), `PUT/DELETE /api/formats/:id` (name, summary, content_type, aspect, composition, text_position), `POST /api/formats/:id/analyze` (yeniden incele) |
| Ayar | `providers` (+`/models`, `/test`), `profiles`, `settings`, `notes`, `backup` (+`/restore`), `usage`, `stats` |
| Diğer | `GET /api/files/[...path]`, `GET /api/fonts/:file`, `GET /api/health` |

`POST /api/generate` gövdesi (önemli alanlar): `business_id, content_type, aspect, asset_ids[], note, logo_mode, contact_mode, text_mode(system|ai|none), text_position, composition, series_count, extra_story, extras{price,discount,ribbon…}, auto_approve, profile_id, plan_source, ref_job_id, mannequin_id, styling{pose,framing,expression,gaze,outfit,wear{assetId:use},patterns{assetId:patternId}}, format_id`. `format_id` verilirse iş `fidelity="strict"` olur ve `strict_retry` Ayarlar'daki `gen.formatRetry`'den gelir. Form ayarları olduğu gibi kullanılır (arayüz formatı seçerken türü, boyutu, kompozisyonu ve yazı konumunu formdan doldurur).

---

## 7. Yapay zekâ sağlayıcıları (`src/lib/providers.ts`)

- **OpenRouter:** chat completions. Görsel için `modalities:["image","text"]` (yalnızca görsel üreten modellerde `["image"]`) ve `image_config:{aspect_ratio, image_size}` kullanılır. Yapılandırılmış çıktı `response_format: json_schema` ile alınır. Ayrıca `reasoning:{effort:"low"}` ve `max_tokens` gönderilir. 400/404/422 hatasında ek parametreler çıkarılıp **bir kez yeniden denenir**.
- **Google (AI Studio, native `generateContent`):** `responseSchema`, `thinkingConfig` ve `imageConfig` kullanılır.
- **OpenAI-uyumlu:** temel chat ve görsel.
- **Şemalar (`SchemaName`):** `plan`, `series`, `qc`, `guide`. Yeni şema eklenirken hem `OA_SCHEMAS` hem `GOOGLE_SCHEMAS` güncellenir.
- `chatText({provider, model, system, user, images?, schema?, reasoning?, maxTokens?, tag})` ve `generateImage({…, tag})`. `tag` kullanım kaydı içindir: `{business_id, job_id?, kind}`.
- `listModels`: fiyat metni ve sıralama değeri döndürür. Sağlayıcı başına seçilen son modeller `providers.last_*_model` alanında hatırlanır.

---

## 8. Ana alan kavramları (sabitler `content.ts` içinde)

- **İçerik türleri:** `reklam`, `tanitim`, `bilgi`, `kampanya`, `ozel_gun`. Her birinin Türkçe açıklaması (`desc`) ve varsayılan istemi vardır. Arayüzde amaca göre gruplanır (`CONTENT_GROUPS`): **Satış** (Normal = reklam, İndirim/Kampanya = kampanya), **Tanıtım** (Ürün/Marka = tanitim, Bilgi/İpucu = bilgi), **Özel Gün**. Ekranda `contentTypeDisplay` ("Satış · İndirim / Kampanya"), istemlerde `contentTypeLabel` kullanılır. Satış/Normal seçiliyken Grafik öğelerde indirim girilirse tür otomatik `kampanya` olur.
- **Boyutlar:** 4:5 (1080×1350, varsayılan), 3:4 (1080×1440), 1:1, 9:16.
- **Metin modu:** `system` (sistem basar, hatasız), `template` (v16, sistemin tasarladığı yazı paneli), `ai` (yapay zekâ görselin içine yazar) ya da `none`. Konum: `system` için `TEXT_POSITIONS` (üst, orta, alt); `template` için `PANEL_SIDES` (sol, sağ, üst, alt). Geçerli değer `cleanTextPlace(mode, v)` ile seçilir.
- **Yazı paneli (v16, `template`):** `overlay.ts → composePanel` panel alanının ortalama rengini alıp kenardan fotoğrafa doğru solan bir zemin çizer; içine sırasıyla logo, başlık, vurgu çizgisi, alt başlık, `plan.items` maddeleri (marka rengi daire + tik), CTA butonu (metinde "whatsapp" geçerse yeşil) ve iletişim satırı gelir. Yazılar `renderSized` ile sabit piksel boyutunda basılır (`renderText` kutuya sığdırır); sığmazsa her şey birlikte küçültülür (`k`). Üst/alt panelde maddeler yan yana dizilir. Bu modda logo ve iletişim her zaman panelin içindedir (`/api/generate` `ai`'yi `overlay`'e çevirir). Plan mesajına `templateBlock` eklenir (`items` 2–4 madde, uydurma yasağı); görsel istemi ürünü karşı tarafa koyup panel alanını boş bırakmasını ister (`PANEL_EN`). QC metin denetimi yapmaz ("görselde yazı var mı?" sorulur). Rozetler panelden uzak köşelere yerleşir.
- **Tam tasarım + sistem (v16):** `formats.design_mode` (`ai` = A, `system` = B) ve `formats.panel_side`. `design_mode = system` ise `/api/generate` metni `template`, konumu `panel_side` yapar; `formatBlock` "yalnızca fotoğraf ve arka planı yeniden yap" talimatı verir, format görseli "recreate only its photo part and background" satırıyla gider. Analiz şemasında `panel_side` alanı vardır.
- **Ek özellikler / 3'lü Grid (v18):** Sayfa `/ek-ozellikler` (Sidebar `BOTTOM_LINKS` içinde Veriler'in üstünde), bileşen `GridTool.tsx`. Yapay zekâ yok: `lib/grid.ts → makeGrid` sharp ile 3240×1350 (12:5) boyutuna getirir (`cover` + odak `centre|start|end|attention` ya da `contain` + dolgu `blur|white|black`) ve 3 × 1080×1350 (4:5) keser. Dosyalar `outputs/grids/<id>/` (full.jpg, 1-3.jpg, meta.json); veritabanı kaydı yok. Uçlar: `GET/POST /api/tools/grid` (multipart: file, fit, focus, bg), `GET /api/tools/grid/[id]` (ZIP), `DELETE /api/tools/grid/[id]`. Geri yükleme izin listesi `outputs/grids/<id>/<dosya>` yollarını da kabul eder. Yeni araçlar aynı sayfaya kart olarak eklenmeli.
- **Sektörler (v17):** `sectors` tablosu (id, name, use_mannequin, use_patterns, categories JSON, guide_tr, guide_en, builtin, sort). Hazır kayıtlar `lib/sectorSeeds.ts → BUILTIN_SECTORS` içinde ve migration 18'de eklenir (`db.ts` bu dosyayı import eder; `lib/sectors.ts` db'ye erişir, döngüsel import olmasın diye ayrıdır). `businesses.sector_id` (eski kayıtlar `tekstil`), `businesses.use_mannequin`, `businesses.use_patterns`, `assets.category`. `businesses.sector` serbest metin olarak kalır ("Ne iş yapıyor?"). Uçlar: `GET/POST /api/sectors`, `PUT/DELETE /api/sectors/[id]` (`{reset:true}` hazır sektörü sıfırlar; silinen sektörün işletmeleri `genel`e geçer). `GET /api/businesses/[id]` ayrıca `sector_name` ve `categories` döner.
- **Sektörün üretime etkisi:** `staticSystem` sonuna `SEKTÖR: <ad>` ve `guide_tr` eklenir; `imagePrompt` format kurallarından sonra `guide_en` satırını ekler. `use_mannequin = 0` işletmelerde ürün satırları `product_type` yerine `category` kullanır (plan: "ÜRÜN KATEGORİLERİ", görsel: `the product (category: "…")`). `/api/generate` kapalı bölümleri zorlar: manken kapalıysa `mannequin_id = null`, kalıp kapalıysa `fabric_pattern` kullanımları `auto` olur (`sectionStyling`). Arayüz: `AssetPicker` (`useMannequin/usePatterns/categories`), `MannequinSection` (`usePatterns`), `GenerateView` manken kutusunu `biz.use_mannequin` ile gösterir, `SectorsCard` Ayarlar'da.
- **Buton yazısı (v16):** `components/CtaPicker.tsx` (hazır `CTA_PRESETS` + "Buton olmasın" + "Diğer"). `/api/generate` `cta` alır (`""` = yapay zekâ, `"-"` = buton yok, diğer = birebir) ve `text_rules.cta_fixed` / `cta_none` olarak saklar; `textRulesBlock` plana bildirir, `applyTextRules` (tekli ve seri planlarda) zorlar, `validatePlan` sabit CTA'da kelime sınırını atlar. İşletme varsayılanında `defaults.cta`.
- **Başlık varyantları (v16):** `jobs.ts → createVariants(parentId)` tek metin çağrısı (`tag.kind = "variants"`) ile 2–3 set yazar ve her birini `retextJob(..., "variant")` ile basar (yeni `kind = 'variant'`, maliyet eşit bölünür). `GET /api/jobs/[id]` asıl içerik + varyantları `variants` alanında döner (varyant açıkken de). Uç: `POST /api/jobs/[id]/variants`.
- **Arşiv filtreleri (v16):** `GET /api/jobs` parametreleri: `type` (`g:<grup>` ya da tür), `format_id`, `mannequin_id` (`none` = mankensiz), `rating` (`liked|disliked|none`), `status` (`done|awaiting|running|failed`), `period` (`7|30|month`), `kind` (`main|derived`).
- **Otomatik yedek (v16):** `lib/autoBackup.ts`; `src/instrumentation.ts` sunucu açılışında `startAutoBackup()` çağırır (2 dk sonra ilk kontrol, sonra saatte bir; son yedekten 24 saat geçtiyse `createBackup()` → `DATA_DIR/backups/yedek-YYYYMMDD-HHMM.zip`, `keep` kadarı tutulur). Ayarlar `backup.auto` (varsayılan açık), `backup.keep` (varsayılan 7), `backup.last`. Uçlar: `GET/PUT/POST /api/backups`, `GET/DELETE /api/backups/[name]` (ad regex ile doğrulanır). Geri yükleme `backups/` klasörüne dokunmaz.
- **Kompozisyonlar:** otomatik, stüdyo, flatlay, yaşam alanı, bölünmüş, minimal, detay. Her birinin İngilizce tarifi vardır.
- **Grafik öğeler (`extras`):** fiyat etiketi, indirim rozeti, köşe şeridi (`RIBBONS`) ve çerçeve. **Sistem basar.** Görsel modeline yalnızca "şu köşeleri boş bırak" denir.
- **Beğenmeme nedenleri (`DISLIKE_REASONS`):** işletmeye özel kurallara dönüşür ve sonraki istemlere eklenir.
- **Manken (ortak):** poz (`POSES`), kadraj, ifade ve bakış seçilir. Görsel istemi şunları içerir: "Generate ONE single photograph – NOT a collage", kimliğin korunması, pozun ürünü göstermekle çelişmesi halinde ürünün öncelikli olması.
- **Manken yarat (v15):** `lib/mannequinPrompts.ts` dört varsayılan şablonu (kullanıcının Master Model Identity / Full Body Turnaround / Facial Reference / Expression Sheet istemleri), `MANNEQUIN_FIELDS` (TR etiket + EN değer; "–" = "Unspecified") ve `MANNEQUIN_STEPS` (sıra, oran, referans alınan roller) içerir. `lib/mannequinCreate.ts` → `generateMannequinSheets(id, roles?)` arka planda sırayla üretir (varsayılan profilin görsel modeli, `tag.kind = "mannequin_create"`), eski rol görselini değiştirir, sonunda `analyzeMannequin` ile tanım çıkarır. Şablonlar Ayarlar'da `prompt.mannequin.<key>` olarak düzenlenir. Oluşturma sürerken manken üretim ekranındaki seçicide görünmez; sunucu yeniden başlarsa `failed` olur.
- **Ürün tipi + kullanım (v10):** `PRODUCT_TYPES` = kumaş, hazır giyim, ayakkabı, çanta, aksesuar, diğer. Her tipin kendi `uses` listesi vardır.
  - Kullanımların `slot` (top, bottom, full, outer, garment, neck, feet, bag, acc) ve `hand` özellikleri, çakışma uyarılarında (`useConflicts`) ve kombin kuralında (`outfitEn`) kullanılır.
  - Tip, `guessProductType` ile anahtar kelimelerden tahmin edilir (yapay zekâ çağrısı yapılmaz).
  - v8'deki eski değerler `LEGACY_WEAR` ve `normalizeUse` ile yeni yapıya çevrilir.
- **Kombinin geri kalanı (`OUTFITS`):** şık, sade nötr ya da referanstaki kıyafet. Ürün tam kıyafetse yalnızca ayakkabı ve aksesuar için geçerlidir. Ürün giyilmiyorsa mankenin tüm kıyafetini belirler.
- **Kalıplar (v11):** kumaşın `fabric_pattern` kullanımı seçilince kumaş, kalıbın kesimiyle dikilmiş kıyafet olarak gösterilir.
  - İstem, kalıp görseli için "yalnızca biçim/kesim al, renk ve malzemeyi kullanma" der; kumaş görseli için "renk, desen ve doku birebir" der.
  - Kalıp seçimi `styling.patterns[assetId]` ile yapılır, yoksa `asset.default_pattern_id` kullanılır.
  - Kalıbın kategorisi `slot` değerini belirler (`PATTERN_CATEGORIES`). QC, kumaşın kıyafete aktarılıp aktarılmadığını denetler.
- **Formatlar (v13): örnek içerik = format.** İşletme sayfasında örnek paylaşımlar yüklenir (`FormatsCard`); her biri `formats` satırı olur ve `lib/formatAnalysis.ts` ile **bir kez** analiz edilir (şema `format`: ad, içerik türü, kompozisyon, yazı konumu, `summary` TR, `summary_en` EN). Boyut görsel oranından `nearestAspect` ile bulunur. Kullanıcı adı ve özeti düzeltebilir; özet elle değişirse `summary_en` silinir.
  - Üretimde: `formatBlock` (TR özet + "aynı tarzda yaz") plan mesajına eklenir; `typeExampleAsset` formatın görselini tek stil referansı yapar ("FORMAT TEMPLATE … STRICT" satırı); `summary_en` görsel istemine "Format rules" olarak eklenir.
  - Kalite kontrol format görselini ekleyip "DÜZEN:" önekli madde ister (QC ayarı kapalı olsa da çalışır). `afterImage` "retry" döndürürse `runImageStage` bir kez yeniden çalışır (`strict_retries`) ve ilk denemenin dosyaları silinir. Bu davranış Ayarlar → `gen.formatRetry` ile kapatılabilir.
  - **Tam tasarım (v14, `full_design`):** grafik ağırlıklı örnekler için. `/api/generate` metni `ai` moduna, logoyu (varsa) ve iletişim şeridini `ai`'ye çevirir, seriyi 1 yapar. `formatBlock` plana "TAM TASARIM" talimatı + `items` dizisi ister (Plan tipinde isteğe bağlı `items?: string[]`, `cleanItems`, onay ekranında "Maddeler"). Görsel isteminde her madde "Feature line N" olarak, CTA buton olarak geçer; format görseli "complete ad design – recreate the WHOLE design" satırıyla gider. QC tüm metinleri denetler, yazım hatası "YAZI:" önekiyle döner; `afterImage` DÜZEN veya YAZI sorununda bir kez yeniden üretir. Analiz (`formatAnalysis.ts`, şema `format` içinde `full_design` alanı) bunu otomatik önerir; kullanıcı format düzenleme panelinden değiştirebilir.
  - İçerik Üret: üstte format küçük resimleri; seçilince tür/boyut/kompozisyon/yazı konumu doldurulur ve ayarlar "Ayarlar ▾" çekmecesine katlanır.
  - Eski kod: `textRulesBlock`, `ruleIssues`, `applyTextRules` (v12 metin kuralları) hâlâ jobs.ts içinde ama `text_rules` hep boş olduğu için etkisiz. v12'nin ayar paketi formatları v13 migration'ında silindi; v9 tür örnekleri formatlara taşındı.

---

## 9. Güvenlik

- Sayfalarda oturum sunucu layout'unda, API'de `route()` içinde (`requireUser`) doğrulanır; yalnızca `{ auth: false }` verilen uçlar (giriş, çıkış, kurulum) ve `/api/health` açıktır.
- API anahtarları şifrelidir ve istemciye gönderilmez (`providerView.ts` maskeler).
- **SSRF koruması (`productImport.ts`):** özel IP aralıkları engellenir, yönlendirmeler elle tek tek doğrulanır, boyut ve süre sınırı vardır. Karakter kümesi algılanır (windows-1254 dahil).
- Dosya sunumu yalnızca `DATA_DIR/uploads` ve `outputs` altıyla sınırlıdır (path traversal engellenir).
- Yedek ve geri yükleme: veritabanı ve dosyalar ZIP olarak alınır; uçlar oturum ister.

---

## 10. Arayüz düzeni (İçerik Üret sayfası, yukarıdan aşağıya)

1. İşletme + model profili
2. **Format** kutusu: işletmenin formatları küçük resim olarak ([Formatsız] + formatlar)
3. **Ürün görselleri** (kütüphane seçici, linkten ekleme)
4. **Manken** kutusu (seçim, poz, kadraj, ifade, bakış)
5. **Ürün ve kombin** kutusu (ürün tipi; kumaşta "Kalıp" / "Diğer ▾" çekmece; kalıp seçici ve "varsayılan yap"; kombinin geri kalanı; uyarılar)
6. Ayarlar: içerik türü, boyut, kompozisyon, seri sayısı, metin modu ve konumu, logo, iletişim, **Grafik öğeler** (açılır çekmece) – format seçiliyse "Ayarlar ▾" çekmecesine katlanır – ardından not ve kayıtlı notlar
7. **Plan** kutusu (en altta): yeni plan ya da arşivden plan, "planı görmeden üret" seçeneği, **Üret** düğmesi, "işletme varsayılanı yap"
8. Sağ sütun: Sonuç (`JobResult`), yoklamayla güncellenir

Sol menü: İçerik Üret, Arşiv, İşletmeler, Mankenler, Kalıplar. **En altta** ayrı olarak Veriler, Ayarlar ve Çıkış.

---

## 11. Geliştirme ve test

```bash
npm ci
npm run dev                      # geliştirme
npx tsc --noEmit                 # tip kontrolü (her değişiklikten sonra)
npm run build                    # üretim derlemesi (.next/standalone)
# standalone çalıştırma:
cp -r .next/static .next/standalone/.next/static && cp -r fonts .next/standalone/
cd .next/standalone && DATA_DIR=/tmp/iu PORT=4300 node server.js
```

**Sahte yapay zekâ sunucusu:** `node test/mock-openrouter.mjs` (port 4010).
- Ayarlar'da sağlayıcı olarak base URL `http://localhost:4010` tanımlanır, anahtar `sk-test-123` (Google için `g-key`).
- Gelen istekleri `GET /__log` (Bearer `sk-test-123`) gösterir. Görsel istemlerini doğrulamak için bu kullanılır.
- Sistem istemindeki anahtar kelimelere göre sahte yanıt döner: "kalite kontrol", "FORMATI olarak" (format analizi), "modelist" ve diğerleri. QC'de "format örneği" geçen ilk istek bir "DÜZEN:" sorunu, tam tasarımda ilk istek bir "YAZI:" sorunu döndürür; "TAM TASARIM" ya da "YAZI PANELİ" geçen plan isteğine `items` eklenir; "A/B testi" sistem istemine 3 başlık varyantı döner (sıkı format otomatik yeniden üretim testi için; sunucu yeniden başlayınca sıfırlanır). Yeni bir analiz eklendiğinde sahte sunucuya da karşılığı eklenir.
- Sahte mağaza sayfaları: `/shop/urun` (JSON-LD), `/shop/og`, `/shop/blocked` (403), `/shop/redirect`, `/shop/img.jpg`.

**Her sürümde yapılan kontroller:**
- Bir önceki sürümün verisiyle açılıp migration'ın sorunsuz geçmesi
- Sıfırdan kurulumun çalışması
- Sahte API ile uçtan uca üretim ve istem satırlarının kontrolü
- Playwright ekran görüntüsü

**Teslim:** ZIP olarak verilir. Hariç tutulanlar: `node_modules`, `.next`, `data`, `next-env.d.ts`, `*.tsbuildinfo`.

---

## 12. Yeni özellik eklerken kontrol listesi

1. Kapsamı kullanıcıyla netleştir (kullanıcı önce plan görüp onay vermeyi tercih ediyor).
2. Yeni sürüm için klasörü kopyala (`icerik-uretim-vN`). Sürüm numarasını Sidebar, `package.json`, README ve KURULUM içinde güncelle.
3. Şema değişikliği varsa migration ekle, ardından `repo.ts` ve `components/types.ts` tiplerini güncelle.
4. Seçenek ve etiketleri `content.ts` içine koy: Türkçe `label` + İngilizce `en` istem.
5. Token etkisini düşün:
   - Analizi bir kez yap ve metin olarak sakla.
   - Görsel gönderimini sınırla.
   - Sistem tarafından basılabilecek öğeleri yapay zekâya çizdirme.
6. Yapay zekâ çağrısı ekliyorsan `tag.kind` ver, `DataView` etiketini ve sahte sunucu yanıtını ekle.
7. Dosya silen her kodda `fileInUse` kullan.
8. `tsc`, build, sahte uçtan uca test, eski veriyle migration ve ekran görüntüsü kontrollerini yap.
9. README'ye "vN'de neler değişti?" bölümünü ekle (Türkçe, kullanıcı diliyle).

---

## 13. Bilinen sınırlar ve fikirler

- Kimlik tutarlılığı (manken) ve kumaş deseninin kıyafete aktarımı, görsel modelinin kalitesine bağlıdır. QC sorunları yakalar ama düzeltmez.
- Docker imajı geliştirme ortamında derlenmemiştir; standalone derleme ile test edilmiştir. İlk Coolify dağıtımında log'lar kontrol edilmeli.
- Tek kullanıcılıdır. Çok kullanıcı gerekirse `users`/`sessions` tabloları hazırdır ancak yetkilendirme yoktur.
- Olası sonraki adımlar: yayın takvimi ya da Meta'ya doğrudan paylaşım, kalıp ve manken etiketleme/arama, yedeklerin harici bir depoya (S3 vb.) gönderilmesi.
