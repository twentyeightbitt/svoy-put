/* ============================================================
   pdf.js — генерация настоящего PDF-файла силами браузера.
   Без внешних библиотек, без интернета — работает офлайн.

   Идея в три шага:
   1) Отчёт рисуем на <canvas> в разрешении 150 DPI (лист A4).
      Canvas умеет выводить кириллицу системным шрифтом, поэтому
      русский текст в PDF получается правильным (у базовых шрифтов
      PDF, вроде Helvetica, кириллицы нет — именно поэтому такой путь).
   2) Каждую готовую страницу превращаем в JPEG.
   3) Собираем PDF-файл вручную: объекты, страницы, картинки,
      таблица xref — всё по спецификации PDF 1.4.
   4) Отдаём файл браузеру через Blob и ссылку download.
   ============================================================ */

/* ---------- Геометрия листа ---------- */
const A4 = { w: 595.28, h: 841.89 };      // размер A4 в пунктах (1 пункт = 1/72 дюйма)
const PDF_DPI = 150;
const PAGE_W = Math.round(A4.w / 72 * PDF_DPI);   // 1240 px
const PAGE_H = Math.round(A4.h / 72 * PDF_DPI);   // 1754 px
const PAD = 80;                           // поля
const BOTTOM = PAGE_H - 100;              // нижняя граница контента

const PDF_FONT = '"Golos Text", "Segoe UI", Arial, sans-serif';

const C = {
  blueDark: '#083A75',
  blue:     '#0B4F9E',
  red:      '#E31E24',
  text:     '#1A1A1A',
  muted:    '#5A6B7C',
  border:   '#DCE3EC',
  light:    '#F0F4FA',
  white:    '#FFFFFF'
};

/* ============================================================
   ЧАСТЬ 1. Сборка PDF из готовых JPEG-страниц
   Функция намеренно написана «чисто»: только байты, никакого DOM.
   Благодаря этому её можно проверить автотестом (см. test-pdf.js).
   ============================================================ */

