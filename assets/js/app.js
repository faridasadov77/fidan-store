/* ═══════════════════════════════════════════════════════════════
   FİDAN STORE — Kataloq saytı: tətbiq məntiqi
   Məlumat mənbəyi: data/catalog.js (window.FIDAN_CATALOG)
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─────────── Köməkçilər ─────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

  const prefersReducedMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const catalog = (typeof window !== 'undefined' && window.FIDAN_CATALOG) || {};
  const store = Object.assign(
    {
      name: 'Fidan Store',
      tagline: 'Müxtəlif məhsullar, bir ünvanda',
      description: 'Fidan Store — gündəlik həyatınıza dəyər qatan müxtəlif məhsullar toplusu.',
      currency: '₼',
      locale: 'az-AZ',
      phone: '',
      email: '',
      address: '',
      instagram: '',
      whatsapp: '',
      workingHours: '',
      shippingNote: 'Çatdırılma şərtləri barədə əlaqə saxlayın',
      banner: {},
    },
    catalog.store || {}
  );
  store.banner = Object.assign({ title: '', text: '' }, store.banner || {});

  const categories = Array.isArray(catalog.categories) ? catalog.categories.filter(Boolean) : [];
  const products = Array.isArray(catalog.products) ? catalog.products.filter(Boolean) : [];

  const categoryById = new Map();
  categories.forEach((c) => {
    if (c && c.id != null) categoryById.set(String(c.id), c);
  });

  const state = {
    category: 'all',
    query: '',
    sort: 'default',
  };

  /* ─────────── Formatlama ─────────── */
  let numberFormatter = null;
  try {
    numberFormatter = new Intl.NumberFormat(store.locale || 'az-AZ', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  } catch (_) {
    numberFormatter = null;
  }

  function formatNumber(value) {
    const n = Number(value);
    if (!isFinite(n)) return String(value);
    if (numberFormatter) {
      try {
        return numberFormatter.format(n);
      } catch (_) { /* aşağıdakı ehtiyat */ }
    }
    return String(n);
  }

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') return '';
    const n = Number(value);
    if (!isFinite(n)) return '';
    return formatNumber(n) + '\u00A0' + (store.currency || '');
  }

  function hasPrice(p) {
    return p && p.price !== null && p.price !== undefined && p.price !== '' && isFinite(Number(p.price));
  }

  function discountPercent(p) {
    if (!hasPrice(p)) return 0;
    const old = Number(p.oldPrice);
    const cur = Number(p.price);
    if (!isFinite(old) || old <= cur || cur < 0) return 0;
    return Math.round((1 - cur / old) * 100);
  }

  function productName(p, index) {
    const name = p && p.name != null ? String(p.name).trim() : '';
    return name || 'Məhsul ' + (typeof index === 'number' ? index + 1 : '');
  }

  function productImages(p) {
    if (!p) return [];
    const raw = p.image != null ? p.image : p.images;
    const list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    return list
      .map((item) => (typeof item === 'string' ? item.trim() : item && item.src ? String(item.src).trim() : ''))
      .filter(Boolean)
      .filter((src) => !/^\s*(javascript|vbscript|data\s*:\s*(?!image\/))/i.test(src));
  }

  function categoryName(id) {
    const c = categoryById.get(String(id));
    return c && c.name ? String(c.name) : '';
  }

  function isInStock(p) {
    return p.inStock !== false;
  }

  /* ─────────── Şəkil / yer tutucu ─────────── */
  const PLACEHOLDER_ICON =
    '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
    '<path d="M24 6c7.5 6.5 12 12 12 18.5A12 12 0 0 1 24 36a12 12 0 0 1-12-11.5C12 18 16.5 12.5 24 6z" fill="currentColor" opacity=".22"/>' +
    '<path d="M24 6c7.5 6.5 12 12 12 18.5A12 12 0 0 1 24 36a12 12 0 0 1-12-11.5C12 18 16.5 12.5 24 6z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path d="M24 36v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M24 32.5c0-5 1.8-9.2 5.2-12.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';

  function placeholderHtml(label) {
    const text = label ? String(label) : 'Şəkil yoxdur';
    return (
      '<div class="ph" role="img" aria-label="' + esc(text) + ' — şəkil əlavə olunmayıb">' +
      PLACEHOLDER_ICON +
      '<span class="ph-label">' + esc(text) + '</span>' +
      '</div>'
    );
  }

  /* ─────────── Mağaza məlumatı və mətnlər ─────────── */
  function renderStoreInfo() {
    $$('[data-store-name]').forEach((el) => { el.textContent = store.name; });
    $$('[data-store-tagline]').forEach((el) => { el.textContent = store.tagline || store.name; });
    document.title = (store.name || 'Fidan Store') + ' — Məhsul kataloqu';
    $$('[data-store-description]').forEach((el) => { el.textContent = store.description; });
    $$('[data-shipping-note]').forEach((el) => { el.textContent = store.shippingNote; });

    const bannerTitle = $('[data-banner-title]');
    const bannerText = $('[data-banner-text]');
    if (bannerTitle) bannerTitle.textContent = store.banner.title || 'Yeni məhsullar yoldadır';
    if (bannerText) bannerText.textContent = store.banner.text || 'Kataloq tədricən doldurulur. İzləməkdə qalın.';

    renderContact();
  }

  function safeUrl(url, allowed) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^\s*javascript:/i.test(raw) || /^\s*data:/i.test(raw)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
      const scheme = raw.slice(0, raw.indexOf(':')).toLowerCase();
      return allowed.includes(scheme) ? raw : '';
    }
    return raw;
  }

  /** Instagram istifadəçi adını (@ad, ad və ya tam link) linkə çevirir */
  function instagramUrl(raw) {
    const value = String(raw || '').trim();
    if (/^https?:\/\//i.test(value)) return value;
    if (/^(www\.)?instagram\.com\//i.test(value)) return 'https://' + value.replace(/^\/+/, '');
    const handle = value.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
    return handle ? 'https://instagram.com/' + encodeURIComponent(handle) : '';
  }

  function renderContact() {
    let any = false;
    const setVisible = (key, visible) => {
      const li = $('[data-contact="' + key + '"]');
      if (li) li.hidden = !visible;
      if (visible) any = true;
      return li;
    };

    // Telefon
    const phoneLi = setVisible('phone', !!String(store.phone || '').trim());
    if (phoneLi) {
      const a = $('[data-contact-link]', phoneLi);
      if (a) {
        const tel = String(store.phone).replace(/[^\d+]/g, '');
        a.href = 'tel:' + tel;
        a.textContent = store.phone;
      }
    }

    // E-poçt
    const emailLi = setVisible('email', !!String(store.email || '').trim());
    if (emailLi) {
      const a = $('[data-contact-link]', emailLi);
      if (a) {
        a.href = 'mailto:' + String(store.email).trim();
        a.textContent = store.email;
      }
    }

    // Ünvan
    const addressLi = setVisible('address', !!String(store.address || '').trim());
    if (addressLi) {
      const span = $('[data-contact-value]', addressLi);
      if (span) span.textContent = store.address;
    }

    // İş saatları
    const hoursLi = setVisible('workingHours', !!String(store.workingHours || '').trim());
    if (hoursLi) {
      const span = $('[data-contact-value]', hoursLi);
      if (span) span.textContent = store.workingHours;
    }

    // Instagram
    const igRaw = String(store.instagram || '').trim();
    const igLi = setVisible('instagram', !!igRaw);
    if (igLi) {
      const a = $('[data-contact-link]', igLi);
      if (a) {
        a.href = instagramUrl(igRaw);
        a.textContent = igRaw.startsWith('@') ? igRaw : 'Instagram';
      }
    }

    const emptyNote = $('[data-contact-empty]');
    if (emptyNote) emptyNote.hidden = any;
  }

  /* ─────────── Hero statistikası ─────────── */
  function animateNumber(el, target) {
    const end = Number(target) || 0;
    if (prefersReducedMotion() || end === 0 || typeof requestAnimationFrame !== 'function') {
      el.textContent = formatNumber(end);
      return;
    }
    const duration = 650;
    const start = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatNumber(Math.round(end * eased));
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = formatNumber(end);
    };
    requestAnimationFrame(tick);
  }

  function renderStats() {
    const stats = {
      products: products.length,
      categories: categories.length,
      inStock: products.filter(isInStock).length,
    };
    $$('[data-stat]').forEach((el) => {
      const key = el.getAttribute('data-stat');
      if (key in stats) animateNumber(el, stats[key]);
    });
  }

  /* ─────────── Kateqoriyalar ─────────── */
  function countInCategory(id) {
    return products.filter((p) => String(p.category) === String(id)).length;
  }

  function renderCategories() {
    const grid = $('#categoryGrid');
    if (!grid) return;
    grid.innerHTML = categories
      .map((c) => {
        const id = esc(c.id);
        const active = state.category === String(c.id);
        const count = countInCategory(c.id);
        return (
          '<li>' +
          '<button type="button" class="category-card' + (active ? ' is-active' : '') + '" data-category="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<span class="category-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (c.icon || '') + '</svg></span>' +
          '<span class="category-name">' + esc(c.name || c.id) + '</span>' +
          (c.description ? '<span class="category-desc">' + esc(c.description) + '</span>' : '') +
          '<span class="category-count">' + formatNumber(count) + ' məhsul</span>' +
          '</button>' +
          '</li>'
        );
      })
      .join('');

    const footerList = $('#footerCategories');
    if (footerList) {
      const items = categories
        .map((c) => '<li><button type="button" class="link-btn" data-category-link="' + esc(c.id) + '">' + esc(c.name || c.id) + '</button></li>')
        .join('');
      footerList.innerHTML = items || '<li><span>Tezliklə…</span></li>';
    }
  }

  function renderChips() {
    const row = $('#filterChips');
    if (!row) return;
    const allActive = state.category === 'all';
    let html =
      '<button type="button" class="chip" data-chip="all" aria-pressed="' + (allActive ? 'true' : 'false') + '">' +
      'Hamısı <span class="chip-count">' + formatNumber(products.length) + '</span>' +
      '</button>';
    html += categories
      .map((c) => {
        const active = state.category === String(c.id);
        return (
          '<button type="button" class="chip" data-chip="' + esc(c.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          esc(c.name || c.id) + ' <span class="chip-count">' + formatNumber(countInCategory(c.id)) + '</span>' +
          '</button>'
        );
      })
      .join('');
    row.innerHTML = html;
  }

  /* ─────────── Süzgəc və sıralama ─────────── */
  function matchesQuery(p, index) {
    const q = state.query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      productName(p, index),
      p.short,
      p.description,
      categoryName(p.category),
      p.badge,
      ...(Array.isArray(p.specs) ? p.specs.map((s) => (s ? s.label + ' ' + s.value : '')) : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((word) => haystack.includes(word));
  }

  function getVisibleProducts() {
    let list = products
      .map((p, index) => ({ p, index }))
      .filter(({ p, index }) => {
        if (state.category !== 'all' && String(p.category) !== state.category) return false;
        return matchesQuery(p, index);
      });

    const sort = state.sort;
    if (sort === 'name') {
      list.sort((a, b) => productName(a.p, a.index).localeCompare(productName(b.p, b.index), 'az', { sensitivity: 'base' }));
    } else if (sort === 'price-asc' || sort === 'price-desc') {
      const dir = sort === 'price-asc' ? 1 : -1;
      list.sort((a, b) => {
        const pa = hasPrice(a.p) ? Number(a.p.price) : null;
        const pb = hasPrice(b.p) ? Number(b.p.price) : null;
        if (pa === null && pb === null) return a.index - b.index;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return (pa - pb) * dir || a.index - b.index;
      });
    } else if (sort === 'new') {
      const ts = (p) => {
        const t = Date.parse(p.createdAt || '');
        return isFinite(t) ? t : -Infinity;
      };
      list.sort((a, b) => ts(b.p) - ts(a.p) || b.index - a.index);
    }
    return list;
  }

  /* ─────────── Məhsul kartı ─────────── */
  function badgeHtml(p) {
    if (!isInStock(p)) return '<span class="badge badge-out">Stokda yoxdur</span>';
    const pct = discountPercent(p);
    if (pct > 0) return '<span class="badge badge-sale">-' + pct + '%</span>';
    if (p.badge) return '<span class="badge">' + esc(p.badge) + '</span>';
    return '';
  }

  function priceRowHtml(p) {
    if (!hasPrice(p)) {
      return '<div class="card-price-row"><span class="card-price">Qiymət sorğu ilə</span>' +
        (isInStock(p) ? '' : '<span class="card-stock">Stokda yoxdur</span>') + '</div>';
    }
    const cur = '<span class="card-price">' + esc(formatPrice(p.price)) + '</span>';
    const old =
      discountPercent(p) > 0
        ? '<span class="card-price is-old" aria-label="Köhnə qiymət">' + esc(formatPrice(p.oldPrice)) + '</span>'
        : '';
    const stock = isInStock(p) ? '' : '<span class="card-stock">Stokda yoxdur</span>';
    return '<div class="card-price-row">' + cur + old + stock + '</div>';
  }

  function cardHtml(p, index) {
    const name = productName(p, index);
    const images = productImages(p);
    const catName = categoryName(p.category);
    const media =
      images.length > 0
        ? '<img src="' + esc(images[0]) + '" alt="' + esc(name) + '" loading="lazy" decoding="async" data-product-img="' + esc(p.id || '') + '" data-img-owner="' + esc(name) + '">'
        : placeholderHtml(name);
    const cardCls = 'product-card';
    return (
      '<article class="' + cardCls + '" role="listitem" data-product-id="' + esc(p.id || '') + '">' +
      '<div class="card-media' + (isInStock(p) ? '' : ' is-out') + '">' +
      badgeHtml(p) +
      media +
      '</div>' +
      '<div class="card-body">' +
      (catName ? '<span class="card-cat">' + esc(catName) + '</span>' : '') +
      '<h3 class="card-title"><button type="button" class="card-link" data-open-product="' + esc(p.id || '') + '">' + esc(name) + '</button></h3>' +
      priceRowHtml(p) +
      '</div>' +
      '</article>'
    );
  }

  function bindImageFallbacks(root) {
    // `error` hadisəsi qabarcıqlamır — tutma (capture) fazasında dinləyirik.
    if (!root || root.__fidanImgBound) return;
    root.__fidanImgBound = true;
    root.addEventListener(
      'error',
      (event) => {
        const target = event.target;
        if (!target || target.tagName !== 'IMG') return;

        // index.html embeds local catalog images as a fallback so the photo still
        // appears when only the HTML file is deployed (or an asset path is broken).
        const originalSrc = target.getAttribute('src') || '';
        const inlineFallback = window.FIDAN_IMAGE_FALLBACKS && window.FIDAN_IMAGE_FALLBACKS[originalSrc];
        if (inlineFallback && target.getAttribute('data-inline-fallback-tried') !== 'true') {
          target.setAttribute('data-inline-fallback-tried', 'true');
          target.src = inlineFallback;
          return;
        }

        const owner = target.getAttribute('data-img-owner') || '';
        const holder = document.createElement('div');
        holder.innerHTML = placeholderHtml(owner);
        const ph = holder.firstElementChild;
        if (ph && target.parentNode) target.parentNode.replaceChild(ph, target);
      },
      true
    );
  }

  /* ─────────── Kataloqun renderi ─────────── */
  function renderResultCount(list) {
    const el = $('#resultCount');
    if (!el) return;
    if (products.length === 0) {
      el.textContent = 'Hələ məhsul əlavə olunmayıb';
      return;
    }
    const parts = [];
    if (state.category !== 'all') {
      const c = categoryById.get(state.category);
      parts.push(c && c.name ? c.name : state.category);
    }
    if (state.query.trim()) parts.push('“' + state.query.trim() + '” axtarışı');
    const prefix = parts.length ? parts.join(' · ') + ' — ' : '';
    el.textContent = prefix + formatNumber(list.length) + ' məhsul';
  }

  function renderEmpty(filteredOut) {
    const empty = $('#emptyState');
    if (!empty) return;
    const title = $('#emptyTitle');
    const text = $('#emptyText');
    const resetBtn = $('#resetFiltersEmpty');
    if (!filteredOut) {
      if (title) title.textContent = 'Kataloq hələ boşdur';
      if (text) text.textContent = 'Tezliklə yeni məhsullar burada görünəcək. İlk olaraq görmək üçün bir az sonra yenidən yoxlayın.';
      if (resetBtn) resetBtn.hidden = true;
    } else if (state.category !== 'all' && !state.query.trim()) {
      const c = categoryById.get(state.category);
      const cname = c && c.name ? c.name : 'Bu';
      if (title) title.textContent = 'Bu bölmə hələ boşdur';
      if (text) text.textContent = '“' + cname + '” kateqoriyasına hələ məhsul əlavə olunmayıb. Digər bölmələrə baxa və ya bütün kataloqa qayıda bilərsiniz.';
      if (resetBtn) resetBtn.hidden = false;
    } else {
      if (title) title.textContent = 'Heç nə tapılmadı';
      if (text) text.textContent = 'Axtarışınıza uyğun məhsul yoxdur. Fərqli söz yazın və ya süzgəcləri sıfırlayın.';
      if (resetBtn) resetBtn.hidden = false;
    }
    empty.hidden = false;
  }

  function renderProducts() {
    const grid = $('#productGrid');
    const empty = $('#emptyState');
    if (!grid) return;
    const list = getVisibleProducts();
    renderResultCount(list);

    if (list.length === 0) {
      grid.innerHTML = '';
      grid.hidden = true;
      renderEmpty(products.length > 0);
      return;
    }
    if (empty) empty.hidden = true;
    grid.hidden = false;
    grid.innerHTML = list.map(({ p, index }) => cardHtml(p, index)).join('');
    bindImageFallbacks(grid);
  }

  function renderFeatured() {
    const section = $('#featured');
    const row = $('#featuredRow');
    if (!section || !row) return;
    const featured = products
      .map((p, index) => ({ p, index }))
      .filter(({ p }) => p.featured === true);
    if (featured.length === 0) {
      section.hidden = true;
      row.innerHTML = '';
      return;
    }
    section.hidden = false;
    row.innerHTML = featured.map(({ p, index }) => cardHtml(p, index)).join('');
    bindImageFallbacks(row);
  }

  function renderCategoryState() {
    $$('#categoryGrid [data-category]').forEach((btn) => {
      const active = btn.getAttribute('data-category') === state.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('#filterChips [data-chip]').forEach((btn) => {
      const active = btn.getAttribute('data-chip') === state.category;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const clearBtn = $('#searchClear');
    if (clearBtn) clearBtn.hidden = state.query === '';
  }

  /* ─────────── URL sinxronizasiyası ─────────── */
  function buildUrl(extra) {
    const params = new URLSearchParams();
    if (state.category !== 'all') params.set('kateqoriya', state.category);
    if (state.query.trim()) params.set('q', state.query.trim());
    if (state.sort !== 'default') params.set('sira', state.sort);
    if (extra && extra.product) params.set('mehsul', extra.product);
    const qs = params.toString();
    const base = location.pathname + (qs ? '?' + qs : '');
    return base + (extra && extra.hash != null ? extra.hash : location.hash || '');
  }

  function syncUrl(extra, replace) {
    if (typeof history === 'undefined') return;
    try {
      if (replace) {
        if (history.replaceState) history.replaceState(null, '', buildUrl(extra));
      } else if (history.pushState) {
        history.pushState(null, '', buildUrl(extra));
      }
    } catch (_) { /* fayl:// protokolu və s. */ }
  }

  function readUrl() {
    let params;
    try {
      params = new URLSearchParams(location.search);
    } catch (_) {
      return {};
    }
    const cat = params.get('kateqoriya');
    const q = params.get('q') || '';
    const sort = params.get('sira') || 'default';
    const product = params.get('mehsul') || '';
    const validSorts = ['default', 'new', 'price-asc', 'price-desc', 'name'];
    state.category = cat && categoryById.has(cat) ? cat : 'all';
    state.query = q;
    state.sort = validSorts.includes(sort) ? sort : 'default';
    const searchInput = $('#searchInput');
    if (searchInput) searchInput.value = state.query;
    const sortSelect = $('#sortSelect');
    if (sortSelect) sortSelect.value = state.sort;
    return { product };
  }

  /* ─────────── Filtr əməliyyatları ─────────── */
  function setCategory(id, opts) {
    state.category = categoryById.has(id) ? id : 'all';
    renderCategoryState();
    renderProducts();
    syncUrl();
    if (opts && opts.scroll) {
      const target = $('#catalog');
      if (target && target.scrollIntoView) {
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  function resetFilters() {
    state.category = 'all';
    state.query = '';
    state.sort = 'default';
    const searchInput = $('#searchInput');
    if (searchInput) searchInput.value = '';
    const sortSelect = $('#sortSelect');
    if (sortSelect) sortSelect.value = 'default';
    renderCategoryState();
    renderProducts();
    syncUrl();
  }

  /* ─────────── Məhsul pəncərəsi ─────────── */
  let lastFocused = null;
  let activeGallery = null;

  function dialogEl() {
    return $('#productDialog');
  }

  function openDialog() {
    const d = dialogEl();
    if (!d) return;
    lastFocused = document.activeElement;
    document.body.classList.add('no-scroll');
    if (typeof d.showModal === 'function') {
      try { d.showModal(); } catch (_) { d.setAttribute('open', ''); }
    } else {
      d.setAttribute('open', '');
    }
    const body = $('#dialogBody');
    if (body) body.scrollTop = 0;
  }

  function closeDialog() {
    const d = dialogEl();
    if (!d) return;
    if (typeof d.close === 'function' && d.open) {
      try { d.close(); return; } catch (_) { /* aşağıda fallback */ }
    }
    if (d.hasAttribute('open')) {
      d.removeAttribute('open');
      onDialogClosed(true);
    }
  }

  function onDialogClosed(restoreFocus) {
    document.body.classList.remove('no-scroll');
    activeGallery = null;
    const body = $('#dialogBody');
    if (body) {
      body.innerHTML = '';
      delete body.dataset.productId;
    }
    syncUrl(null, true);
    if (restoreFocus && lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus({ preventScroll: true }); } catch (_) { lastFocused.focus(); }
    }
    lastFocused = null;
  }

  function whatsappNumber() {
    return String(store.whatsapp || '').replace(/\D/g, '');
  }

  function detailHtml(p, index) {
    const name = productName(p, index);
    const images = productImages(p);
    const catName = categoryName(p.category);
    const cat = categoryById.get(String(p.category));
    const inStock = isInStock(p);
    const pct = discountPercent(p);

    const mainMedia =
      images.length > 0
        ? '<img src="' + esc(images[0]) + '" alt="' + esc(name) + '" data-img-owner="' + esc(name) + '" data-gallery-main>'
        : placeholderHtml(name);
    const thumbs =
      images.length > 1
        ? '<div class="detail-thumbs" role="group" aria-label="Məhsul şəkilləri">' +
          images
            .map(
              (src, i) =>
                '<button type="button" class="detail-thumb" data-thumb="' + esc(src) + '" aria-current="' + (i === 0 ? 'true' : 'false') + '" aria-label="Şəkil ' + (i + 1) + '">' +
                '<img src="' + esc(src) + '" alt="" loading="lazy" data-img-owner="' + esc(name) + '">' +
                '</button>'
            )
            .join('') +
          '</div>'
        : '';

    const prices = hasPrice(p)
      ? '<div class="detail-prices">' +
        '<span class="detail-price">' + esc(formatPrice(p.price)) + '</span>' +
        (pct > 0 ? '<span class="detail-old">' + esc(formatPrice(p.oldPrice)) + '</span><span class="detail-discount">-' + pct + '%</span>' : '') +
        '</div>'
      : '<div class="detail-prices"><span class="detail-price">Qiymət sorğu ilə</span></div>';

    const specs = Array.isArray(p.specs)
      ? p.specs.filter((s) => s && (s.label || s.value))
      : [];
    const specsHtml = specs.length
      ? '<dl class="detail-specs">' +
        specs
          .map((s) => '<div><dt>' + esc(s.label || '') + '</dt><dd>' + esc(s.value != null ? s.value : '') + '</dd></div>')
          .join('') +
        '</dl>'
      : '';

    const wa = whatsappNumber();
    const waText = encodeURIComponent(
      inStock
        ? 'Salam! ' + (store.name || '') + ' kataloqundan “' + name + '” məhsulu ilə maraqlanıram.' + (hasPrice(p) ? ' Qiymət: ' + formatPrice(p.price) : '')
        : 'Salam! “' + name + '” məhsulu hazırda stokda var? Məlumat verə bilərsinizmi?'
    );
    const waIcon =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 19l-4 1z"/><path d="M9 9.5c.3 3 2.5 5.2 5.5 5.5"/></svg>';
    const orderBtn = wa
      ? '<a class="btn btn-wa" href="https://wa.me/' + wa + '?text=' + waText + '" target="_blank" rel="noopener">' +
        waIcon + (inStock ? 'WhatsApp ilə sifariş' : 'Mövcudluğu soruş') + '</a>'
      : '<button type="button" class="btn btn-primary" data-order-contact>' + (inStock ? 'Sifariş üçün əlaqə' : 'Mövcudluğu soruş') + '</button>';

    const desc = p.description || p.short || 'Bu məhsul üçün ətraflı təsvir hələ əlavə olunmayıb.';

    return (
      '<div class="product-detail">' +
      '<div class="detail-gallery">' +
      '<div class="detail-main" data-detail-main>' + mainMedia + '</div>' +
      thumbs +
      '</div>' +
      '<div class="detail-info">' +
      (catName ? '<span class="card-cat">' + esc(catName) + '</span>' : '') +
      '<h2 class="detail-title" id="dialogTitle">' + esc(name) + '</h2>' +
      prices +
      '<span class="detail-stock' + (inStock ? '' : ' is-out') + '">' + (inStock ? 'Stokda var' : 'Stokda yoxdur') + '</span>' +
      '<p class="detail-desc">' + esc(desc) + '</p>' +
      specsHtml +
      '<div class="detail-actions">' +
      orderBtn +
      '<button type="button" class="btn btn-ghost" data-share>' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.5M8.2 13.2l7.6 4.5"/></svg>' +
      'Paylaş</button>' +
      '</div>' +
      (cat && cat.description ? '<p class="detail-note">Kateqoriya: ' + esc(cat.name || '') + ' — ' + esc(cat.description) + '</p>' : '') +
      '</div>' +
      '</div>'
    );
  }

  function openProduct(id, opts) {
    const index = products.findIndex((p) => String(p.id) === String(id));
    if (index === -1) return;
    const p = products[index];
    const body = $('#dialogBody');
    if (!body) return;
    body.innerHTML = detailHtml(p, index);
    body.dataset.productId = String(p.id != null ? p.id : '');
    activeGallery = { images: productImages(p), index: 0, name: productName(p, index) };
    bindImageFallbacks(body);
    if (!opts || opts.history !== false) syncUrl({ product: String(p.id) });
    openDialog();
    if (!opts || opts.focusClose !== false) {
      const closeBtn = $('#dialogClose');
      if (closeBtn && !(opts && opts.keepFocus)) closeBtn.focus({ preventScroll: true });
    }
  }

  function setGalleryImage(src, idx) {
    const main = $('[data-detail-main]');
    if (!main || !activeGallery) return;
    activeGallery.index = idx;
    const owner = activeGallery.name;
    const holder = document.createElement('div');
    holder.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(owner) + '" data-img-owner="' + esc(owner) + '" data-gallery-main>';
    const img = holder.firstElementChild;
    main.innerHTML = '';
    main.appendChild(img);
    bindImageFallbacks(main);
    $$('#dialogBody [data-thumb]').forEach((t, i) => {
      t.setAttribute('aria-current', i === idx ? 'true' : 'false');
    });
  }

  async function shareProduct(id) {
    const index = products.findIndex((p) => String(p.id) === String(id));
    if (index === -1) return;
    const p = products[index];
    const name = productName(p, index);
    const url = location.href.split('#')[0];
    const shareData = { title: name + ' — ' + (store.name || ''), text: name, url };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast('Məhsul linki kopyalandı');
        return;
      }
    } catch (_) { /* aşağıdakı mesaj */ }
    toast('Linki ünvan sətirindən kopyalaya bilərsiniz');
  }

  /* ─────────── Toast ─────────── */
  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
  }

  /* ─────────── Mövzu (açıq / tünd) ─────────── */
  const THEME_KEY = 'fidan-theme';

  function systemTheme() {
    try {
      return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch (_) {
      return 'light';
    }
  }

  function effectiveTheme() {
    return document.documentElement.getAttribute('data-theme') || systemTheme();
  }

  function applyTheme(theme, persist) {
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* məxfilik rejimi */ }
    }
    updateThemeButton();
  }

  function updateThemeButton() {
    const btn = $('#themeToggle');
    if (!btn) return;
    const next = effectiveTheme() === 'dark' ? 'açıq' : 'tünd';
    btn.setAttribute('aria-label', 'Mövzunu dəyiş: ' + next + ' mövzuya keç');
    btn.setAttribute('title', next === 'tünd' ? 'Tünd mövzu' : 'Açıq mövzu');
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) { /* yoxdur */ }
    applyTheme(saved === 'light' || saved === 'dark' ? saved : null, false);

    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (!document.documentElement.getAttribute('data-theme')) updateThemeButton();
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onChange);
    } catch (_) { /* dəstəklənmir */ }
  }

  /* ─────────── Hadisələr ─────────── */
  function bindEvents() {
    // Brauzerin Back/Forward düymələri URL-dəki kataloq vəziyyətini bərpa edir.
    window.addEventListener('popstate', () => {
      const urlState = readUrl();
      renderCategoryState();
      renderProducts();
      const body = $('#dialogBody');
      const currentProduct = body && body.dataset.productId;
      if (urlState.product) {
        if (currentProduct !== urlState.product) {
          openProduct(urlState.product, { history: false, focusClose: false, keepFocus: true });
        }
      } else {
        const dialog = dialogEl();
        if (dialog && (dialog.open || dialog.hasAttribute('open'))) closeDialog();
      }
    });

    // Mövzu
    const themeBtn = $('#themeToggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        applyTheme(effectiveTheme() === 'dark' ? 'light' : 'dark', true);
      });
    }

    // Axtarış
    const searchInput = $('#searchInput');
    const searchClear = $('#searchClear');
    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.query = searchInput.value;
          renderCategoryState();
          renderProducts();
          syncUrl();
        }, 110);
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          clearTimeout(searchTimer);
          state.query = searchInput.value;
          renderCategoryState();
          renderProducts();
          syncUrl();
          const target = $('#catalog');
          if (target && target.scrollIntoView) {
            target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          }
        }
      });
    }
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        state.query = '';
        renderCategoryState();
        renderProducts();
        syncUrl();
      });
    }

    // Sıralama
    const sortSelect = $('#sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        state.sort = sortSelect.value;
        renderProducts();
        syncUrl();
      });
    }

    // Kateqoriya kartları (delegasiya)
    const catGrid = $('#categoryGrid');
    if (catGrid) {
      catGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-category]');
        if (!btn) return;
        const id = btn.getAttribute('data-category');
        // Eyni aktiv kateqoriyaya yenidən toxunmaq → bütün kataloq
        setCategory(state.category === id ? 'all' : id, { scroll: true });
      });
    }

    // Filtr çipləri
    const chipRow = $('#filterChips');
    if (chipRow) {
      chipRow.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-chip]');
        if (!btn) return;
        const id = btn.getAttribute('data-chip');
        setCategory(id === 'all' ? 'all' : id);
      });
    }

    // Footer kateqoriya linkləri
    const footerCats = $('#footerCategories');
    if (footerCats) {
      footerCats.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-category-link]');
        if (!btn) return;
        setCategory(btn.getAttribute('data-category-link'), { scroll: true });
      });
    }

    // Boş vəziyyətdə sıfırlama
    const resetEmpty = $('#resetFiltersEmpty');
    if (resetEmpty) resetEmpty.addEventListener('click', resetFilters);

    // Məhsul kartına klik → pəncərə
    ['#productGrid', '#featuredRow'].forEach((sel) => {
      const root = $(sel);
      if (!root) return;
      root.addEventListener('click', (e) => {
        const openBtn = e.target.closest('[data-open-product]');
        if (!openBtn) return;
        openProduct(openBtn.getAttribute('data-open-product'));
      });
    });

    // Dialog
    const dialog = dialogEl();
    if (dialog) {
      const closeBtn = $('#dialogClose');
      if (closeBtn) closeBtn.addEventListener('click', closeDialog);
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) closeDialog();
      });
      dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        closeDialog();
      });
      dialog.addEventListener('close', () => onDialogClosed(true));

      const body = $('#dialogBody');
      if (body) {
        body.addEventListener('click', (e) => {
          const thumb = e.target.closest('[data-thumb]');
          if (thumb) {
            const all = $$('[data-thumb]', body);
            setGalleryImage(thumb.getAttribute('data-thumb'), all.indexOf(thumb));
            return;
          }
          const shareBtn = e.target.closest('[data-share]');
          if (shareBtn) {
            const currentId = body.dataset.productId;
            if (currentId) shareProduct(currentId);
            return;
          }
          const orderBtn = e.target.closest('[data-order-contact]');
          if (orderBtn) {
            closeDialog();
            const contact = $('#contactInfo');
            const note = $('[data-contact-empty]');
            if (contact && contact.scrollIntoView) {
              contact.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            }
            if (note && !note.hidden) {
              toast('Əlaqə məlumatları tezliklə əlavə olunacaq');
            } else {
              toast('Sifariş üçün bizimlə əlaqə saxlayın');
            }
          }
        });
      }
    }

    // Esc ilə bağlanma (showModal olmayan mühitlər üçün)
    document.addEventListener('keydown', (e) => {
      const d = dialogEl();
      if (e.key === 'Escape' && d && d.hasAttribute('open') && typeof d.showModal !== 'function') {
        closeDialog();
      }
    });

    // Header kölgəsi
    const header = $('.site-header');
    if (header) {
      const onScroll = () => header.classList.toggle('is-scrolled', (window.scrollY || window.pageYOffset || 0) > 8);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    // Mobil naviqasiyada aktiv bölmə (scrollspy)
    const mobileNavLinks = $$('.mobile-nav a');
    if (mobileNavLinks.length && typeof IntersectionObserver === 'function') {
      const linkBySection = new Map();
      mobileNavLinks.forEach((a) => {
        const id = (a.getAttribute('href') || '').replace(/^#/, '');
        const section = id && document.getElementById(id);
        if (section) linkBySection.set(section, a);
      });
      const setCurrent = (link) => {
        mobileNavLinks.forEach((a) => {
          a.classList.toggle('is-current', a === link);
          if (a === link) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      };
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setCurrent(linkBySection.get(entry.target) || null);
          });
        },
        { rootMargin: '-40% 0px -55% 0px', threshold: 0 }
      );
      linkBySection.forEach((_, section) => observer.observe(section));
    }
  }

  /* ─────────── Başlanğıc ─────────── */
  function init() {
    const urlState = readUrl();
    initTheme();
    renderStoreInfo();
    renderStats();
    renderCategories();
    renderChips();
    renderCategoryState();
    renderFeatured();
    renderProducts();
    bindEvents();

    if (urlState.product) {
      openProduct(urlState.product, { history: false });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Testlər və gələcək genişləndirmələr üçün kiçik API
  window.FidanApp = {
    state,
    formatPrice,
    discountPercent,
    productImages,
    getVisibleProducts,
    openProduct,
    closeDialog,
    setCategory,
    resetFilters,
    refresh() {
      renderStats();
      renderCategories();
      renderChips();
      renderCategoryState();
      renderFeatured();
      renderProducts();
    },
  };
})();
