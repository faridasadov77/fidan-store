/**
 * FİDAN STORE — kataloq məlumatları
 * ─────────────────────────────────────────────────────────────
 * Bütün məhsullar, kateqoriyalar, bannerlər və mağaza məlumatı
 * yalnız bu fayldan idarə olunur. Saytın qalan hissəsinə toxunmadan
 * buradakı məlumatları doldurub-əvəz edə bilərsiniz.
 *
 * MƏHSUL ƏLAVƏ ETMƏK:
 *   products massivinə yeni obyekt əlavə edin. Nümunə:
 *
 *   {
 *     id: "qulaqliq-01",              // unikal ID (fayl adı kimi: kiçik hərf, rəqəm, -)
 *     name: "Məhsulun adı",
 *     category: "kateqoriya-id",       // categories içindəki id-lərdən biri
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
     * Kateqoriyalar — sıra buradakı ardıcıllıqla göstərilir.
     * icon: inline SVG (24×24 viewBox).
     */
    categories: [
      {
        id: 'geyim',
        name: 'Geyim',
        description: 'Gündəlik və mövsümi geyimlər',
        icon: '<path d="M8 4l-4 3 2.2 3L8 8.8V20h8V8.8l1.8 1.2L20 7l-4-3a4 4 0 0 1-8 0z"/>',
      },
      {
        id: 'aksesuarlar',
        name: 'Aksesuarlar',
        description: 'Çanta, saat, eynək və s.',
        icon: '<circle cx="12" cy="14" r="5.5"/><path d="M9 9l2-5h2l2 5M12 9v3"/><path d="M12 16.5v.01"/>',
      },
      {
        id: 'ev',
        name: 'Ev və Mətbəx',
        description: 'Eviniz üçün faydalı əşyalar',
        icon: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-4h4v4"/>',
      },
      {
        id: 'elektronika',
        name: 'Elektronika',
        description: 'Qadcetlər və aksesuarlar',
        icon: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
      },
      {
        id: 'gozellik',
        name: 'Gözəllik və Baxım',
        description: 'Şəxsi qulluq məhsulları',
        icon: '<path d="M12 3c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C7 9.5 9 7 12 3z"/><path d="M9.5 13.5a2.6 2.6 0 0 0 2 2.5"/>',
      },
      {
        id: 'usaq',
        name: 'Uşaq',
        description: 'Uşaqlar üçün hər şey',
        icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5"/><path d="M9.5 7.5h.01M14.5 7.5h.01"/>',
      },
      {
        id: 'idman',
        name: 'İdman və Hobbi',
        description: 'Aktiv həyat və hobbi üçün',
        icon: '<circle cx="12" cy="12" r="8.5"/><path d="M4.5 9.5c3 1.5 4 4 3.5 7M19.5 9.5c-3 1.5-4 4-3.5 7M3.8 13.5h16.4"/>',
      },
    ],

    /**
     * MƏHSULLAR — yeni məhsulları yuxarıdakı nümunəyə əsasən əlavə edin.
     */
    products: [
      {
        id: 'kodak-pixpro-fz55',
        name: 'Kodak Pixpro Fz55',
        category: 'elektronika',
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