function buildPdf(pages){
  if(!pages.length) throw new Error('Нет страниц для PDF');

  const enc = new TextEncoder();
  const parts = [];
  let length = 0;
  const offsets = [];          // смещение каждого объекта в файле

  function put(data){
    const bytes = (typeof data === 'string') ? enc.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  }

  // Заголовок файла + бинарный маркер (чтобы файл не испортили при передаче текстом)
  put('%PDF-1.4\n');
  put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

  const n = pages.length;
  const objCount = 2 + n * 3;  // 1 — каталог, 2 — дерево страниц, далее по 3 объекта на страницу

  // --- объект 1: каталог документа ---
  offsets[1] = length;
  put('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // --- объект 2: дерево страниц ---
  const kids = [];
  for(let i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
  offsets[2] = length;
  put('2 0 obj\n<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>\nendobj\n');

  // --- по три объекта на каждую страницу: страница, поток содержимого, картинка ---
  for(let i = 0; i < n; i++){
    const pageNum = 3 + i * 3;
    const contentNum = pageNum + 1;
    const imageNum = pageNum + 2;
    const img = pages[i];

    // сама страница: картинка растянута на весь лист
    offsets[pageNum] = length;
    put(pageNum + ' 0 obj\n<< /Type /Page /Parent 2 0 R ' +
        '/MediaBox [0 0 ' + A4.w + ' ' + A4.h + '] ' +
        '/Resources << /XObject << /Im0 ' + imageNum + ' 0 R >> >> ' +
        '/Contents ' + contentNum + ' 0 R >>\nendobj\n');

    // содержимое: матрица cm растягивает картинку 1:1 на формат A4
    const contentBytes = enc.encode('q\n' + A4.w + ' 0 0 ' + A4.h + ' 0 0 cm\n/Im0 Do\nQ\n');
    offsets[contentNum] = length;
    put(contentNum + ' 0 obj\n<< /Length ' + contentBytes.length + ' >>\nstream\n');
    put(contentBytes);
    put('endstream\nendobj\n');

    // картинка: JPEG встраивается как есть, /Filter /DCTDecode
    offsets[imageNum] = length;
    put(imageNum + ' 0 obj\n<< /Type /XObject /Subtype /Image ' +
        '/Width ' + img.w + ' /Height ' + img.h + ' ' +
        '/ColorSpace /DeviceRGB /BitsPerComponent 8 ' +
        '/Filter /DCTDecode /Length ' + img.bytes.length + ' >>\nstream\n');
    put(img.bytes);
    put('\nendstream\nendobj\n');
  }

  // --- таблица ссылок (xref) ---
  const xrefOffset = length;
  put('xref\n0 ' + (objCount + 1) + '\n');
  put('0000000000 65535 f \n');
  for(let num = 1; num <= objCount; num++){
    put(String(offsets[num]).padStart(10, '0') + ' 00000 n \n');
  }

  // --- трейлер ---
  put('trailer\n<< /Size ' + (objCount + 1) + ' /Root 1 0 R >>\n');
  put('startxref\n' + xrefOffset + '\n%%EOF\n');

  // склеиваем все куски в один массив байт
  const out = new Uint8Array(length);
  let pos = 0;
  for(const part of parts){
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

/* ============================================================
   ЧАСТЬ 2. Рисование отчёта на canvas (с постраничной разбивкой)
   ============================================================ */

function createDoc(){
  const pages = [];
  let ctx = null;
  let y = PAD;

  function newPage(){
    const cv = document.createElement('canvas');
    cv.width = PAGE_W;
    cv.height = PAGE_H;
    const c = cv.getContext('2d');
    c.fillStyle = C.white;
    c.fillRect(0, 0, PAGE_W, PAGE_H);
    c.textBaseline = 'alphabetic';
    pages.push(cv);
    ctx = c;
    y = PAD;
  }
  newPage();

  return {
    pages,
    get ctx(){ return ctx; },
    get y(){ return y; },
    set y(v){ y = v; },
    newPage,
    fits(h){ return y + h <= BOTTOM; },
    space(v){ y += v; }
  };
}

function setFont(ctx, size, weight){
  ctx.font = (weight || 400) + ' ' + size + 'px ' + PDF_FONT;
}

/* Разбивает строку на строки по ширине */
function wrapLines(ctx, text, maxWidth){
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for(const w of words){
    const test = line ? line + ' ' + w : w;
    if(ctx.measureText(test).width > maxWidth && line){
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if(line) lines.push(line);
  return lines;
}

/* Абзац с переносом слов и автоматическим переходом на новую страницу */
function paragraph(doc, text, opt){
  opt = opt || {};
  const size = opt.size || 26;
  const weight = opt.weight || 400;
  const color = opt.color || C.muted;
  const lh = Math.round(size * (opt.lh || 1.5));
  const indent = opt.indent || 0;
  const maxW = PAGE_W - PAD * 2 - indent;

  setFont(doc.ctx, size, weight);
  const lines = wrapLines(doc.ctx, text, maxW);

  for(const line of lines){
    if(!doc.fits(lh)) doc.newPage();
    const ctx = doc.ctx;
    setFont(ctx, size, weight);
    ctx.fillStyle = color;
    ctx.fillText(line, PAD + indent, doc.y + size * 0.8);
    doc.y += lh;
  }
  doc.y += (opt.after === undefined ? 10 : opt.after);
}

/* Заголовок раздела: цветной текст + необязательная линия под ним */
function sectionTitle(doc, text, opt){
  opt = opt || {};
  const size = opt.size || 30;
  const h = Math.round(size * 1.9) + (opt.rule ? 20 : 0);
  if(!doc.fits(h)) doc.newPage();

  const ctx = doc.ctx;
  setFont(ctx, size, 700);
  ctx.fillStyle = opt.color || C.blueDark;
  ctx.fillText(text, PAD, doc.y + size * 0.8);
  doc.y += Math.round(size * 1.3);

  if(opt.rule){
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, doc.y);
    ctx.lineTo(PAGE_W - PAD, doc.y);
    ctx.stroke();
    doc.y += 20;
  } else {
    doc.y += 16;
  }
}

/* Скруглённый прямоугольник (нужен для «карточек» направлений) */
function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/* Радар-диаграмма: сетка, оси, подписи, закрашенный многоугольник */
function drawRadarOn(ctx, cx, cy, radius, pct){
  const cats = Object.keys(CATS);
  const n = cats.length;
  const step = (Math.PI * 2) / n;

  // кольца сетки
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.5;
  for(let level = 1; level <= 4; level++){
    ctx.beginPath();
    const r = (radius / 4) * level;
    for(let i = 0; i < n; i++){
      const a = i * step - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // лучи и подписи
  ctx.font = '600 19px ' + PDF_FONT;
  ctx.textBaseline = 'middle';
  for(let i = 0; i < n; i++){
    const a = i * step - Math.PI / 2;
    const ex = cx + Math.cos(a) * radius;
    const ey = cy + Math.sin(a) * radius;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    const lx = cx + Math.cos(a) * (radius + 18);
    const ly = cy + Math.sin(a) * (radius + 18);
    const words = CATS[cats[i]].name.split(' ');
    const cos = Math.cos(a);
    ctx.fillStyle = C.muted;
    ctx.textAlign = cos > 0.25 ? 'left' : (cos < -0.25 ? 'right' : 'center');

    if(words.length > 1){
      const mid = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, mid).join(' '), lx, ly - 12);
      ctx.fillText(words.slice(mid).join(' '), lx, ly + 12);
    } else {
      ctx.fillText(words[0], lx, ly);
    }
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // сам многоугольник результата
  ctx.beginPath();
  for(let i = 0; i < n; i++){
    const val = Math.max(0, Math.min(100, pct[cats[i]] || 0));
    const r = (val / 100) * radius;
    const a = i * step - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(11, 79, 158, 0.22)';
  ctx.fill();
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 3;
  ctx.stroke();

  // точки в вершинах
  for(let i = 0; i < n; i++){
    const val = Math.max(0, Math.min(100, pct[cats[i]] || 0));
    const r = (val / 100) * radius;
    const a = i * step - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = C.red;
    ctx.fill();
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/* Шапка отчёта на первой странице */
function drawHeader(doc, model){
  const ctx = doc.ctx;

  // цветная полоса сверху
  const grad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  grad.addColorStop(0, C.blueDark);
  grad.addColorStop(1, C.red);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PAGE_W, 16);

  doc.y = PAD;

  setFont(ctx, 30, 800);
  ctx.fillStyle = C.red;
  ctx.fillText('СВОЙ ПУТЬ', PAD, doc.y + 26);
  doc.y += 50;

  setFont(ctx, 38, 700);
  ctx.fillStyle = C.blueDark;
  ctx.fillText('Результат профориентационного теста', PAD, doc.y + 30);
  doc.y += 54;

  setFont(ctx, 20, 400);
  ctx.fillStyle = C.muted;
  ctx.fillText(model.metaLine1, PAD, doc.y + 14);
  doc.y += 30;
  ctx.fillText(model.metaLine2, PAD, doc.y + 14);
  doc.y += 36;

  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, doc.y);
  ctx.lineTo(PAGE_W - PAD, doc.y);
  ctx.stroke();
  doc.y += 24;
}

/* Карточка одного направления из топ-3 */
function drawCatCard(doc, item, index){
  const innerPad = 26;
  const innerW = PAGE_W - PAD * 2 - innerPad * 2 - 12;

  // сначала считаем, сколько места займёт карточка
  setFont(doc.ctx, 26, 400);
  const descLines = wrapLines(doc.ctx, item.desc, innerW);
  setFont(doc.ctx, 21, 400);
  const uniLines = wrapLines(doc.ctx, 'Вузы: ' + item.unis, innerW);

  const height = innerPad * 2 + 40 + 16 + descLines.length * 37
               + 34 + 30 + uniLines.length * 31;

  if(!doc.fits(height)) doc.newPage();

  const top = doc.y;
  const ctx = doc.ctx;

  // рамка карточки
  ctx.fillStyle = '#FBFCFE';
  roundRect(ctx, PAD, top, PAGE_W - PAD * 2, height, 10);
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  roundRect(ctx, PAD, top, PAGE_W - PAD * 2, height, 10);
  ctx.stroke();

  // цветная полоска слева
  ctx.fillStyle = item.color;
  ctx.fillRect(PAD, top + 12, 6, height - 24);

  let y = top + innerPad;

  // заголовок карточки и процент справа
  setFont(ctx, 28, 700);
  ctx.fillStyle = C.blueDark;
  ctx.fillText((index + 1) + '. ' + item.name, PAD + innerPad, y + 24);

  const badge = Math.round(item.pct) + '%';
  setFont(ctx, 22, 700);
  const bw = ctx.measureText(badge).width + 30;
  ctx.fillStyle = C.light;
  roundRect(ctx, PAGE_W - PAD - innerPad - bw, y + 2, bw, 34, 17);
  ctx.fill();
  ctx.fillStyle = C.blue;
  ctx.textAlign = 'center';
  ctx.fillText(badge, PAGE_W - PAD - innerPad - bw / 2, y + 26);
  ctx.textAlign = 'left';

  y += 52;

  // описание
  setFont(ctx, 26, 400);
  ctx.fillStyle = C.muted;
  for(const line of descLines){
    ctx.fillText(line, PAD + innerPad, y + 20);
    y += 37;
  }

  y += 12;

  // зарплата и спрос
  setFont(ctx, 22, 600);
  ctx.fillStyle = C.text;
  ctx.fillText('Зарплата: ' + item.salary, PAD + innerPad, y + 16);
  y += 32;

  // вузы
  setFont(ctx, 21, 400);
  ctx.fillStyle = C.muted;
  for(const line of uniLines){
    ctx.fillText(line, PAD + innerPad, y + 16);
    y += 31;
  }

  doc.y = top + height + 18;
}

/* Номера страниц внизу — рисуем после того, как все страницы готовы */
function drawFooters(pages, model){
  pages.forEach((cv, i) => {
    const ctx = cv.getContext('2d');
    const y = PAGE_H - 62;

    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, y - 20);
    ctx.lineTo(PAGE_W - PAD, y - 20);
    ctx.stroke();

    setFont(ctx, 17, 400);
    ctx.fillStyle = C.muted;
    ctx.fillText(model.footerLeft, PAD, y + 4);

    ctx.textAlign = 'right';
    ctx.fillText('Стр. ' + (i + 1) + ' из ' + pages.length, PAGE_W - PAD, y + 4);
    ctx.textAlign = 'left';
  });
}

/* Главная функция: строит страницы отчёта и возвращает массив canvas */
async function buildReportPages(model){
  if(document.fonts && document.fonts.ready){
    try { await document.fonts.ready; } catch(e) { /* шрифт не критичен */ }
  }

  const doc = createDoc();

  drawHeader(doc, model);

  // --- радар ---
  sectionTitle(doc, 'Твои склонности', { rule: true });
  const radarH = 700;
  if(!doc.fits(radarH)) doc.newPage();
  drawRadarOn(doc.ctx, PAGE_W / 2, doc.y + 330, 260, model.pct);
  doc.y += radarH;
  doc.space(10);

  // --- краткий вывод ---
  paragraph(doc, model.insight, { size: 25, color: C.text, lh: 1.55, after: 22 });

  // --- топ-3 ---
  sectionTitle(doc, 'Топ-3 подходящих направления', { rule: true });
  model.top.forEach((item, i) => drawCatCard(doc, item, i));

  // --- дополнительные сферы ---
  if(model.secondary.length){
    sectionTitle(doc, 'Также может подойти', { size: 26 });
    paragraph(doc, model.secondary.join(', '), { size: 24, after: 14 });
  }

  // --- пояснение методики ---
  sectionTitle(doc, 'Как считается результат', { size: 26 });
  paragraph(doc,
    'Балл по каждой сфере — это доля совпадений: сколько раз ты выбрал эту сферу, ' +
    'делённое на число вопросов, где она вообще встречалась. Поэтому у всех направлений ' +
    'равные условия, и ни одно не получает преимущество из-за того, что чаще попадалось в вариантах.',
    { size: 21, lh: 1.5, after: 16 });

  drawFooters(doc.pages, model);
  return doc.pages;
}

/* Превращает canvas в JPEG-байты */
function canvasToJpeg(canvas, quality){
  const dataUrl = canvas.toDataURL('image/jpeg', quality || 0.9);
  const b64 = dataUrl.split(',')[1];
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for(let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* Сохраняет байты как файл на компьютер пользователя */
function saveFile(bytes, filename, mime){
  const blob = new Blob([bytes], { type: mime || 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}

/* Собирает данные отчёта из состояния теста */
function buildReportModel(){
  const s = testState;
  const scores = computeScores(s.questions, s.answers);
  const ranked = rankScores(scores);
  const top = ranked.slice(0, 3);
  const secondary = ranked.slice(3, 6);
  const total = s.questions.length;
  const shortCount = QUESTIONS.filter(q => q.short).length;
  const modeName = s.mode === 'short'
    ? 'Экспресс (' + shortCount + ' вопросов)'
    : 'Полный (' + QUESTIONS.length + ' вопросов)';

  const date = new Date().toLocaleDateString('ru-RU');
  const close = top.length > 1 && (top[0][1] - top[1][1]) <= 5;
  const insight = close
    ? 'Тебе подходит сразу несколько сфер: разница между ними небольшая. Это нормально — посмотри все варианты и попробуй каждый на практике.'
    : 'Больше всего тебе подходит сфера «' + CATS[top[0][0]].name + '». Начни изучать её в первую очередь.';

  return {
    mode: s.mode,
    date,
    total,
    pct: scores.pct,
    insight,
    top: top.map(([cat, pct]) => {
      const p = PROFESSIONS.find(x => x.id === cat);
      return {
        name: CATS[cat].name,
        color: CATS[cat].color,
        pct,
        desc: p.desc,
        salary: p.salary,
        unis: p.moscow.slice(0, 4).join(', ')
      };
    }),
    secondary: secondary.map(([cat]) => CATS[cat].name),
    metaLine1: 'Режим: ' + modeName + '   ·   Дата: ' + date,
    metaLine2: 'Всего вопросов: ' + total + '   ·   Отвечено: ' + s.answers.filter(a => a !== null).length,
    footerLeft: 'Свой путь · учебный профориентационный проект · ' + date
  };
}

/* Кнопка «Скачать PDF»: собирает и сохраняет файл */
async function downloadTestPdf(){
  if(!testState.finished){
    if(typeof showToast === 'function') showToast('Сначала пройди тест до конца');
    return;
  }
  const btn = document.getElementById('btnDownloadPdf');
  const oldText = btn ? btn.textContent : '';
  if(btn){ btn.disabled = true; btn.textContent = '⏳ Готовим PDF…'; }

  try {
    const model = buildReportModel();
    const pages = await buildReportPages(model);
    const images = pages.map(cv => ({
      bytes: canvasToJpeg(cv, 0.9),
      w: cv.width,
      h: cv.height
    }));
    const pdfBytes = buildPdf(images);

    const d = new Date();
    const stamp = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
    saveFile(pdfBytes, 'Свой-путь_результат-' + stamp + '.pdf', 'application/pdf');

    if(typeof showToast === 'function') showToast('📥 PDF сохранён в загрузки');
  } catch(err){
    console.error(err);
    if(typeof showToast === 'function') showToast('Не получилось создать PDF: ' + err.message);
  } finally {
    if(btn){ btn.disabled = false; btn.textContent = oldText; }
  }
}
