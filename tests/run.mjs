#!/usr/bin/env node
/**
 * FİDAN STORE — avtomatik testlər (jsdom)
 * İstifadə:  npm test
 *
 * Testlər real index.html + data/catalog.js + assets/js/app.js fayllarını
 * jsdom mühitində işə salır və davranışı yoxlayır.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const standalonePath = path.join(ROOT, 'dist', 'index.html');
// `node tests/run.mjs` də təmiz klonda standalone sınağını işlədə bilsin.
if (!fs.existsSync(standalonePath)) {
  const { execFileSync } = await import('node:child_process');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], { stdio: 'inherit' });
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// Tək-fayl/offline artifact — şəkil ehtiyatları yalnız burada olur (served index.html-də yox).
let standaloneHtml;
try {
  standaloneHtml = fs.readFileSync(standalonePath, 'utf8');
} catch {
  standaloneHtml = null;
}
const appSrc = fs.readFileSync(path.join(ROOT, 'assets/js/app.js'), 'utf8');
const catalogPath = require.resolve(path.join(ROOT, 'data/catalog.js'));

const results = [];
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log('  ✓ ' + name);
  } catch (err) {
    failed++;
    results.push({ name, ok: false, err });
    console.log('  ✗ ' + name);
    console.log('    ' + String(err && err.message ? err.message : err).split('\n').join('\n    '));
  }
}

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const waitSearch = () => flush(220);

/**
 * Yeni, təmiz səhifə qurur və init tamamlanmasını gözləyir.
 *  - mockCatalog verilməzsə → real kataloq
 *  - mockCatalog verilsə → göstərilən test kataloqu (boş və ya dolu)
 */
async function boot({ mockCatalog: mock = null, url = 'http://localhost/index.html' } = {}) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  const { document } = window;

  // Deterministik testlər üçün: hərəkət azaldılması aktiv, sistem mövzusu açıq
  window.matchMedia = (query) => ({
    matches: /prefers-reduced-motion/.test(query),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  });

  if (mock) {
    window.FIDAN_CATALOG = mock;
  } else {
    delete require.cache[catalogPath];
    const realCatalog = require(catalogPath);
    // Dərin kopya ki, testlər orijinal faylı dəyişməsin
    window.FIDAN_CATALOG = JSON.parse(JSON.stringify(realCatalog));
  }

  window.eval(appSrc);
  if (document.readyState !== 'complete') {
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
  }
  await flush();
  return { window, document };
}

/* ─────────── Test kataloqu ─────────── */
const mockCatalog = {
  store: {
    name: 'Test Mağaza',
    tagline: 'Test şüarı',
    description: 'Test təsviri',
    currency: '₼',
    locale: 'az-AZ',
    phone: '+994 50 123 45 67',
    email: 'salam@test.az',
    address: 'Bakı, Azərbaycan',
    instagram: '@testmagaza',
    whatsapp: '994501234567',
    shippingNote: 'Bakı üzrə pulsuz çatdırılma',
    banner: { title: 'Test banner', text: 'Test banner mətni' },
  },
  categories: [
    { id: 'geyim', name: 'Geyim', description: 'Geyimlər', icon: '<circle cx="12" cy="12" r="4"/>' },
    { id: 'ev', name: 'Ev', description: 'Ev əşyaları', icon: '<rect x="5" y="5" width="14" height="14"/>' },
    { id: 'bos', name: 'Boş Bölmə', icon: '' },
  ],
  products: [
    {
      id: 'p1',
      name: 'Kətan köynək',
      category: 'geyim',
      price: 45.5,
      oldPrice: 65,
      image: 'assets/images/products/p1.jpg',
      short: 'Yay üçün kətan köynək',
      description: 'Ətraflı təsvir: <script>alert("xss")</script> təhlükəsiz göstərilməlidir',
      specs: [
        { label: 'Rəng', value: 'Ağ' },
        { label: 'Ölçü', value: 'M, L, XL' },
      ],
      badge: 'Yeni',
      inStock: true,
      featured: true,
      createdAt: '2026-03-01',
    },
    {
      id: 'p2',
      name: 'Çay dəsti',
      category: 'ev',
      price: 120,
      oldPrice: null,
      image: ['assets/images/products/p2-1.jpg', 'assets/images/products/p2-2.jpg'],
      short: 'Porselen çay dəsti',
      description: '6 nəfərlik',
      inStock: true,
      featured: false,
      createdAt: '2026-02-01',
    },
    {
      id: 'p3',
      name: 'Masa lampası',
      category: 'ev',
      price: 30,
      image: '',
      short: 'İşıqlı masa lampası',
      description: 'LED lampa',
      inStock: false,
      featured: false,
      createdAt: '2026-04-01',
    },
    {
      id: 'p4',
      name: '',
      category: 'geyim',
      price: null,
      image: null,
      short: 'Adsız məhsul',
      inStock: true,
      createdAt: '2026-01-01',
    },
  ],
};

