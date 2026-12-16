# Fidan Store — Məhsul Kataloqu

Müxtəlif məhsullar üçün çoxsəhifəsiz (tək səhifəli) kataloq saytı.
Kataloq hazırda **Kodak Pixpro Fz55** məhsulunu ehtiva edir; yeni məlumatlar
əlavə olunduqca avtomatik yenilənir, məhsul olmadıqda isə səliqəli boş vəziyyət göstərilir.
Brauzer üçün nəzərdə tutulub, telefon, planşet və kompüterdə eyni rahatlıqla işləyir.

## Xüsusiyyətlər

- **Kateqoriyalar** — 7 hazır bölmə (Geyim, Aksesuarlar, Ev və Mətbəx, Elektronika,
  Gözəllik və Baxım, Uşaq, İdman və Hobbi); adları `data/catalog.js`-dən dəyişmək olar
- **Kataloq** — məhsul kartları, kateqoriya filtri (çiplər), axtarış (Azərbaycan
  hərfləri daxil), sıralama (yenilik, qiymət, əlifba)
- **Məhsul pəncərəsi** — şəkil qalereyası, endirim hesablanması, xüsusiyyətlər cədvəli,
  stok vəziyyəti, "Paylaş" və WhatsApp ilə sifariş düyməsi
- **Boş vəziyyətlər** — kataloq boşdursa, kateqoriya boşdursa və ya axtarış nəticə
  vermirsə, izahlı mesaj göstərilir
- **Mobil uyğun** — mobil naviqasiya zolağı, toxunuş üçün optimallaşdırılmış
  ölçülər, məhsul pəncərəsi telefonda alt vərəq (bottom sheet) kimi açılır
- **Açıq / tünd mövzu** — sistem seçiminə uyğunlaşır, düymə ilə dəyişmək olar
- **Sürətli və asılılıqsız** — saf HTML/CSS/JS, şriftlər lokal saxlanılır (internetsiz də açılır)
- **Paylaşıla bilən linklər** — `?kateqoriya=ev&q=çay&sira=price-asc&mehsul=ketan-koynek`
- **Əlçatanlıq** — semantik struktur, klaviatura ilə idarə, `aria` atributları, `Esc` ilə bağlanma

## İşə salma

Sayt statikdir — istənilən hostinqdə (GitHub Pages, Netlify, Vercel, sadə hosting) açılır.

Lokal baxmaq üçün:

```bash
npm run dev        # http://localhost:8080
```

və ya `dist/index.html` faylını birbaşa brauzerdə açın (`dist/index.html` tək-fayl / offline rejimdə tam işləyir: CSS, şriftlər, ikon, ehtiyat JS/kataloq və məhsul şəkillərinin data-URI nüsxələri daxilinə yerləşdirilib; HTTP-də verilən `index.html` isə kiçik shell-dir və CSS, kataloq və tətbiq kodunu cache edilə bilən xarici fayllardan yükləyir. Məhsul şəkilləri `loading="lazy"` ilə gəlir və base64 kimi HTML-ə daxil edilmir).
Port dəyişmək üçün: `PORT=4000 npm run dev`.

`data/catalog.js`, `assets/css/styles.css`, `assets/js/app.js`, şriftlər, favicon və ya məhsul şəkilləri dəyişəndə HTTP shell-i və tək-fayl `dist/index.html` ehtiyatlarını yeniləmək üçün:

```bash
npm run build
```

## Məhsul əlavə etmək

Bütün məlumat tək fayldadır: **`data/catalog.js`**. Saytın qalan hissəsinə toxunmaq lazım deyil.

```js
products: [
  {
    id: "ketan-koynek",                 // unikal ID (kiçik hərf, rəqəm, -)
    name: "Kətan köynək",
    category: "geyim",                  // categories içindəki id
    price: 45.5,                        // ₼ ilə; qiymət yoxdursa → null ("Qiymət sorğu ilə")
    oldPrice: 65,                       // köhnə qiymət (endirim nişanı üçün) və ya null
    image: "assets/images/products/ketan-koynek.jpg",
    // bir neçə şəkil: [".../1.jpg", ".../2.jpg"] — ilk şəkil əsas sayılır
    short: "Yay üçün yüngül kətan köynək",
    description: "Ətraflı təsvir...",
    specs: [                            // istəyə bağlı
      { label: "Rəng", value: "Ağ" },
      { label: "Material", value: "100% kətan" },
    ],
    badge: "Yeni",                      // istəyə bağlı kiçik nişan
    inStock: true,                      // false → "Stokda yoxdur"
    featured: true,                     // ana səhifədə "Seçilmişlər"də göstər
    createdAt: "2026-11-01",            // "Ən yenilər" sıralaması üçün
  },
]
```

