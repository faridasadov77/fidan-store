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
  products: [
    {
      id: 'p1',
      name: 'Kətan köynək',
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
  assert.equal(cat.categories, undefined, 'Kateqoriyalar tamamilə silinməlidir');
  assert.ok(Array.isArray(cat.products));
  assert.equal(new Set(cat.products.map((p) => p.id)).size, cat.products.length, 'Məhsul ID-ləri unikal olmalıdır');
  cat.products.forEach((p) => {
    assert.ok(p.id != null && String(p.id).trim(), 'Məhsul ID-si olmalıdır');
    assert.equal(p.category, undefined, `Məhsul ${p.id} kateqoriya sahəsi olmamalıdır`);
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

await test('Kateqoriya interfeysi tamamilə yoxdur (bölmə, çiplər, footer, statistika, kart etiketi)', async () => {
  const { window, document } = await boot({ mockCatalog });
  assert.equal(document.querySelector('#categories'), null);
  assert.equal(document.querySelector('#categoryGrid'), null);
  assert.equal(document.querySelector('#filterChips'), null);
  assert.equal(document.querySelector('#footerCategories'), null);
  assert.equal(document.querySelector('[data-stat="categories"]'), null);
  assert.equal(document.querySelector('.main-nav a[href="#categories"]'), null);
  assert.equal(document.querySelector('.mobile-nav a[href="#categories"]'), null);
  assert.equal(document.querySelector('#productGrid .card-cat'), null);
  assert.equal(window.FidanApp.state.category, undefined, 'state.category olmamalıdır');
  assert.equal(window.FidanApp.setCategory, undefined, 'setCategory API-dən çıxarılmalıdır');
});

await test('Boş kataloqda: seçilmişlər gizli, nəticə sayı mesajı düzgündür', async () => {
  const { document } = await boot({ mockCatalog: emptyCatalog });
  assert.equal(document.querySelector('#featured').hidden, true, 'Seçilmişlər bölməsi gizli olmalıdır');
  assert.match(document.querySelector('#resultCount').textContent, /Hələ məhsul əlavə olunmayıb/);
  assert.equal(document.querySelector('#categoryGrid'), null);
  assert.equal(document.querySelector('#filterChips'), null);
});

/* ─────────── 2. Dolu kataloqla render ─────────── */
await test('Məhsul kartları düzgün render olunur (ad, qiymət, endirim, yer tutucu)', async () => {
  const { document } = await boot({ mockCatalog });
  const cards = document.querySelectorAll('#productGrid .product-card');
  assert.equal(cards.length, 4);

  const p1 = cards[0];
  assert.equal(p1.querySelector('.card-title').textContent.trim(), 'Kətan köynək');
  assert.equal(p1.querySelector('.card-cat'), null, 'Kartda kateqoriya etiketi olmamalıdır');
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
  assert.equal(document.querySelector('[data-stat="categories"]'), null);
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

await test('Axtarış təsvir və xüsusiyyətlər üzrə də tapır (böyük/kiçik hərf fərqi yoxdur)', async () => {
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

await test('Axtarış və nəticə sayı birlikdə düzgün işləyir; sıfırlama bərpa edir', async () => {
  const { window, document } = await boot({ mockCatalog });
  const input = document.querySelector('#searchInput');
  input.value = 'lampa';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await waitSearch();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  const count = document.querySelector('#resultCount').textContent;
  assert.match(count, /lampa/);
  assert.match(count, /1 məhsul/);
  window.FidanApp.resetFilters();
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 4);
  assert.equal(document.querySelector('#resultCount').textContent, '4 məhsul');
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

await test('URL parametrləri ilə açılış: axtarış, sıralama və məhsul; köhnə kateqoriya parametri yox sayılır', async () => {
  const { window, document } = await boot({
    mockCatalog,
    url: 'http://localhost/index.html?q=lampa&sira=price-asc&mehsul=p3',
  });
  assert.equal(window.FidanApp.state.query, 'lampa');
  assert.equal(window.FidanApp.state.sort, 'price-asc');
  assert.equal(document.querySelector('#searchInput').value, 'lampa');
  assert.equal(document.querySelector('#sortSelect').value, 'price-asc');
  assert.equal(document.querySelectorAll('#productGrid .product-card').length, 1);
  // p3 açılmış olmalıdır
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), true);
  assert.equal(document.querySelector('#dialogBody .detail-title').textContent.trim(), 'Masa lampası');

  // yanlış və köhnə (kateqoriya) parametrlər təhlükəsiz şəkildə udulur
  const bad = await boot({ mockCatalog, url: 'http://localhost/index.html?kateqoriya=ev&sira=yoxdur&mehsul=yoxdur' });
  assert.equal(bad.window.FidanApp.state.query, '');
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

await test('Mobil naviqasiya linkləri mövcuddur və bölmələrə yönləndirir', async () => {
  const { document } = await boot({ mockCatalog });
  const links = Array.from(document.querySelectorAll('.mobile-nav a'));
  assert.equal(links.length, 3);
  links.forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    assert.ok(document.getElementById(id), '#' + id + ' bölməsi mövcud olmalıdır');
  });
});

/* ─────────── 6. Tək-fayl (standalone) rejim ─────────── */
await test('index.html tam müstəqildir: şəkil ehtiyatları daxildədir, kart şəkli lazy-load ilə xarici fayldan gəlir', async () => {
  // index.html təkbaşına açıldıqda (file://, endirilmiş fayl) da düzgün görünməlidir:
  // bütün ehtiyatlar (CSS, JS, kataloq, şəkil data-URI-ləri) daxilə yerləşdirilir.
  assert.ok(html.includes('FIDAN_IMAGE_FALLBACKS = {'), 'index.html şəkil ehtiyatı daşımalıdır');
  assert.match(html, /data:image\/[a-z0-9.+-]+;base64,/i);
  assert.ok(/<!-- FIDAN:INLINE-IMAGES:START -->[\s\S]*?<!-- FIDAN:INLINE-IMAGES:END -->/.test(html), 'INLINE-IMAGES bloku mövcud olmalıdır');
  // Kart şəkli yenə də lazy-load ilə xarici fayldan gəlir; data-URI yalnız
  // xarici fayl əlçatmaz olduqda (error) ehtiyat kimi istifadə olunur.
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
  assert.ok(catalog && Array.isArray(catalog.products));
  assert.equal(catalog.categories, undefined, 'Tək-fayl kataloqunda kateqoriya olmamalıdır');
  assert.ok(window.FidanApp);
  assert.equal(document.querySelector('.brand-name').textContent.trim(), catalog.store.name);
  assert.equal(document.title, 'Fidan Store — Məhsul kataloqu');
  assert.equal(document.querySelector('#heroTitle').textContent.trim(), 'Müxtəlif məhsullar, bir ünvanda');
  assert.equal(document.querySelector('#categoryGrid'), null);
  assert.equal(document.querySelector('#filterChips'), null);
  assert.equal(document.querySelector('#footerCategories'), null);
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

await test('index.html xarici faylları və inline ehtiyatları birlikdə daşıyır (həm HTTP, həm təkbaşına açılır)', () => {
  // Xarici teqlər HTTP-də cache üçün saxlanılır...
  assert.match(html, /<link rel="stylesheet" href="assets\/css\/styles\.css"/);
  assert.match(html, /<script src="data\/catalog\.js"><\/script>/);
  assert.match(html, /<script src="assets\/js\/app\.js"><\/script>/);
  // ...və inline ehtiyatlar fayl təkbaşına açıldıqda işləyir.
  for (const marker of ['INLINE-STYLES', 'INLINE-CATALOG', 'INLINE-APP']) {
    const block = new RegExp(`<!-- FIDAN:${marker}:START -->([\\s\\S]*?)<!-- FIDAN:${marker}:END -->`);
    assert.match(html, block);
    assert.notEqual(html.match(block)[1].trim(), '', `${marker} fallback bloku dolu olmalıdır`);
  }
  assert.match(html, /fidan-inline-styles/);
  assert.match(html, /fidan-inline-catalog/);
  assert.match(html, /fidan-inline-app/);
});

await test('index.html təkbaşına (xarici fayllar olmadan) tam render olunur', async () => {
  const dom = new JSDOM(html, {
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

  // Inline CSS + şriftlər yerində olmalıdır
  const inlineStyles = document.getElementById('fidan-inline-styles');
  assert.ok(inlineStyles, 'Inline stil bloku olmalıdır');
  assert.match(inlineStyles.textContent, /data:font\/woff2;base64,/);
  assert.doesNotMatch(inlineStyles.textContent, /\.\.\/fonts\//);

  // Kataloq və UI tam qurulur
  const catalog = window.FIDAN_CATALOG;
  assert.ok(catalog && Array.isArray(catalog.products));
  assert.ok(window.FidanApp);
  assert.equal(document.querySelector('.brand-name').textContent.trim(), catalog.store.name);
  const sample = catalog.products.find((p) => p.image);
  assert.ok(sample, 'Şəkilli məhsul olmalıdır');
  const sampleSrc = typeof sample.image === 'string' ? sample.image : Array.isArray(sample.image) ? sample.image[0] : sample.image.src;
  const sampleCard = document.querySelector(`#productGrid [data-product-id="${sample.id}"]`);
  assert.ok(sampleCard, 'Məhsul kartı göstərilməlidir');
  const sampleImage = sampleCard.querySelector('img');
  assert.equal(sampleImage.getAttribute('src'), sampleSrc);

  // Xarici şəkil 404 versə, data-URI ehtiyatı işə düşür
  const inlineImage = window.FIDAN_IMAGE_FALLBACKS[sampleSrc];
  assert.match(inlineImage, /^data:image\/[a-z0-9.+-]+;base64,/i);
  sampleImage.dispatchEvent(new window.Event('error', { bubbles: false }));
  assert.equal(sampleImage.getAttribute('src'), inlineImage);
});

await test('Brauzerin Back düyməsi dialogu bağlayır və əvvəlki vəziyyəti bərpa edir', async () => {
  const { window, document } = await boot({ mockCatalog, url: 'http://localhost/index.html?q=əvvəlki' });
  const select = document.querySelector('#sortSelect');
  select.value = 'name';
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(window.FidanApp.state.sort, 'name');
  assert.match(window.location.search, /sira=name/);

  window.FidanApp.openProduct('p1');
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), true);
  assert.equal(new URLSearchParams(window.location.search).get('mehsul'), 'p1');

  const waitPop = () => new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
  let popped = waitPop();
  window.history.back();
  await popped;
  await flush();
  assert.equal(document.querySelector('#productDialog').hasAttribute('open'), false, 'Back dialoqu bağlamalıdır');
  assert.equal(window.FidanApp.state.sort, 'name');
  assert.equal(new URLSearchParams(window.location.search).get('mehsul'), null);

  popped = waitPop();
  window.history.back();
  await popped;
  await flush();
  assert.equal(window.FidanApp.state.sort, 'default');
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