const emptyCatalog = { ...require(catalogPath), products: [] };

/** Qiymət mətnindən görünməz boşluqları adi boşluğa çevirir */
const norm = (s) => String(s).replace(/\u00A0/g, ' ').trim();

console.log('\nFİDAN STORE kataloq testləri\n');

/* ─────────── 1. Real və boş kataloq ─────────── */
await test('Real kataloq faylı düzgün yüklənir və strukturu gözləniləndir', () => {
  const cat = require(catalogPath);
  assert.ok(cat.store && typeof cat.store.name === 'string' && cat.store.name.length > 0);
  assert.ok(Array.isArray(cat.categories));
  assert.ok(Array.isArray(cat.products));
  const categoryIds = cat.categories.map((c) => c.id);
  assert.equal(new Set(categoryIds).size, categoryIds.length, 'Kateqoriya ID-ləri unikal olmalıdır');
  assert.equal(new Set(cat.products.map((p) => p.id)).size, cat.products.length, 'Məhsul ID-ləri unikal olmalıdır');
  cat.categories.forEach((c) => assert.ok(c.name && c.name.trim(), 'Kateqoriyanın adı olmalıdır'));
  cat.products.forEach((p) => {
    assert.ok(p.id != null && String(p.id).trim(), 'Məhsul ID-si olmalıdır');
    assert.ok(categoryIds.includes(p.category), `Məhsul ${p.id} mövcud kateqoriyaya aid olmalıdır`);
    const rawImages = Array.isArray(p.image) ? p.image : (p.image ? [p.image] : []);
    rawImages.forEach((raw) => {
      const src = typeof raw === 'string' ? raw : raw && raw.src;
      if (src && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) {
        assert.ok(fs.existsSync(path.join(ROOT, decodeURIComponent(src.split(/[?#]/, 1)[0]))), `Şəkil tapılmadı: ${src}`);
      }
    });
  });
});

await test('Real kataloq məhsulu kartda və dialoqda katalog məlumatları ilə görünür', async () => {
  const cat = require(catalogPath);
  const product = cat.products.find((p) => {
    const src = typeof p.image === 'string' ? p.image : Array.isArray(p.image) ? p.image[0] : p.image && p.image.src;
    return src;
  });
  assert.ok(product, 'Görünən məhsul üçün katalogda şəkil olmalıdır');
  const src = typeof product.image === 'string' ? product.image : Array.isArray(product.image) ? product.image[0] : product.image.src;
  const { window, document } = await boot();
  const card = document.querySelector(`#productGrid [data-product-id="${product.id}"]`);
  assert.ok(card);
  assert.equal(card.querySelector('.card-title').textContent.trim(), product.name);
  assert.equal(card.querySelector('img').getAttribute('src'), src);
  assert.equal(document.querySelector('#emptyState').hidden, true);
  card.querySelector('[data-open-product]').click();
  assert.equal(document.querySelector('#dialogBody .detail-title').textContent.trim(), product.name);
  assert.equal(document.querySelector('#dialogBody [data-gallery-main]').getAttribute('src'), src);
  assert.equal(new URLSearchParams(window.location.search).get('mehsul'), String(product.id));
});

await test('Boş kataloqda: kart yoxdur, izahlı boş vəziyyət göstərilir', async () => {
  const { window, document } = await boot({ mockCatalog: emptyCatalog });
  assert.equal(window.FIDAN_CATALOG.products.length, 0);
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 0);
  const empty = document.querySelector('#emptyState');
  assert.equal(empty.hidden, false, 'Boş vəziyyət görünməlidir');
  assert.match(document.querySelector('#emptyTitle').textContent, /boşdur/i);
  assert.equal(document.querySelector('#resetFiltersEmpty').hidden, true, 'Sıfırlama düyməsi görünməməlidir');
  assert.equal(document.querySelector('#productGrid').hidden, true);
});

await test('Boş kataloqda kateqoriya kartları və çiplər 0 məhsulla göstərilir', async () => {
  const { document } = await boot({ mockCatalog: emptyCatalog });
  const cards = document.querySelectorAll('#categoryGrid .category-card');
  assert.ok(cards.length >= 4, 'Kateqoriya kartları render olunmalıdır');
  cards.forEach((c) => {
    assert.match(c.querySelector('.category-count').textContent, /^0 məhsul$/);
  });
  const chips = document.querySelectorAll('#filterChips .chip');
  assert.equal(chips.length, cards.length + 1, '"Hamısı" çipi + bütün kateqoriyalar');
  assert.match(chips[0].textContent, /Hamısı/);
  assert.match(chips[0].querySelector('.chip-count').textContent, /^0$/);
  assert.equal(document.querySelector('#featured').hidden, true, 'Seçilmişlər bölməsi gizli olmalıdır');
  assert.match(document.querySelector('#resultCount').textContent, /Hələ məhsul əlavə olunmayıb/);
});

/* ─────────── 2. Dolu kataloqla render ─────────── */
await test('Məhsul kartları düzgün render olunur (ad, qiymət, endirim, yer tutucu)', async () => {
  const { document } = await boot({ mockCatalog });
  const cards = document.querySelectorAll('#productGrid .product-card');
  assert.equal(cards.length, 4);

  const p1 = cards[0];
  assert.equal(p1.querySelector('.card-title').textContent.trim(), 'Kətan köynək');
  assert.equal(p1.querySelector('.card-cat').textContent.trim(), 'Geyim');
  assert.equal(norm(p1.querySelector('.card-price:not(.is-old)').textContent), '45,5 ₼');
  assert.equal(norm(p1.querySelector('.card-price.is-old').textContent), '65 ₼');
  assert.equal(p1.querySelector('.badge-sale').textContent.trim(), '-30%');
  assert.equal(p1.querySelector('img').getAttribute('src'), 'assets/images/products/p1.jpg');

  // p3: şəkil yoxdur, stokda yoxdur
  const p3 = document.querySelector('[data-product-id="p3"]');
  assert.ok(p3.querySelector('.ph'), 'Şəkil olmayanda yer tutucu göstərilməlidir');
  assert.equal(p3.querySelector('.badge-out').textContent.trim(), 'Stokda yoxdur');
  assert.ok(p3.querySelector('.card-media').classList.contains('is-out'));

  // p4: adsız, qiymətsiz
  const p4 = document.querySelector('[data-product-id="p4"]');
  assert.equal(p4.querySelector('.card-title').textContent.trim(), 'Məhsul 4');
  assert.match(p4.querySelector('.card-price').textContent, /Qiymət sorğu ilə/);

  // XSS: məhsul mətnləri HTML kimi icra olunmamalıdır
  assert.equal(document.querySelectorAll('#productGrid script').length, 0);
  assert.equal(document.querySelector('#resultCount').textContent, '4 məhsul');
});

await test('Hero statistikası və mağaza məlumatı doldurulur', async () => {
  const { document } = await boot({ mockCatalog });
  assert.equal(document.querySelector('[data-stat="products"]').textContent, '4');
  assert.equal(document.querySelector('[data-stat="categories"]').textContent, '3');
  assert.equal(document.querySelector('[data-stat="inStock"]').textContent, '3');
  assert.equal(document.querySelector('.brand-name').textContent, 'Test Mağaza');
  assert.equal(document.querySelector('[data-store-tagline]').textContent, 'Test şüarı');
  assert.equal(document.querySelector('[data-banner-title]').textContent, 'Test banner');
  assert.equal(document.querySelector('[data-banner-text]').textContent, 'Test banner mətni');
  assert.equal(document.querySelector('[data-shipping-note]').textContent, 'Bakı üzrə pulsuz çatdırılma');
  assert.match(document.title, /Test Mağaza/);
});

await test('Əlaqə məlumatları footer-də göstərilir və düzgün linklərə malikdir', async () => {
  const { document } = await boot({ mockCatalog });
  const phoneLi = document.querySelector('[data-contact="phone"]');
  assert.equal(phoneLi.hidden, false);
  assert.equal(phoneLi.querySelector('a').getAttribute('href'), 'tel:+994501234567');
  const emailLi = document.querySelector('[data-contact="email"]');
  assert.equal(emailLi.hidden, false);
  assert.equal(emailLi.querySelector('a').getAttribute('href'), 'mailto:salam@test.az');
  const igLi = document.querySelector('[data-contact="instagram"]');
  assert.equal(igLi.hidden, false);
  assert.equal(igLi.querySelector('a').getAttribute('href'), 'https://instagram.com/testmagaza');
  assert.equal(document.querySelector('[data-contact="address"]').hidden, false);
  assert.equal(document.querySelector('[data-contact-empty]').hidden, true);
});

await test('Boş əlaqə məlumatlarında "tezliklə" qeydi görünür', async () => {
  const { document } = await boot();
  const emptyNote = document.querySelector('[data-contact-empty]');
  assert.equal(document.querySelector('[data-contact="phone"]').hidden, true);
  ['email', 'address', 'workingHours', 'instagram'].forEach((k) => {
    assert.equal(document.querySelector('[data-contact="' + k + '"]').hidden, true);
  });
  assert.equal(emptyNote.hidden, false);
});

await test('Seçilmişlər bölməsi yalnız featured məhsulları göstərir', async () => {
  const { document } = await boot({ mockCatalog });
  const section = document.querySelector('#featured');
  assert.equal(section.hidden, false);
  const cards = section.querySelectorAll('.product-card');
  assert.equal(cards.length, 1);
  assert.equal(cards[0].querySelector('.card-title').textContent.trim(), 'Kətan köynək');
});

/* ─────────── 3. Filtr, axtarış, sıralama ─────────── */
await test('Kateqoriya filtri işləyir (kart, çip və URL sinxronu)', async () => {
  const { window, document } = await boot({ mockCatalog });
  document.querySelector('#categoryGrid [data-category="ev"]').click();
  assert.equal(window.FidanApp.state.category, 'ev');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 2);
  assert.equal(document.querySelector('#categoryGrid [data-category="ev"]').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelector('#filterChips [data-chip="ev"]').getAttribute('aria-pressed'), 'true');
  assert.match(window.location.search, /kateqoriya=ev/);
  assert.match(document.querySelector('#resultCount').textContent, /Ev.*2 məhsul/);
  // eyni kateqoriyaya yenidən klik → bütün kataloq
  document.querySelector('#categoryGrid [data-category="ev"]').click();
  assert.equal(window.FidanApp.state.category, 'all');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 4);
  assert.doesNotMatch(window.location.search, /kateqoriya=/);
});

await test('Kateqoriya kartındakı say açar filtrdən asılı olmayaraq sabit qalır', async () => {
  const { document } = await boot({ mockCatalog });
  const countOf = (id) => document.querySelector('#filterChips [data-chip="' + id + '"] .chip-count').textContent;
  assert.equal(countOf('geyim'), '2');
  assert.equal(countOf('ev'), '2');
  document.querySelector('#filterChips [data-chip="ev"]').click();
  assert.equal(countOf('geyim'), '2');
  assert.equal(countOf('ev'), '2');
});

await test('Boş kateqoriyada izahlı boş vəziyyət və sıfırlama düyməsi göstərilir', async () => {
  const { window, document } = await boot({ mockCatalog });
  document.querySelector('#filterChips [data-chip="bos"]').click();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 0);
  assert.equal(document.querySelector('#emptyState').hidden, false);
  assert.match(document.querySelector('#emptyTitle').textContent, /boşdur/i);
  assert.match(document.querySelector('#emptyText').textContent, /Boş Bölmə/);
  assert.equal(document.querySelector('#resetFiltersEmpty').hidden, false);
  document.querySelector('#resetFiltersEmpty').click();
  assert.equal(window.FidanApp.state.category, 'all');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 4);
  assert.equal(document.querySelector('#emptyState').hidden, true);
});

await test('Axtarış (Azərbaycan hərfləri ilə) məhsulları süzgəcdən keçirir', async () => {
  const { window, document } = await boot({ mockCatalog });
  const input = document.querySelector('#searchInput');
  input.value = 'çay';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(window.FidanApp.state.query, 'çay');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  assert.equal(document.querySelector('#productGrid .card-title').textContent.trim(), 'Çay dəsti');
  assert.equal(document.querySelector('#searchClear').hidden, false);
  assert.match(decodeURIComponent(window.location.search), /q=çay/);

  // nəticə yoxdursa
  input.value = 'olmayan-şey';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 0);
  assert.match(document.querySelector('#emptyTitle').textContent, /tapılmadı/i);
  assert.equal(document.querySelector('#resetFiltersEmpty').hidden, false);

  // təmizlə
  document.querySelector('#searchClear').click();
  assert.equal(window.FidanApp.state.query, '');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 4);
  assert.equal(document.querySelector('#searchClear').hidden, true);
});