Faylın yuxarı hissəsində hər sahə üçün izahlı nümunə var.

### Şəkillər

- Şəkilləri `assets/images/products/` qovluğuna qoyun və `image` sahəsində yolunu göstərin.
- Tövsiyə olunan ölçü budcəsi: **ən çox 1000 px** (uzun tərəf) və **~150 KB** fayl ölçüsü; kvadrat (1:1) və ya portret/landşaft ola bilər. `.jpg` / `.webp` istifadə edin.
- Fayl adında yalnız latın hərfləri, rəqəm və `-` istifadə edin (məs. `qulaqliq-01.jpg`).
- Böyük və ya ölçülü şəkillər `npm run build` zamanı **XƏBƏRDARLIQ** verir (`--strict` ilə xəta kimi dayandırılır). Şəkli kiçildib sıxışdırmaq tövsiyə olunur.
- Şəkil əlavə olunmayıbsa, sayt avtomatik səliqəli yer tutucu göstərir. `npm run build` ilə yaradılan `dist/index.html` yerli məhsul şəkillərinin data-URI ehtiyat nüsxəsini daşıyır (offline / `file://` üçün); əsas `index.html` isə şəkilləri xarici fayllardan lazy yükləyir və base64 kodlamır.

### Mağaza məlumatları

`data/catalog.js` → `store` bölməsi:

| Sahə | Təyinat |
|---|---|
| `name`, `tagline`, `description` | Başlıq, şüar və təsvir |
| `phone`, `email`, `address`, `workingHours` | Footer-də əlaqə məlumatları (boş olarsa göstərilmir) |
| `instagram` | `@istifadeci` və ya tam link |
| `whatsapp` | `994501234567` formatında — doldurulanda məhsul pəncərəsində "WhatsApp ilə sifariş" düyməsi peyda olur |
| `shippingNote` | "Çatdırılma" kartındakı mətn |
| `banner` | Ana səhifədəki reklam zolağının başlığı və mətni |
| `currency`, `locale` | Valyuta simvolu və ədəd formatı |

### Kateqoriyaları dəyişmək

`categories` massivində hər bölmənin `id`, `name`, `description` və `icon` (24×24 SVG)
sahələri var. Yeni kateqoriya əlavə etmək və ya adını dəyişmək kifayətdir —
kartlar, filtrlər və footer avtomatik yenilənir. Məhsulun `category` sahəsi
müvafiq kateqoriyanın `id`-si ilə eyni olmalıdır.

## Layihə strukturu

```
index.html              Səhifə (semantik struktura, bütün bölmələr)
assets/
  css/styles.css        Dizayn sistemi, komponentlər, responsiv qaydalar
  js/app.js             Tətbiq məntiqi (render, filtr, axtarış, pəncərə, mövzu)
  images/products/      Məhsul şəkilləri
  fonts/                Sora + Plus Jakarta Sans (OFL, lokal woff2)
  favicon.svg           Sayt ikonu
data/catalog.js         BÜTÜN MƏLUMAT: mağaza, kateqoriyalar, məhsullar
scripts/build.mjs      `index.html` (HTTP üçün, şəkilsiz) və `dist/index.html` (tək-fayl/offline, şəkil ehtiyatları ilə) hazırlayır; məhsul şəkli ölçü budcəsini yoxlayır
scripts/serve.mjs       Sadə statik server (asılılıq tələb etmir)
tests/run.mjs           Avtomatik testlər (jsdom)
```

## Testlər

```bash
npm install
npm test
```

Testlər real kataloq, boş kataloq və dolu nümunə kataloqla render, filtr, axtarış,
sıralama, pəncərə, XSS təhlükəsizliyi, URL sinxronizasiyası və s.-ni yoxlayır.

## Qeydlər

- Saytın adı (**Fidan Store**) və şüarı `data/catalog.js` → `store` bölməsində dəyişdirilir.
- Brauzer dəstəyi: müasir Chrome, Safari, Firefox, Edge (və iOS/Android brauzerləri).
- JavaScript söndürülübsə, kataloq yerinə xəbərdarlıq mesajı göstərilir.
