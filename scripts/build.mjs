#!/usr/bin/env node
/**
 * FİDAN STORE — index.html və dist/index.html üçün ehtiyat (fallback) bloklarını yerləşdirir.
 *
 * Nə edir:
 *   - assets/favicon.svg → data:image/svg+xml URI
 *   - assets/css/styles.css (+ lokal .woff2 şriftləri base64) → <style id="fidan-inline-styles">
 *   - data/catalog.js → window.FIDAN_CATALOG yoxdursa işləyən ehtiyat <script>
 *   - assets/js/app.js → window.FidanApp yoxdursa işləyən ehtiyat <script>
 *
 * İKİ NÖV ÇIXIŞ HAZIRLAYIR:
 *   1) index.html (HTTP ilə verilən əsas səhifə)
 *        - Xarici assets/* və data/catalog.js istifadə olunur; məhsul şəkilləri
 *          loading="lazy" ilə xarici fayllardan yüklənir.
 *        - Məhsul şəkillərinin base64 ehtiyatı BURAYA YAZILMIR (həcmi şişirtməmək və
 *          lazy-load-u pozmamaq üçün). Şəkil yolu əlçatmaz olsa, sadəcə yer tutucu göstərilir.
 *   2) dist/index.html (tək-fayl / offline rejim)
 *        - Üstəlik bütün lokal məhsul şəkillərinin data-URI ehtiyatını daşıyır, beləliklə
 *          fayl təkbaşına (file://, Android content://, oflayn) da tam işləyir.
 *
 * Məhsul şəkli budcəsi:
 *   - Böyük və ya ölçülü şəkillər base64 ilə kodlananda index.html-i (və dist-i) şişirdir.
 *     Bu səbəbdən build zamanı hər məhsul şəkli üçün ölçü/bayt budcəsi yoxlanır və
 *     aşılıbsa XƏBƏRDARLIQ verilir (--strict ilə xəta kimi dayandırıla bilər).
 *
 * İstifadə:
 *   npm run build           (index.html + dist/index.html yeniləyir)
 *   npm run check:build     (sinxronluğu yoxlayır, fayla yazmır)
 *   node scripts/build.mjs --strict   (budcə aşılırsa 1 ilə çıxır)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const DIST_PATH = path.join(ROOT, 'dist', 'index.html');
const CSS_PATH = path.join(ROOT, 'assets/css/styles.css');
const CATALOG_PATH = path.join(ROOT, 'data/catalog.js');
const APP_PATH = path.join(ROOT, 'assets/js/app.js');
const FAVICON_PATH = path.join(ROOT, 'assets/favicon.svg');
const require = createRequire(import.meta.url);

const CHECK_ONLY = process.argv.includes('--check');
const STRICT = process.argv.includes('--strict');

// Məhsul şəkli budcəsi — base64 ilə kodlananda həcmi təxminən 1.33× böyüyür.
const IMAGE_BUDGET = {
  maxBytes: 150 * 1024, // tək şəkil üçün maksimal fayl ölçüsü (~150 KB)
  maxDim: 1200, // tək şəklin maksimal eni/hündürlüyü (px)
  maxTotalInlineBytes: 1024 * 1024, // dist/index.html daxilindəki ümumi base64 şəkil həcmi (~1 MB)
};

function escapeInlineScript(code) {
  return code
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--');
}

function buildFaviconTag() {
  const svg = fs.readFileSync(FAVICON_PATH, 'utf8').trim().replace(/\s+/g, ' ');
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
  return `<link rel="icon" href="data:image/svg+xml,${encoded}" type="image/svg+xml">`;
}

function buildInlineStyles() {
  let css = fs.readFileSync(CSS_PATH, 'utf8');
  if (/<\/style/i.test(css)) {
    throw new Error('assets/css/styles.css daxilində "</style" tapıldı; inline yerləşdirmə təhlükəsiz deyil.');
  }
  css = css.replace(/url\((['"]?)\.\.\/fonts\/([^'")]+)\1\)/g, (_match, quote, file) => {
    const fontPath = path.join(ROOT, 'assets/fonts', file);
    if (!fs.existsSync(fontPath)) {
      throw new Error(`Şrift faylı tapılmadı: ${fontPath}`);
    }
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.woff2' ? 'font/woff2' : ext === '.woff' ? 'font/woff' : 'application/octet-stream';
    const b64 = fs.readFileSync(fontPath).toString('base64');
    return `url(${quote}data:${mime};base64,${b64}${quote})`;
  });
  if (/\.\.\/fonts\//.test(css)) {
    throw new Error('Inline CSS daxilində əvəz olunmamış ../fonts/ yolu qaldı.');
  }
  return `<style id="fidan-inline-styles">\n${css.trimEnd()}\n</style>`;
}

const mimeByExtension = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

/**
 * Kataloqdakı bütün lokal məhsul şəkillərini tapıb { src: dataURI } obyektini qaytarır.
 * Yalnız mövcud, yerli (data:/http(s):// olmayan) və tanınan tipdə olan şəkillər götürülür.
 */