await test('Axtarış kateqoriya adı və xüsusiyyətlər üzrə də tapır (böyük/kiçik hərf fərqi yoxdur)', async () => {
  const { window, document } = await boot({ mockCatalog });
  const input = document.querySelector('#searchInput');
  input.value = 'PORSELEN';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  assert.equal(document.querySelector('#productGrid .card-title').textContent.trim(), 'Çay dəsti');

  input.value = 'Rəng Ağ';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  assert.equal(document.querySelector('#productGrid .card-title').textContent.trim(), 'Kətan köynək');

  // kateqoriya adı ilə
  input.value = 'geyim';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 2);
});

await test('Sıralama: qiymət (artan/azalan), ən yenilər, ad', async () => {
  const { window, document } = await boot({ mockCatalog });
  const select = document.querySelector('#sortSelect');
  const titles = () => Array.from(document.querySelectorAll('#productGrid .card-title')).map((e) => e.textContent.trim());

  select.value = 'price-asc';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  // qiymətsiz məhsul sonda gəlir
  assert.deepEqual(titles(), ['Masa lampası', 'Kətan köynək', 'Çay dəsti', 'Məhsul 4']);

  select.value = 'price-desc';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(titles(), ['Çay dəsti', 'Kətan köynək', 'Masa lampası', 'Məhsul 4']);

  select.value = 'new';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(titles(), ['Masa lampası', 'Kətan köynək', 'Çay dəsti', 'Məhsul 4']);

  select.value = 'name';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(titles(), ['Çay dəsti', 'Kətan köynək', 'Masa lampası', 'Məhsul 4']);
  assert.match(window.location.search, /sira=name/);

  select.value = 'default';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(titles(), ['Kətan köynək', 'Çay dəsti', 'Masa lampası', 'Məhsul 4']);
  assert.equal(window.FidanApp.state.sort, 'default');
  assert.doesNotMatch(window.location.search, /sira=/);
});

