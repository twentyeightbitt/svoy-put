/* Проверка данных и честности подсчёта баллов.
   Запуск:  node test.js
   Файл data.js должен лежать рядом. */

const fs = require('fs');
const path = require('path');

const dataSrc = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const api = new Function(
  dataSrc + '\nreturn {CATS, PROFESSIONS, VACANCIES, SALARIES, QUESTIONS};'
)();
const { CATS, PROFESSIONS, VACANCIES, SALARIES, QUESTIONS } = api;

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  OK   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}

const catKeys = Object.keys(CATS);

console.log('=== 1. Базовые сущности ===');
check('направлений = 9', catKeys.length === 9, catKeys.length);
check('профессий столько же, сколько направлений',
  PROFESSIONS.length === catKeys.length, PROFESSIONS.length);
check('у каждой профессии есть цвет и иконка',
  PROFESSIONS.every(p => CATS[p.id] && CATS[p.id].color && CATS[p.id].icon));
check('у каждой профессии есть вузы',
  PROFESSIONS.every(p => Array.isArray(p.moscow) && p.moscow.length > 0));
check('зарплаты покрывают все направления',
  SALARIES.length === catKeys.length && SALARIES.every(s => CATS[s.cat]));
check('вакансий больше 20', VACANCIES.length > 20, VACANCIES.length);
check('у каждой вакансии корректная категория',
  VACANCIES.every(v => CATS[v.cat]),
  VACANCIES.filter(v => !CATS[v.cat]).map(v => v.title).join(', '));
check('у каждой вакансии есть поисковый запрос',
  VACANCIES.every(v => v.search && v.search.length > 0));

console.log('\n=== 2. Вопросы теста ===');
const full = QUESTIONS.length;
const short = QUESTIONS.filter(q => q.short).length;
console.log('  вопросов всего: ' + full + ', в экспрессе: ' + short);
check('экспресс-режим содержит 20 вопросов', short === 20, short);
check('полный тест длиннее экспресса', full > short);
check('у всех вопросов минимум 3 варианта', QUESTIONS.every(q => q.opts.length >= 3));
check('все категории в вариантах существуют',
  QUESTIONS.every(q => q.opts.every(o => CATS[o.c])),
  QUESTIONS.flatMap(q => q.opts).filter(o => !CATS[o.c]).map(o => o.c).join(','));
check('нет пустых текстов вопросов',
  QUESTIONS.every(q => q.q && q.q.trim().length > 3));
check('нет пустых текстов вариантов',
  QUESTIONS.every(q => q.opts.every(o => o.t && o.t.trim())));
check('у всех вариантов есть эмодзи',
  QUESTIONS.every(q => q.opts.every(o => o.e)));

const texts = QUESTIONS.map(q => q.q);
const dupes = texts.filter((t, i) => texts.indexOf(t) !== i);
check('нет одинаковых вопросов', dupes.length === 0, dupes.join(' | '));

console.log('\n=== 3. Все сферы представлены в обоих режимах ===');
const fullCats = new Set(QUESTIONS.flatMap(q => q.opts.map(o => o.c)));
const shortCats = new Set(QUESTIONS.filter(q => q.short).flatMap(q => q.opts.map(o => o.c)));
check('в полном тесте есть все 9 сфер', fullCats.size === 9, fullCats.size);
check('в экспрессе есть все 9 сфер', shortCats.size === 9, shortCats.size);

console.log('\n=== 4. Баланс вариантов по сферам (для справки) ===');
const slots = {};
catKeys.forEach(k => slots[k] = 0);
QUESTIONS.forEach(q => q.opts.forEach(o => slots[o.c]++));
catKeys.forEach(k => console.log('  ' + CATS[k].name.padEnd(26) + ' вариантов: ' + slots[k]));
const svals = catKeys.map(k => slots[k]);
const spread = (Math.max(...svals) / Math.min(...svals)).toFixed(2);
console.log('  разброс max/min = ' + spread + '  (именно его и выравнивает нормировка)');