function collectImageFallbacks() {
  const catalog = require(CATALOG_PATH);
  const fallbacks = {};

  for (const product of Array.isArray(catalog.products) ? catalog.products : []) {
    if (!product) continue;
    const raw = product.image != null ? product.image : product.images;
    const images = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    for (const image of images) {
      const src = typeof image === 'string'
        ? image.trim()
        : image && typeof image.src === 'string'
          ? image.src.trim()
          : '';
      if (!src || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) continue;

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(src.split(/[?#]/, 1)[0]);
      } catch {
        continue;
      }
      const relativePath = decodedPath.replace(/\\/g, '/').replace(/^\/+/, '');
      const filePath = path.resolve(ROOT, relativePath);
      if (filePath === ROOT || !filePath.startsWith(ROOT + path.sep)) continue;

      const mime = mimeByExtension[path.extname(filePath).toLowerCase()];
      if (!mime) continue;
      let stat;
      try {
        stat = fs.statSync(filePath);
      } catch {
        continue;
      }
      if (!stat.isFile()) continue;

      fallbacks[src] = `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
    }
  }

  return fallbacks;
}

function buildInlineCatalog() {
  const code = escapeInlineScript(fs.readFileSync(CATALOG_PATH, 'utf8')).trimEnd();
  return `<script id="fidan-inline-catalog">\nif (!window.FIDAN_CATALOG) {\n${code}\n}\n</script>`;
}

function buildInlineImages(include) {
  if (!include) return '';
  const fallbacks = collectImageFallbacks();
  return `<script id="fidan-inline-images">\nwindow.FIDAN_IMAGE_FALLBACKS = ${escapeInlineScript(JSON.stringify(fallbacks))};\n</script>`;
}

function buildInlineApp() {
  const code = escapeInlineScript(fs.readFileSync(APP_PATH, 'utf8')).trimEnd();
  return `<script id="fidan-inline-app">\nif (!window.FidanApp) {\n${code}\n}\n</script>`;
}

/**
 * Şəkil buferindən en/hündürlük oxuyur (JPEG, PNG, GIF, WebP). Bilinməyənsə null.
 */
function imageDimensions(buf) {
  try {
    const sig = buf.subarray(0, 8).toString('hex');
    // PNG: IHDR — width @16 (u32 BE), height @20 (u32 BE)
    if (sig.startsWith('89504e47')) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // GIF: width @6 (u16 LE), height @8 (u16 LE)
    if (sig.startsWith('47494638')) {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    // WebP: 'RIFF'....'WEBP'
    if (sig.startsWith('52494646') && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      const fmt = buf.subarray(12, 16).toString('ascii');
      if (fmt === 'VP8 ') {
        return { width: buf.readUInt16LE(26) + 1, height: buf.readUInt16LE(28) + 1 };
      }
      if (fmt === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (fmt === 'VP8X') {
        return {
          width: (buf.readUInt32LE(24) & 0xffffff) + 1,
          height: (buf.readUInt32LE(28) & 0xffffff) + 1,
        };
      }
      return null;
    }
    // JPEG: SOF0–SOF15 (C4, C8, CC istisna) markerindən
    if (sig.startsWith('ffd8ff')) {
      let off = 2;
      while (off + 9 < buf.length) {
        if (buf[off] !== 0xff) { off++; continue; }
        const marker = buf[off + 1];
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
        }
        const len = buf.readUInt16BE(off + 2);
        off += 2 + len;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Məhsul şəkillərinin ölçü/bayt budcəsini yoxlayır. Aşılırsa XƏBƏRDARLIQ çap edir.
 * Qayitsın: { warned: boolean, totalInlineBytes: number }
 */
function checkImageBudgets() {
  const catalog = require(CATALOG_PATH);
  const warned = [];
  let totalInlineBytes = 0;

  const visit = (src) => {
    if (!src || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return;
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(src.split(/[?#]/, 1)[0]);
    } catch {
      return;
    }
    const relativePath = decodedPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const filePath = path.resolve(ROOT, relativePath);
    if (filePath === ROOT || !filePath.startsWith(ROOT + path.sep)) return;
    if (!mimeByExtension[path.extname(filePath).toLowerCase()]) return;
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch {
      return;
    }
    if (!stat.isFile()) return;

    const bytes = stat.size;
    const dim = imageDimensions(fs.readFileSync(filePath));
    totalInlineBytes += Math.ceil(bytes * 4 / 3); // base64 şişməsi (təxmini)

    if (bytes > IMAGE_BUDGET.maxBytes) {
      warned.push(
        `  ⚠ ${src} — ${bytes > 1024 * 1024 ? (bytes / 1048576).toFixed(2) + ' MB' : (bytes / 1024).toFixed(1) + ' KB'} ` +
        `(budcə ${(IMAGE_BUDGET.maxBytes / 1024).toFixed(0)} KB-dan böyük). Şəkli 800–1000 px-ə kiçildib sıxışdırın.`
      );
    }
    if (dim && (dim.width > IMAGE_BUDGET.maxDim || dim.height > IMAGE_BUDGET.maxDim)) {
      warned.push(
        `  ⚠ ${src} — ${dim.width}×${dim.height} px (budcə ${IMAGE_BUDGET.maxDim} px-dan böyük). ` +
        `Ölçünü kiçildin (məs. 1000 px-ə).`
      );
    }
  };

  for (const product of Array.isArray(catalog.products) ? catalog.products : []) {
    if (!product) continue;
    const raw = product.image != null ? product.image : product.images;
    const images = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    for (const image of images) {
      const src = typeof image === 'string' ? image.trim() : image && typeof image.src === 'string' ? image.src.trim() : '';
      visit(src);
    }
  }

  if (warned.length) {
    console.log('\n⚠ Məhsul şəkli budcəsi aşıldı (base64 ilə kodlananda dist/index.html şişir):');
    warned.forEach((w) => console.log(w));
    if (STRICT) {
      throw new Error(`${warned.length} məhsul şəkli budcəsini aşıb (--strict).`);
    }
  }

  if (totalInlineBytes > IMAGE_BUDGET.maxTotalInlineBytes) {
    const msg =
      `  ⚠ Bütün məhsul şəkillərinin base64 həcmi təxminən ${(totalInlineBytes / 1048576).toFixed(2)} MB ` +
      `(budcə ${(IMAGE_BUDGET.maxTotalInlineBytes / 1048576).toFixed(0)} MB). dist/index.html çox böyük ola bilər.`;
    console.log(msg);
    if (STRICT) throw new Error('Ümumi şəkil budcəsi aşıldı (--strict).');
  }

  return { warned: warned.length > 0, totalInlineBytes };
}

function replaceBlock(html, name, innerContent) {
  const start = `<!-- FIDAN:${name}:START -->`;
  const end = `<!-- FIDAN:${name}:END -->`;
  const re = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`);
  if (!re.test(html)) {
    throw new Error(`index.html daxilində marker tapılmadı: ${start} … ${end}`);
  }
  const replacement = innerContent
    ? `${start}\n  ${innerContent}\n  ${end}`
    : `${start}\n  ${end}`;
  return html.replace(re, () => replacement);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** HTTP shell-in surətindən offline dist hazırlayır (bütün fallback-lar daxil). */
function buildDist(indexHtml) {
  let offline = indexHtml;
  offline = replaceBlock(offline, 'INLINE-STYLES', buildInlineStyles());
  offline = replaceBlock(offline, 'INLINE-CATALOG', buildInlineCatalog());
  offline = replaceBlock(offline, 'INLINE-APP', buildInlineApp());
  offline = replaceBlock(offline, 'INLINE-IMAGES', buildInlineImages(true));
  return offline;
}

const current = fs.readFileSync(INDEX_PATH, 'utf8');

// HTTP shell: cacheable external assets only; no duplicate inline CSS/JS/catalog.
let next = current;
next = replaceBlock(next, 'FAVICON', buildFaviconTag());
next = replaceBlock(next, 'INLINE-STYLES', '');
next = replaceBlock(next, 'INLINE-CATALOG', '');
next = replaceBlock(next, 'INLINE-IMAGES', '');
next = replaceBlock(next, 'INLINE-APP', '');

// Məhsul şəkli budcə yoxlaması (xəbərdarlıq üçün).
checkImageBudgets();

const distCurrent = fs.existsSync(DIST_PATH) ? fs.readFileSync(DIST_PATH, 'utf8') : null;
const nextDist = buildDist(next);

if (CHECK_ONLY) {
  if (next !== current || (distCurrent !== null && nextDist !== distCurrent)) {
    console.error('index.html / mövcud dist/index.html ehtiyat blokları mənbə faylları ilə sinxron deyil. `npm run build` işə salın.');
    process.exit(1);
  }
  console.log(distCurrent === null
    ? '✓ index.html mənbə faylları ilə tam sinxrondur (dist hələ yaradılmayıb).'
    : '✓ index.html və dist/index.html mənbə faylları ilə tam sinxrondur.');
} else {
  if (next !== current) {
    fs.writeFileSync(INDEX_PATH, next, 'utf8');
  }
  fs.mkdirSync(path.dirname(DIST_PATH), { recursive: true });
  if (nextDist !== distCurrent) {
    fs.writeFileSync(DIST_PATH, nextDist, 'utf8');
  }
  const idxKb = (Buffer.byteLength(next, 'utf8') / 1024).toFixed(1);
  const distKb = (Buffer.byteLength(nextDist, 'utf8') / 1024).toFixed(1);
  console.log(`✓ index.html yeniləndi (${idxKb} KB — şəkil base64-siz, HTTP üçün).`);
  console.log(`✓ dist/index.html yaradıldı (${distKb} KB — tək-fayl/offline rejim, şəkil ehtiyatları ilə).`);
}