await test('Filtr + axtarış birlikdə işləyir; nəticə sayı düzgün göstərilir', async () => {
  const { window, document } = await boot({ mockCatalog });
  document.querySelector('#filterChips [data-chip="ev"]').click();
  const input = document.querySelector('#searchInput');
  input.value = 'lampa';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  const count = document.querySelector('#resultCount').textContent;
  assert.match(count, /Ev/);
  assert.match(count, /lampa/);
  assert.match(count, /1 məhsul/);
  window.FidanApp.resetFilters();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 4);
});

/* ─────────── 4. Məhsul pəncərəsi ─────────── */
await test('Məhsul kartına klik pəncərəni açır: təsvir, xüsusiyyətlər, qalereya, WhatsApp', async () => {
  const { window, document } = await boot({ mockCatalog });
  document.querySelector('[data-open-product="p2"]').click();
  const dialog = document.querySelector('#productDialog');
  assert.equal(dialog.hasAttribute('open'), true);
  assert.equal(document.body.classList.contains('no-scroll'), true);
  const title = document.querySelector('#dialogBody .detail-title');
  assert.equal(title.textContent.trim(), 'Çay dəsti');
  assert.equal(title.id, 'dialogTitle');
  assert.equal(document.querySelectorAll('#dialogBody .detail-thumb').length, 2);
  assert.match(window.location.search, /mehsul=p2/);
  assert.equal(norm(document.querySelector('#dialogBody .detail-price').textContent), '120 ₼');
  assert.equal(document.querySelector('#dialogBody .detail-stock').textContent.trim(), 'Stokda var');

  // qalereyada ikinci şəkilə keçid
  const thumbs = document.querySelectorAll('#dialogBody .detail-thumb');
  thumbs[1].click();
  assert.equal(document.querySelector('#dialogBody [data-gallery-main]').getAttribute('src'), 'assets/images/products/p2-2.jpg');
  assert.equal(thumbs[1].getAttribute('aria-current'), 'true');
  assert.equal(thumbs[0].getAttribute('aria-current'), 'false');

  // bağla
  document.querySelector('#dialogClose').click();
  assert.equal(dialog.hasAttribute('open'), false);
  assert.equal(document.body.classList.contains('no-scroll'), false);
  assert.equal(document.querySelector('#dialogBody').innerHTML, '');
  assert.doesNotMatch(window.location.search, /mehsul=/);
});