console.log('\n=== 5. Честность подсчёта ===');
// Копия computeScores из app.js (проверяем математику, а не текст функции)
function computeScores(questions, answers) {
  const raw = {}, avail = {};
  catKeys.forEach(k => { raw[k] = 0; avail[k] = 0; });
  questions.forEach((q, qi) => {
    new Set(q.opts.map(o => o.c)).forEach(k => avail[k]++);
    const idx = answers[qi];
    if (idx !== null && idx !== undefined && q.opts[idx]) raw[q.opts[idx].c]++;
  });
  const pct = {};
  catKeys.forEach(k => pct[k] = avail[k] ? (raw[k] / avail[k]) * 100 : 0);
  return { raw, avail, pct };
}

// «Идеальный» профориентант: всегда выбирает свою сферу -> должен получить 100%
console.log('  потолок балла при идеальном выборе:');
let ceilingOk = true;
catKeys.forEach(k => {
  const answers = QUESTIONS.map(q => q.opts.findIndex(o => o.c === k));
  const s = computeScores(QUESTIONS, answers);
  const v = s.pct[k];
  if (v < 99.999) ceilingOk = false;
  console.log('    ' + CATS[k].name.padEnd(26) + v.toFixed(1) + '%');
});
check('у всех сфер потолок ровно 100% (равные условия)', ceilingOk);

// Медицина не должна быть в проигрыше — раньше у неё было в 2 раза меньше вариантов
const aMed = QUESTIONS.map(q => q.opts.findIndex(o => o.c === 'med'));
const aIt = QUESTIONS.map(q => q.opts.findIndex(o => o.c === 'it'));
const sMed = computeScores(QUESTIONS, aMed);
const sIt = computeScores(QUESTIONS, aIt);
console.log('  "выбираю всегда медицину": med=' + sMed.pct.med.toFixed(0) + '%, it=' + sMed.pct.it.toFixed(0) + '%');
console.log('  "выбираю всегда IT":       it=' + sIt.pct.it.toFixed(0) + '%, med=' + sIt.pct.med.toFixed(0) + '%');
check('медицина может получить максимум', sMed.pct.med > 99.9);
check('IT может получить максимум', sIt.pct.it > 99.9);
check('выбор медицины не поднимает IT', sMed.pct.it < 10, sMed.pct.it.toFixed(1) + '%');

// Экспресс-режим тоже честный
const shortQs = QUESTIONS.filter(q => q.short);
let shortOk = true;
catKeys.forEach(k => {
  const answers = shortQs.map(q => q.opts.findIndex(o => o.c === k));
  const s = computeScores(shortQs, answers);
  if (s.pct[k] < 99.999) shortOk = false;
});
check('в экспрессе потолок тоже 100% у всех сфер', shortOk);

console.log('\n=== 6. Ранжирование ===');
function rank(scores) {
  return catKeys
    .map(k => [k, scores.pct[k], scores.raw[k]])
    .filter(e => e[2] > 0)
    .sort((a, b) => b[1] - a[1] || b[2] - a[2]);
}
// Половина ответов — медицина, половина — инженерия
const mixed = QUESTIONS.map((q, i) => q.opts.findIndex(o => o.c === (i % 2 === 0 ? 'med' : 'eng')));
const r = rank(computeScores(QUESTIONS, mixed));
check('в топе только те сферы, что выбирал человек',
  r.every(e => e[0] === 'med' || e[0] === 'eng'), r.map(e => e[0]).join(','));
check('медицина и инженерия делят первые два места', r.length === 2, r.length);
console.log('  ' + r.map(e => CATS[e[0]].name + ' = ' + e[1].toFixed(0) + '%').join('   |   '));

// Пустой тест (ничего не выбрано) не должен падать
const empty = computeScores(QUESTIONS, new Array(full).fill(null));
check('пустой результат не ломает подсчёт',
  catKeys.every(k => empty.pct[k] === 0) && rank(empty).length === 0);

console.log('\n=== ИТОГ: ' + pass + ' OK, ' + fail + ' FAIL ===');
process.exit(fail === 0 ? 0 : 1);
