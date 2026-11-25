/* Проверка генератора PDF (pdf.js) без браузера.
   Запуск: node test-pdf.js
   Берёт функцию buildPdf, собирает файл из настоящих JPEG
   и разбирает результат обратно — как это сделал бы просмотрщик PDF. */

const fs = require('fs');
const path = require('path');

const dir = __dirname;
const pdfSrc = fs.readFileSync(path.join(dir, 'pdf.js'), 'utf8');

// Достаём только buildPdf: остальное в pdf.js требует DOM
const { buildPdf } = new Function(pdfSrc + '\nreturn { buildPdf };')();

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  OK   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}

// --- тестовые JPEG ---
const jpegPath = path.join(dir, '_test_page.jpg');
if (!fs.existsSync(jpegPath)) {
  console.log('  (нет _test_page.jpg — создай его через make_test_jpeg.py)');
  process.exit(2);
}
const JPEG = fs.readFileSync(jpegPath);

function makePages(n) {
  const pages = [];
  for (let i = 0; i < n; i++) pages.push({ bytes: JPEG, w: 1240, h: 1754 });
  return pages;
}

console.log('=== 1. Структура файла ===');
const bytes = buildPdf(makePages(2));
const text = Buffer.from(bytes).toString('latin1');

check('начинается с %PDF-1.4', text.startsWith('%PDF-1.4'));
check('заканчивается на %%EOF', text.trimEnd().endsWith('%%EOF'));
check('есть каталог /Catalog', text.includes('/Type /Catalog'));
check('есть дерево страниц /Pages', text.includes('/Type /Pages'));
check('есть /Count 2', text.includes('/Count 2'));
check('есть две страницы /Type /Page', (text.match(/\/Type \/Page[^s]/g) || []).length === 2);
check('картинки встроены как DCTDecode (JPEG)', (text.match(/\/DCTDecode/g) || []).length === 2);
check('размер листа A4 в MediaBox', text.includes('/MediaBox [0 0 595.28 841.89]'));
check('есть таблица xref', text.includes('\nxref\n'));
check('есть startxref', text.includes('startxref'));
check('есть trailer с /Root', /trailer\s*<<[^>]*\/Root 1 0 R/.test(text));

console.log('\n=== 2. Таблица ссылок (xref) корректна ===');
// Достаём все смещения из xref и проверяем, что по ним реально начинаются объекты
const xrefMatch = text.match(/xref\s+0 (\d+)\s+([\s\S]*?)trailer/);
check('xref найден', !!xrefMatch);
if (xrefMatch) {
  const count = parseInt(xrefMatch[1], 10);
  const entries = xrefMatch[2].trim().split('\n');
  check('число записей xref = ' + count, entries.length === count, entries.length);
  check('первая запись — свободный объект', entries[0].startsWith('0000000000 65535 f'));

  let bad = [];
  for (let i = 1; i < entries.length; i++) {
    const off = parseInt(entries[i].slice(0, 10), 10);
    const expect = i + ' 0 obj';
    const actual = text.substr(off, expect.length);
    if (actual !== expect) bad.push('obj ' + i + ': ожидалось "' + expect + '", получено "' + actual + '"');
  }
  check('все смещения указывают на свои объекты', bad.length === 0, bad.join('; '));
}

console.log('\n=== 3. Разные количества страниц ===');
[1, 3, 5].forEach(n => {
  const b = buildPdf(makePages(n));
  const t = Buffer.from(b).toString('latin1');
  const cnt = (t.match(/\/Type \/Page[^s]/g) || []).length;
  check(n + ' стр.: в файле ' + cnt + ' страниц', cnt === n && t.includes('/Count ' + n));
});

console.log('\n=== 4. Байты картинки внутри файла целы ===');
const b1 = buildPdf(makePages(1));
const buf1 = Buffer.from(b1);
// JPEG начинается с FF D8 FF, заканчивается FF D9
const firstJpeg = buf1.indexOf(Buffer.from([0xFF, 0xD8, 0xFF]));
check('JPEG-заголовок FF D8 FF присутствует', firstJpeg > 0, firstJpeg);
const jpegInside = buf1.slice(firstJpeg, firstJpeg + JPEG.length);
check('встроенный JPEG идентичен исходному', Buffer.compare(jpegInside, JPEG) === 0);

console.log('\n=== 5. Ошибочные входные данные ===');
let threw = false;
try { buildPdf([]); } catch (e) { threw = true; }
check('пустой список страниц даёт понятную ошибку', threw);

console.log('\n=== 6. Файл записывается и читается ===');
const outPath = path.join(dir, '_test_out.pdf');
fs.writeFileSync(outPath, bytes);
const reread = fs.readFileSync(outPath);
check('размер файла совпадает после записи/чтения',
  reread.length === bytes.length, reread.length + ' vs ' + bytes.length);
check('файл не пустой', reread.length > 10000, reread.length + ' байт');
console.log('  размер: ' + (reread.length / 1024).toFixed(1) + ' KB');
fs.unlinkSync(outPath);

console.log('\n=== ИТОГ: ' + pass + ' OK, ' + fail + ' FAIL ===');
process.exit(fail === 0 ? 0 : 1);