await test('Pəncərədə endirim, xüsusiyyətlər, stok yoxdur və təhlükəsiz mətn (XSS yoxdur)', async () => {
  const { window, document } = await boot({ mockCatalog });
  window.FidanApp.openProduct('p1');
  const body = document.querySelector('#dialogBody');
  assert.equal(body.querySelector('.detail-discount').textContent.trim(), '-30%');
  assert.equal(norm(body.querySelector('.detail-old').textContent), '65 ₼');
  assert.equal(body.querySelectorAll('.detail-specs > div').length, 2);
  assert.match(body.querySelector('.detail-desc').textContent, /alert\("xss"\)/);
  assert.equal(body.querySelectorAll('script').length, 0, 'Təsvirdəki <script> icra olunmamalıdır');
  const wa = body.querySelector('a.btn-wa');
  assert.ok(wa, 'WhatsApp düyməsi olmalıdır');
  assert.match(wa.getAttribute('href'), /^https:\/\/wa\.me\/994501234567\?text=/);
  assert.match(decodeURIComponent(wa.getAttribute('href')), /Kətan köynək/);

  // stokda olmayan məhsul
  window.FidanApp.openProduct('p3');
  assert.equal(document.querySelector('#dialogBody .detail-stock').textContent.trim(), 'Stokda yoxdur');
  assert.equal(document.querySelector('#dialogBody .ph') !== null, true, 'Şəkilsiz məhsulda yer tutucu');
  assert.equal(document.querySelector('#dialogBody a.btn-wa').textContent.trim(), 'Mövcudluğu soruş');
  window.FidanApp.closeDialog();
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), false);
});

await test('WhatsApp nömrəsi yoxdursa "Sifariş üçün əlaqə" düyməsi göstərilir', async () => {
  const catalogCopy = JSON.parse(JSON.stringify(mockCatalog));
  catalogCopy.store.whatsapp = '';
  const { window, document } = await boot({ mockCatalog: catalogCopy });
  window.FidanApp.openProduct('p1');
  const body = document.querySelector('#dialogBody');
  assert.equal(body.querySelector('a.btn-wa'), null);
  const btn = body.querySelector('[data-order-contact]');
  assert.ok(btn);
  btn.click();
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), false);
  assert.equal(document.querySelector('#toast').classList.contains('is-visible'), true);
});

