/**
 * FİDAN STORE — kataloq məlumatları
 * ─────────────────────────────────────────────────────────────
 * Bütün məhsullar, bannerlər və mağaza məlumatı
 * yalnız bu fayldan idarə olunur. Saytın qalan hissəsinə toxunmadan
 * buradakı məlumatları doldurub-əvəz edə bilərsiniz.
 *
 * MƏHSUL ƏLAVƏ ETMƏK:
 *   products massivinə yeni obyekt əlavə edin. Nümunə:
 *
 *   {
 *     id: "qulaqliq-01",              // unikal ID (fayl adı kimi: kiçik hərf, rəqəm, -)
 *     name: "Məhsulun adı",
 *     price: 49.90,                    // qiymət (ədəd). "Qiymət yoxdur" → null
 *     oldPrice: 69.90,                 // köhnə qiymət (endirim nişanı üçün). Lazım deyilsə → null
 *     image: "assets/images/products/qulaqliq-01.jpg", // və ya bir neçə şəkil massivi
 *     short: "Kartda görünən qısa təsvir.",
 *     description: "Məhsul səhifəsindəki ətraflı təsvir.",
 *     specs: [                         // xüsusiyyətlər cədvəli (istəyə bağlı)
 *       { label: "Rəng", value: "Qara" },
 *       { label: "Material", value: "Paslanmayan polad" }
 *     ],
 *     badge: "Yeni",                   // kartda kiçik nişan (istəyə bağlı)
 *     inStock: true,                   // stokda var / yox
 *     featured: false,                 // ana səhifədə "Seçilmişlər"də göstərilsin?
 *     createdAt: "2026-01-10"          // sıralama üçün tarix (istəyə bağlı)
 *   }
 *
 * ŞƏKİL YERLƏŞDİRMƏK:
 *   Şəkilləri assets/images/products/ qovluğuna qoyun və məhsulun
 *   image sahəsində yolunu göstərin. Bir neçə şəkil üçün massiv yazın:
 *   image: ["assets/images/products/a-1.jpg", "assets/images/products/a-2.jpg"]
 *   (İlk şəkil əsas şəkil sayılır.)
 *
 * Şəkil və ya ad boş qalarsa, sayt avtomatik olaraq səliqəli
 * yer tutucu (placeholder) göstərir — heç nə pozulmur.
 */
(function (global) {
  'use strict';

  const catalog = {
    /** Mağaza məlumatı */
    store: {
      name: 'Fidan Store',
      tagline: 'Müxtəlif məhsullar, bir ünvanda',
      description:
        'Fidan Store — gündəlik həyatınıza dəyər qatan müxtəlif məhsullar toplusu. Kataloqda rahat gəzin, bəyəndiyinizi seçin.',
      currency: '₼',
      locale: 'az-AZ',
      phone: '',
      email: '',
      address: '',
      instagram: '',
      whatsapp: '', // məs. "994501234567" — doldurulanda sifariş düyməsi WhatsApp-a yönləndirir
      workingHours: '',
      shippingNote: 'Çatdırılma şərtləri barədə əlaqə saxlayın',
      /** Banner mətni (boş buraxsanız standart mətn göstərilir) */
      banner: {
        title: 'Yeni kolleksiya yoldadır',
        text: 'Kataloq tədricən doldurulur. İlk məhsulları görmək üçün bir az aşağıdırın.',
      },
    },

    /**
     * MƏHSULLAR — yeni məhsulları yuxarıdakı nümunəyə əsasən əlavə edin.
     */
    products: [
      {
        id: 'kodak-pixpro-fz55',
        name: 'Kodak Pixpro Fz55',
        price: 450,
        oldPrice: null,
        image: 'assets/images/products/kodak-pixpro-fz55.jpg',
        short: 'Çəhrayı rəngdə Kodak Pixpro Fz55 rəqəmsal fotoaparat.',
        description: 'Kodak Pixpro Fz55 rəqəmsal fotoaparat. Çəhrayı rəngdə.',
        specs: [
          { label: 'Brend', value: 'Kodak' },
          { label: 'Model', value: 'Pixpro Fz55' },
          { label: 'Rəng', value: 'Çəhrayı' },
        ],
        inStock: true,
        featured: true,
        createdAt: '2026-12-15',
      },
    ],
  };

  // Brauzer və Node (test/SSR) mühitləri üçün ixrac
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = catalog;
  } else {
    global.FIDAN_CATALOG = catalog;
  }
})(typeof window !== 'undefined' ? window : globalThis);
