#!/usr/bin/env node
/**
 * FİDAN — index.html daxilinə tək-fayl (standalone) ehtiyat resurslarını yerləşdirir.
 *
 * Nə edir:
 *   - assets/favicon.svg → data:image/svg+xml URI
 *   - assets/css/styles.css (+ lokal .woff2 şriftləri base64) → <style id="fidan-inline-styles">
 *   - data/catalog.js → window.FIDAN_CATALOG yoxdursa işləyən ehtiyat <script>
 *   - assets/js/app.js → window.FidanApp yoxdursa işləyən ehtiyat <script>
 *
 * Beləliklə, index.html faylı təkbaşına (yükləmə, Android content://, file://, oflayn)
 * açıldıqda da tam dizayn, şriftlər və funksionallıqla işləyir; HTTP/server mühitində
 * isə xarici assets/* və data/catalog.js faylları üstünlük təşkil edir.
 *
 * İstifadə:
 *   npm run build           (index.html-i yeniləyir)
 *   npm run check:build     (sinxronluğu yoxlayır, fayla yazmır)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const CSS_PATH = path.join(ROOT, 'assets/css/styles.css');
const CATALOG_PATH = path.join(ROOT, 'data/catalog.js');
const APP_PATH = path.join(ROOT, 'assets/js/app.js');
const FAVICON_PATH = path.join(ROOT, 'assets/favicon.svg');

const CHECK_ONLY = process.argv.includes('--check');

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

function buildInlineCatalog() {
  const code = escapeInlineScript(fs.readFileSync(CATALOG_PATH, 'utf8')).trimEnd();
  return `<script id="fidan-inline-catalog">\nif (!window.FIDAN_CATALOG) {\n${code}\n}\n</script>`;
}

function buildInlineApp() {
  const code = escapeInlineScript(fs.readFileSync(APP_PATH, 'utf8')).trimEnd();
  return `<script id="fidan-inline-app">\nif (!window.FidanApp) {\n${code}\n}\n</script>`;
}

function replaceBlock(html, name, innerContent) {
  const start = `<!-- FIDAN:${name}:START -->`;
  const end = `<!-- FIDAN:${name}:END -->`;
  const re = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`);
  if (!re.test(html)) {
    throw new Error(`index.html daxilində marker tapılmadı: ${start} … ${end}`);
  }
  const replacement = `${start}\n  ${innerContent}\n  ${end}`;
  return html.replace(re, () => replacement);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const current = fs.readFileSync(INDEX_PATH, 'utf8');
let next = current;
next = replaceBlock(next, 'FAVICON', buildFaviconTag());
next = replaceBlock(next, 'INLINE-STYLES', buildInlineStyles());
next = replaceBlock(next, 'INLINE-CATALOG', buildInlineCatalog());
next = replaceBlock(next, 'INLINE-APP', buildInlineApp());

if (CHECK_ONLY) {
  if (next !== current) {
    console.error('index.html ehtiyat blokları mənbə faylları ilə sinxron deyil. `npm run build` işə salın.');
    process.exit(1);
  }
  console.log('✓ index.html mənbə faylları ilə tam sinxrondur.');
} else {
  if (next !== current) {
    fs.writeFileSync(INDEX_PATH, next, 'utf8');
  }
  const kb = (Buffer.byteLength(next, 'utf8') / 1024).toFixed(1);
  console.log(`✓ index.html yeniləndi (${kb} KB, tək-fayl rejimdə də tam işləyir).`);
}