await test('URL parametrləri ilə açılış: kateqoriya, axtarış, sıralama və məhsul', async () => {
  const { window, document } = await boot({
    mockCatalog,
    url: 'http://localhost/index.html?kateqoriya=ev&q=lampa&sira=price-asc&mehsul=p3',
  });
  assert.equal(window.FidanApp.state.category, 'ev');
  assert.equal(window.FidanApp.state.query, 'lampa');
  assert.equal(window.FidanApp.state.sort, 'price-asc');
  assert.equal(document.querySelector('#searchInput').value, 'lampa');
  assert.equal(document.querySelector('#sortSelect').value, 'price-asc');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  // p3 açılmış olmalıdır
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), true);
  assert.equal(document.querySelector('#dialogBody .detail-title').textContent.trim(), 'Masa lampası');

  // yanlış parametrlər təhlükəsiz şəkildə udulur
  const bad = await boot({ mockCatalog, url: 'http://localhost/index.html?kateqoriya=yoxdur&sira=yoxdur&mehsul=yoxdur' });
  assert.equal(bad.window.FidanApp.state.category, 'all');
  assert.equal(bad.window.FidanApp.state.sort, 'default');
  assert.equal(bad.document.querySelector('#productDialog').hasAttribute('open'), false);
  assert.equal(bad.document.querySelectorAll('#productGrid .product-card').length, 4);
});

/* ─────────── 5. Köməkçi funksiyalar ─────────── */
await test('Qiymət formatı və endirim hesablanması', async () => {
  const { window } = await boot({ mockCatalog });
  const app = window.FidanApp;
  assert.equal(norm(app.formatPrice(45.5)), '45,5 ₼');
  assert.match(norm(app.formatPrice(1200)), /^1[ .]?200 ₼$/);
  assert.equal(app.formatPrice(null), '');
  assert.equal(app.formatPrice(''), '');
  assert.equal(app.formatPrice('abc'), '');
  assert.equal(app.discountPercent({ price: 45.5, oldPrice: 65 }), 30);
  assert.equal(app.discountPercent({ price: 100, oldPrice: 120 }), 17);
  assert.equal(app.discountPercent({ price: 100, oldPrice: 80 }), 0);
  assert.equal(app.discountPercent({ price: 100 }), 0);
  assert.equal(app.discountPercent({ price: null, oldPrice: 50 }), 0);
});

await test('Şəkil siyahısı təhlükəsiz şəkildə normallaşdırılır', async () => {
  const { window } = await boot({ mockCatalog });
  const app = window.FidanApp;
  const toArr = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(toArr(app.productImages({ image: 'a.jpg' })), ['a.jpg']);
  assert.deepEqual(toArr(app.productImages({ image: ['a.jpg', '', 'b.jpg'] })), ['a.jpg', 'b.jpg']);
  assert.deepEqual(toArr(app.productImages({ image: 'javascript:alert(1)' })), []);
  assert.deepEqual(toArr(app.productImages({})), []);
  assert.deepEqual(toArr(app.productImages({ images: ['x.webp'] })), ['x.webp']);
  assert.deepEqual(toArr(app.productImages({ image: ['data:image/png;base64,AAA'] })), ['data:image/png;base64,AAA']);
  assert.deepEqual(toArr(app.productImages({ image: 'data:text/html,<script>x</script>' })), []);
  assert.deepEqual(toArr(app.productImages({ image: 'vbscript:msgbox(1)' })), []);
});

await test('Şəkil yüklənmədikdə yer tutucu ilə əvəz olunur', async () => {
  const { window, document } = await boot({ mockCatalog });
  const card = document.querySelector('[data-product-id="p1"]');
  const img = card.querySelector('img');
  assert.ok(img);
  // `error` hadisəsi qabarcıqlamır, capture mərhələdə tutulur — document üzərindən göndəririk
  img.dispatchEvent(new window.Event('error', { bubbles: false }));
  assert.ok(card.querySelector('.ph'), 'Xarab şəkil yer tutucu ilə əvəzlənməlidir');
  assert.equal(card.querySelectorAll('img').length, 0);
});

await test('Mövzu dəyişdirmə düyməsi işləyir və seçim yadda saxlanılır', async () => {
  const { window, document } = await boot({ mockCatalog });
  const root = document.documentElement;
  const btn = document.querySelector('#themeToggle');
  assert.equal(root.getAttribute('data-theme'), null, 'Başlanğıcda sistem mövzusu qüvvədədir');
  btn.click();
  assert.equal(root.getAttribute('data-theme'), 'dark');
  assert.equal(window.localStorage.getItem('fidan-theme'), 'dark');
  assert.match(btn.getAttribute('aria-label'), /mövzu/i);
  btn.click();
  assert.equal(root.getAttribute('data-theme'), 'light');
});

await test('Dialog Esc və fon kliklə bağlanır', async () => {
  const { window, document } = await boot({ mockCatalog });
  const openBtn = document.querySelector('[data-open-product="p1"]');
  openBtn.click();
  const dialog = document.querySelector('#productDialog');
  assert.equal(dialog.hasAttribute('open'), true);

  const ev = new window.Event('cancel', { cancelable: true, bubbles: true });
  dialog.dispatchEvent(ev);
  assert.equal(dialog.hasAttribute('open'), false);

  openBtn.click();
  assert.equal(dialog.hasAttribute('open'), true);
  dialog.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(dialog.hasAttribute('open'), false);
});

await test('Kateqoriya kartındakı SVG ikonlar təhlükəsiz şəkildə yerləşdirilir', async () => {
  const { document } = await boot({ mockCatalog });
  const icon = document.querySelector('#categoryGrid .category-icon svg');
  assert.ok(icon);
  assert.equal(icon.getAttribute('viewBox'), '0 0 24 24');
  assert.ok(icon.querySelector('circle'));
});

await test('Mobil naviqasiya linkləri mövcuddur və bölmələrə yönləndirir', async () => {
  const { document } = await boot({ mockCatalog });
  const links = Array.from(document.querySelectorAll('.mobile-nav a'));
  assert.equal(links.length, 4);
  links.forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    assert.ok(document.getElementById(id), '#' + id + ' bölməsi mövcud olmalıdır');
  });
});

await test('Footer kateqoriya linkləri filtri tətbiq edir', async () => {
  const { window, document } = await boot({ mockCatalog });
  const link = document.querySelector('#footerCategories [data-category-link="ev"]');
  assert.ok(link);
  link.click();
  assert.equal(window.FidanApp.state.category, 'ev');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 2);
});

/* ─────────── 6. Tək-fayl (standalone) rejim ─────────── */
await test('HTTP index.html məhsul şəklinin base64 ehtiyatını daşımır (lazy-load qorunur)', async () => {
  // Served faylın həcmini şişirdən base64 şəkil ehtiyatı burada olmamalıdır.
  assert.ok(standaloneHtml, 'dist/index.html mövcud olmalıdır (npm run build ilə yaradılır)');
  if (html.includes('FIDAN_IMAGE_FALLBACKS = {')) {
    throw new Error('Served index.html base64 şəkil ehtiyatı daşıyır — performans problemi qalır');
  }
  assert.doesNotMatch(html, /data:image\/[a-z]+;base64,/);
  assert.ok(/<!-- FIDAN:INLINE-IMAGES:START -->[\s\S]*?<!-- FIDAN:INLINE-IMAGES:END -->/.test(html), 'INLINE-IMAGES bloku boş olaraq mövcud olmalıdır');
  // Kart şəkli lazy-load ilə xarici fayldan gəlir
  const { document } = await boot();
  const sample = require(catalogPath).products.find((p) => p.image);
  const sampleSrc = typeof sample.image === 'string' ? sample.image : Array.isArray(sample.image) ? sample.image[0] : sample.image.src;
  const img = document.querySelector(`#productGrid [data-product-id="${sample.id}"] img`);
  assert.equal(img.getAttribute('src'), sampleSrc);
  assert.equal(img.getAttribute('loading'), 'lazy');
});

await test('Tək-fayl dist/index.html xarici fayllar olmadan tam render olunur', async () => {
  assert.ok(standaloneHtml, 'dist/index.html mövcud olmalıdır (npm run build ilə yaradılır)');
  const dom = new JSDOM(standaloneHtml, {
    url: 'http://offline.invalid/index.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const { document } = window;
  if (document.readyState !== 'complete') {
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
  }
  await flush();

  // Favicon və inline CSS + şriftlər yerində olmalıdır
  const favicon = document.querySelector('link[rel="icon"]');
  assert.ok(favicon && favicon.getAttribute('href').startsWith('data:image/svg+xml,'));
  const inlineStyles = document.getElementById('fidan-inline-styles');
  assert.ok(inlineStyles, 'Inline stil bloku qalmalıdır');
  assert.match(inlineStyles.textContent, /data:font\/woff2;base64,/);
  assert.doesNotMatch(inlineStyles.textContent, /\.\.\/fonts\//);

  // Inline JS ehtiyatları kataloqu və UI-ni tam qurmalıdır
  const catalog = window.FIDAN_CATALOG;
  assert.ok(catalog && Array.isArray(catalog.categories) && Array.isArray(catalog.products));
  assert.ok(window.FidanApp);
  assert.equal(document.querySelector('.brand-name').textContent.trim(), catalog.store.name);
  assert.equal(document.title, 'Fidan Store — Məhsul kataloqu');
  assert.equal(document.querySelector('#heroTitle').textContent.trim(), 'Müxtəlif məhsullar, bir ünvanda');
  assert.equal(document.querySelectorAll('#categoryGrid .category-card').length, catalog.categories.length);
  assert.equal(document.querySelectorAll('#filterChips .chip').length, catalog.categories.length + 1);
  assert.equal(document.querySelectorAll('#footerCategories button').length, catalog.categories.length);
  assert.equal(document.querySelector('#emptyState').hidden, catalog.products.length > 0);
  const sample = catalog.products.find((p) => p.image);
  assert.ok(sample, 'Tək-fayl kataloqunda şəkilli məhsul olmalıdır');
  const sampleImagePath = typeof sample.image === 'string' ? sample.image : Array.isArray(sample.image) ? sample.image[0] : sample.image.src;
  const sampleCard = document.querySelector(`#productGrid [data-product-id="${sample.id}"]`);
  assert.ok(sampleCard, 'Tək-fayl kataloqu məhsulu göstərməlidir');
  const sampleImage = sampleCard.querySelector('img');
  assert.equal(sampleImage.getAttribute('src'), sampleImagePath);

  // Yalnız index.html yerləşdirilib, adi assets yolu 404 verirsə, embedded nüsxə işləməlidir.
  const inlineImage = window.FIDAN_IMAGE_FALLBACKS[sampleImagePath];
  assert.match(inlineImage, /^data:image\/[a-z0-9.+-]+;base64,/i);
  assert.deepEqual(
    Buffer.from(inlineImage.slice(inlineImage.indexOf(',') + 1), 'base64'),
    fs.readFileSync(path.join(ROOT, sampleImagePath)),
    'Daxili ehtiyat kataloq şəklinin eyni nüsxəsi olmalıdır'
  );
  sampleImage.dispatchEvent(new window.Event('error', { bubbles: false }));
  assert.equal(sampleImage.getAttribute('src'), inlineImage, 'Xarab fayl yolu data URI ilə əvəzlənməlidir');
  assert.equal(sampleCard.querySelector('.ph'), null, 'Ehtiyat foto yüklənəndə placeholder göstərilməməlidir');

  // Ehtiyat nüsxə də yüklənməsə, köhnə təhlükəsiz placeholder davranışı saxlanır.
  sampleImage.dispatchEvent(new window.Event('error', { bubbles: false }));
  assert.ok(sampleCard.querySelector('.ph'));
});

await test('HTTP index yalnız xarici cache edilə bilən app, kataloq və CSS fayllarından istifadə edir', () => {
  assert.match(html, /<link rel="stylesheet" href="assets\/css\/styles\.css"/);
  assert.match(html, /<script src="data\/catalog\.js"><\/script>/);
  assert.match(html, /<script src="assets\/js\/app\.js"><\/script>/);
  for (const marker of ['INLINE-STYLES', 'INLINE-CATALOG', 'INLINE-APP']) {
    const block = new RegExp(`<!-- FIDAN:${marker}:START -->([\\s\\S]*?)<!-- FIDAN:${marker}:END -->`);
    assert.match(html, block);
    assert.equal(html.match(block)[1].trim(), '', `${marker} HTTP fallback bloku boş olmalıdır`);
  }
  assert.doesNotMatch(html, /fidan-inline-styles|fidan-inline-catalog|fidan-inline-app/);
  assert.ok(Buffer.byteLength(html) < 40 * 1024, 'HTTP HTML shell kiçik qalmalıdır');
});

await test('Brauzerin Back düyməsi dialogu bağlayır və əvvəlki filtri bərpa edir', async () => {
  const { window, document } = await boot({ mockCatalog, url: 'http://localhost/index.html?q=əvvəlki' });
  window.FidanApp.setCategory('geyim');
  assert.equal(window.FidanApp.state.category, 'geyim');
  window.FidanApp.openProduct('p1');
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), true);
  assert.equal(new URLSearchParams(window.location.search).get('mehsul'), 'p1');

  const waitPop = () => new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
  let popped = waitPop();
  window.history.back();
  await popped;
  await flush();
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), false, 'Back dialoqu bağlamalıdır');
  assert.equal(window.FidanApp.state.category, 'geyim');
  assert.equal(new URLSearchParams(window.location.search).get('mehsul'), null);

  popped = waitPop();
  window.history.back();
  await popped;
  await flush();
  assert.equal(window.FidanApp.state.category, 'all');
  assert.equal(window.FidanApp.state.query, 'əvvəlki');
});

await test('index.html ehtiyat blokları mənbə faylları ilə sinxrondur', async () => {
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(out, /sinxrondur/);
});

/* ─────────── Nəticə ─────────── */
console.log('');
const passed = results.length - failed;
console.log(`Nəticə: ${passed}/${results.length} test keçdi` + (failed ? `, ${failed} uğursuz` : ''));
if (failed) process.exit(1);
