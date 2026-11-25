/* ============================================================
   Свой путь — логика приложения (app.js)
   Работает вместе с data.js (данные) и styles.css (внешний вид).
   ============================================================ */

const PAGES = {
  home: renderHome,
  professions: renderProfessions,
  vacancies: renderVacancies,
  salaries: renderSalaries,
  test: renderTest,
  faq: renderFaq
};

/* ---------- Роутинг (переключение страниц) ---------- */
function navigate(page){
  if(!PAGES[page]) page = 'home';
  location.hash = page;
  const app = document.getElementById('app');
  app.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'page active';
  el.innerHTML = PAGES[page]();
  app.appendChild(el);
  document.querySelectorAll('.nav-links a[data-page]').forEach(a=>{
    a.classList.toggle('active', a.dataset.page === page);
  });
  document.getElementById('navLinks').classList.remove('open');
  if(page === 'vacancies') initVacancyFilters();
  if(page === 'test') initTestPage();
  if(page === 'salaries') animateSalaryBars();
  window.scrollTo({top:0,behavior:'instant'});
}

window.addEventListener('hashchange', ()=>{
  const page = location.hash.replace('#','') || 'home';
  navigate(page);
});

/* ---------- Главная страница ---------- */
function renderHome(){
  // Все «живые» цифры берём из данных, а не зашиваем вручную:
  const dirCount = Object.keys(CATS).length;                 // направлений
  const vacCount = VACANCIES.length;                          // вакансий
  const fullCount = QUESTIONS.length;                         // вопросов в полном тесте
  const shortCount = QUESTIONS.filter(q=>q.short).length;     // вопросов в экспресс-тесте

  return `
    <section class="hero">
      <div class="container">
        <h1>Поможем выбрать профессию по душе</h1>
        <p>Мы собрали всё, что нужно знать школьнику и студенту: подробно о ${dirCount} направлениях, реальные зарплаты, примеры вакансий и вузы Москвы. А еще есть тест, который покажет, к чему у тебя лежит душа.</p>
        <div class="btn-row">
          <button class="btn btn-primary" onclick="navigate('test')">Пройти тест →</button>
          <button class="btn btn-outline" style="border-color:rgba(255,255,255,.4);color:#fff;" onclick="navigate('professions')">Изучить профессии</button>
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><b>${dirCount}</b><span>направлений</span></div>
          <div class="hero-stat"><b>${vacCount}+</b><span>вакансий</span></div>
          <div class="hero-stat"><b>${fullCount}</b><span>сценариев</span></div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="section-label">Как это работает</span>
          <h2>Что тут есть?</h2>
        </div>
        <div class="grid grid-3">
          ${[
            {n:"01", t:"Смотри профессии", d:"Чем занимаются специалисты, сколько получают и куда идти учиться."},
            {n:"02", t:"Читай вакансии", d:"Примеры реальных вакансий. Так поймешь, что тебя ждет после учебы."},
            {n:"03", t:"Сравнивай зарплаты", d:"Оцени, в каких сферах платят больше."},
            {n:"04", t:"Проходи тест", d:`Выбери режим (${shortCount} или ${fullCount} вопросов) и получи свой PDF-отчёт.`}
          ].map(s=>`
            <div class="card">
              <div style="font-size:13px;font-weight:800;color:var(--red);margin-bottom:8px;">${s.n}</div>
              <h4 style="margin-bottom:6px;">${s.t}</h4>
              <p style="font-size:14px;color:var(--muted);margin:0;line-height:1.55;">${s.d}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
    <section class="section section-alt">
      <div class="container">
        <div class="section-head">
          <span class="section-label">Наши фишки</span>
          <h2>Почему наш тест лучше обычного</h2>
          <p>Стандартные тесты обычно задают 15 скучных вопросов и выдают один общий результат. Мы решили сделать иначе.</p>
        </div>
        <div class="grid grid-3">
          ${[
            {i:"🎮", t:"Тест-квест", d:"Вместо скучных вопросов мы придумали жизненные ситуации. Выбираешь, как бы ты поступил — и получаешь точный результат."},
            {i:"📄", t:"PDF с графиком", d:"После теста скачивается красивый PDF-файл. Там будет диаграмма (как в играх), твои топ-направления и список вузов."},
            {i:"🎯", t:`${dirCount} направлений`, d:"Мы анализируем не всё подряд, а конкретные сферы. В конце показываем топ-3, которые тебе подходят больше всего."},
            {i:"🏛", t:"Вузы Москвы", d:"К каждому направлению прикрепили московские вузы и колледжи, чтобы ты знал, куда поступать."},
            {i:"⚡", t:"2 режима", d:`Если спешишь — проходи экспресс (${shortCount} вопросов). Если хочешь точнее — полный тест (${fullCount} вопросов).`},
            {i:"🆓", t:"Без регистрации", d:"Никаких СМС и оплат. Просто зашел, прошел тест, скачал PDF."}
          ].map(a=>`
            <div class="card" style="display:flex;gap:14px;align-items:flex-start;padding:16px;">
              <div style="font-size:24px;flex-shrink:0;line-height:1;">${a.i}</div>
              <div><h4 style="font-size:14.5px;margin-bottom:4px;">${a.t}</h4><p style="font-size:13px;color:var(--muted);margin:0;line-height:1.5;">${a.d}</p></div>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

/* ---------- Профессии ---------- */
function renderProfessions(){
  return `
    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="section-label">Профессии</span>
          <h2>Направления профессий</h2>
          <p>Нажми на карточку, чтобы узнать подробнее: чем занимаются, сколько платят и куда можно поступать.</p>
        </div>
        <div class="grid grid-3">
          ${PROFESSIONS.map(p=>{
            const c = CATS[p.id];
            return `
              <div class="card prof-card" data-id="${p.id}" onclick="openProfModal('${p.id}')">
                <div class="accent" style="background:${c.color}"></div>
                <div class="icon" style="background:${c.color}18;color:${c.color}">${c.icon}</div>
                <h3>${p.title}</h3>
                <p class="desc">${p.desc}</p>
                <div class="meta"><span>📈 ${p.demand}</span><span>💰 ${p.salary}</span><span>🏢 ${p.format}</span></div>
                <div style="margin-top:12px;font-size:12.5px;font-weight:600;color:var(--blue);">Подробнее ▾</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

function openProfModal(id){
  const p = PROFESSIONS.find(x=>x.id===id);
  if(!p) return;
  const c = CATS[id];
  const modal = document.getElementById('modalBox');
  modal.innerHTML = `
    <button class="modal-close" onclick="closeModal()">×</button>
    <span style="color:${c.color};font-weight:700;font-size:14px;">${c.icon} ${c.name}</span>
    <h3>${p.title}</h3>
    <p style="margin-bottom:14px;">${p.desc}</p>
    <p><strong>📝 Один день из жизни:</strong> ${p.day}</p>
    <p><strong>📈 Спрос:</strong> ${p.demand} &nbsp;|&nbsp; <strong>💰 Зарплата:</strong> ${p.salary} &nbsp;|&nbsp; <strong>🏢 Формат:</strong> ${p.format}</p>
    <p><strong>🛠 Навыки:</strong></p>
    <div class="tag-row">${p.skills.map(s=>`<span class="tag">${s}</span>`).join('')}</div>
    <p style="margin-top:12px;"><strong>🎓 Где учиться:</strong> ${p.study}</p>
    <p><strong>🏛 Московские вузы:</strong></p>
    <div class="tag-row">${p.moscow.map(u=>`<span class="tag uni">${u}</span>`).join('')}</div>
    <p style="margin-top:12px;"><strong>💼 Примеры профессий:</strong> ${p.roles.join(', ')}</p>
  `;
  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal(){ document.getElementById('modalOverlay').classList.remove('open'); }
document.getElementById('modalOverlay').addEventListener('click',(e)=>{ if(e.target.id === 'modalOverlay') closeModal(); });
document.addEventListener('keydown',(e)=>{ if(e.key === 'Escape') closeModal(); });

/* ---------- Вакансии ---------- */
function renderVacancies(){
  return `
    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="section-label">Рынок труда</span>
          <h2>Примеры вакансий</h2>
          <p>Подборка типичных вакансий по девяти направлениям. Данные для учебного примера взяты с открытых источников.</p>
        </div>
        <div class="note">💡 Кнопка «Смотреть похожие» открывает реальный поиск по профессии на hh.ru.</div>
        <div class="filters" id="vacFilters">
          <button class="chip active" data-cat="all">Все направления</button>
          ${Object.entries(CATS).map(([k,c])=>`<button class="chip" data-cat="${k}">${c.name}</button>`).join('')}
        </div>
        <div class="result-count" id="vacCount"></div>
        <div id="vacList" style="display:flex;flex-direction:column;gap:10px;"></div>
      </div>
    </section>
  `;
}

function initVacancyFilters(){
  const container = document.getElementById('vacList');
  const countEl = document.getElementById('vacCount');
  function render(filter){
    const list = filter === 'all' ? VACANCIES : VACANCIES.filter(v=>v.cat === filter);
    countEl.innerHTML = `Найдено вакансий: <b>${list.length}</b>`;
    if(list.length === 0){ container.innerHTML = '<p style="color:var(--muted);">Пока нет вакансий в этой категории.</p>'; return; }
    container.innerHTML = list.map(v=>{
      const c = CATS[v.cat];
      return `
        <div class="vac-item" style="border-left-color:${c.color};">
          <div>
            <span class="vac-cat" style="background:${c.color}">${c.name}</span>
            <div class="vac-title">${v.title}</div>
            <div class="vac-meta">${v.company} • ${v.city} • ${v.type}</div>
            <div class="vac-salary">${v.salary}</div>
          </div>
          <div class="vac-actions">
            <button class="btn btn-outline btn-sm" onclick="openVacModal('${v.title}','${v.company}','${v.city}','${v.type}','${v.salary}','${v.search}','${v.cat}')">Подробнее</button>
            <a class="btn btn-blue btn-sm" href="https://hh.ru/search/vacancy?text=${encodeURIComponent(v.search)}" target="_blank" rel="noopener">Похожие</a>
          </div>
        </div>
      `;
    }).join('');
  }
  document.getElementById('vacFilters').addEventListener('click',(e)=>{
    const chip = e.target.closest('.chip');
    if(!chip) return;
    document.querySelectorAll('#vacFilters .chip').forEach(c=>c.classList.remove('active'));
    chip.classList.add('active');
    render(chip.dataset.cat);
  });
  render('all');
}

function openVacModal(title, company, city, type, salary, search, cat){
  const c = CATS[cat];
  const modal = document.getElementById('modalBox');
  modal.innerHTML = `
    <button class="modal-close" onclick="closeModal()">×</button>
    <span class="vac-cat" style="background:${c.color};color:#fff;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:700;">${c.name}</span>
    <h3>${title}</h3>
    <p style="color:var(--muted);font-size:14px;">${company} • ${city} • ${type}</p>
    <p><strong>Заработная плата:</strong> <span style="color:var(--red);font-weight:800;">${salary}</span></p>
    <ul style="padding-left:20px;font-size:14px;line-height:1.7;color:var(--muted);margin:12px 0;">
      <li>Обязанности зависят от конкретного работодателя и уровня подготовки специалиста.</li>
      <li>Для трудоустройства обычно требуется профильное образование или курсы переподготовки.</li>
    </ul>
    <a class="btn btn-blue btn-sm" href="https://hh.ru/search/vacancy?text=${encodeURIComponent(search)}" target="_blank" rel="noopener">Похожие вакансии на hh.ru →</a>
  `;
  document.getElementById('modalOverlay').classList.add('open');
}

/* ---------- Зарплаты ---------- */
function renderSalaries(){
  const max = Math.max(...SALARIES.map(s=>s.max));
  return `
    <section class="section">
      <div class="container">
        <div class="section-head">
          <span class="section-label">Оплата труда</span>
          <h2>Примерный уровень зарплат</h2>
          <p>Средние значения по рынку РФ в тысячах рублей. Реальная оплата зависит от региона, опыта и компании.</p>
        </div>
        <div class="grid grid-2">
          <div class="card">
            ${SALARIES.map(s=>{
              const c = CATS[s.cat];
              return `
                <div class="sal-row">
                  <div class="sal-name"><span class="sal-dot" style="background:${c.color}"></span>${c.name}</div>
                  <div class="sal-track"><div class="sal-fill" data-w="${Math.round(s.max/max*100)}" style="background:${c.color}"></div></div>
                  <div class="sal-val">${s.min}–${s.max} тыс. ₽</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="card">
            <h4 style="margin-bottom:14px;">🏆 Топ-3 по верхней границе</h4>
            <ul class="top-list">
              ${[...SALARIES].sort((a,b)=>b.max-a.max).slice(0,3).map((s,i)=>{
                const c = CATS[s.cat];
                return `<li><span><span class="sal-dot" style="background:${c.color};display:inline-block;margin-right:6px;"></span>${i+1}. ${c.name}</span><b>до ${s.max} тыс. ₽</b></li>`;
              }).join('')}
            </ul>
          </div>
        </div>
      </div>
    </section>
  `;
}

function animateSalaryBars(){
  requestAnimationFrame(()=>{
    document.querySelectorAll('.sal-fill').forEach(el=>{ el.style.width = el.dataset.w + '%'; });
  });
}

/* ============================================================
   ТЕСТ ПРОФОРИЕНТАЦИИ
   ============================================================ */
let testState = { mode: null, questions: [], current: 0, answers: [], finished: false };

function getQuestions(mode){
  return mode === 'short' ? QUESTIONS.filter(q=>q.short) : QUESTIONS.slice();
}

/* ---------- Честный подсчёт результата (нормировка) ----------
   Раньше балл = «сколько раз выбрал вариант этой сферы».
   Но IT встречается в вариантах чаще, чем медицина, поэтому
   IT получал несправедливое преимущество: набрать по нему
   высокий балл было просто легче.

   Теперь считаем ДОЛЮ (процент совпадений):
       балл = (сколько раз выбрал сферу) / (в скольких вопросах
               эта сфера вообще была среди вариантов) * 100

   Свойство: если человек выбирает свою сферу всякий раз, когда
   она встречается, он получает ровно 100% — по любой сфере.
   Значит, все направления в равных условиях.

   Учитываем именно ВОПРОСЫ, а не отдельные варианты: в некоторых
   вопросах одна сфера встречается дважды (напр. «Механизмы» и
   «Электроника» — обе инженерия), но выбрать можно только один
   вариант, поэтому такой вопрос даёт сфере максимум 1 балл. */
function computeScores(questions, answers){
  const raw = {};    // в скольких вопросах выбрал эту сферу
  const avail = {};  // в скольких вопросах сфера была среди вариантов
  Object.keys(CATS).forEach(k=>{ raw[k]=0; avail[k]=0; });
  questions.forEach((q, qi)=>{
    const present = new Set(q.opts.map(o=>o.c));
    present.forEach(k=>{ avail[k]++; });
    const idx = answers[qi];
    if(idx !== null && idx !== undefined && q.opts[idx]) raw[q.opts[idx].c]++;
  });
  const pct = {};
  Object.keys(CATS).forEach(k=>{
    pct[k] = avail[k] ? (raw[k] / avail[k]) * 100 : 0;
  });
  return { raw, avail, pct };
}

function rankScores(scores){
  return Object.keys(CATS)
    .map(k=>[k, scores.pct[k], scores.raw[k], scores.avail[k]])
    .filter(e=>e[2] > 0)                       // только сферы, где был хотя бы 1 выбор
    .sort((a,b)=> b[1]-a[1] || b[2]-a[2]);     // по доле, затем по числу выборов
}

function renderTest(){
  const fullCount = QUESTIONS.length;
  const shortCount = QUESTIONS.filter(q=>q.short).length;
  return `
    <section class="section">
      <div class="container">
        <div class="section-head text-center" style="margin-left:auto;margin-right:auto;">
          <span class="section-label">Тест профориентации</span>
          <h2>Какой путь подойдёт именно тебе?</h2>
          <p style="max-width:640px;margin:0 auto;">Выбери режим: экспресс за 5 минут или полный за 20. В конце получишь PDF-отчёт с графиком.</p>
        </div>

        <div id="testModeSelector" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:28px;justify-content:center;">
          <div class="mode-card" data-mode="short" onclick="selectTestMode('short')">
            <span class="mode-badge fast">Экспресс</span>
            <h4>Короткий тест</h4>
            <div class="mode-meta">${shortCount} сценариев · ~5 минут</div>
            <div class="mode-desc">Быстрый вариант, если нет времени. Поможет понять, в какую сторону смотреть.</div>
          </div>
          <div class="mode-card" data-mode="full" onclick="selectTestMode('full')">
            <span class="mode-badge full">Полный</span>
            <h4>Обширный тест</h4>
            <div class="mode-meta">${fullCount} сценариев · ~20 минут</div>
            <div class="mode-desc">Точный вариант. Больше вопросов — точнее результат. Рекомендуем для серьезного выбора.</div>
          </div>
        </div>

        <div id="testProgress" class="progress-bar" style="display:none;">
          <div class="progress-track"><div class="progress-fill" id="testFill"></div></div>
          <div class="progress-text" id="testProgressText"></div>
        </div>
        <div id="testBody"></div>
        <div id="testNav" class="test-nav" style="display:none;">
          <button class="btn btn-outline btn-sm" id="testPrev" disabled>← Назад</button>
          <button class="btn btn-primary btn-sm" id="testNext" disabled>Далее →</button>
        </div>
      </div>
    </section>
  `;
}

function initTestPage(){
  testState = { mode:null, questions:[], current:0, answers:[], finished:false };
}

function selectTestMode(mode){
  testState.mode = mode;
  testState.questions = getQuestions(mode);
  testState.current = 0;
  testState.answers = new Array(testState.questions.length).fill(null);
  testState.finished = false;

  document.getElementById('testModeSelector').style.display = 'none';
  document.getElementById('testProgress').style.display = 'flex';
  document.getElementById('testNav').style.display = 'flex';
  renderTestQuestion();
}

function renderTestQuestion(){
  const s = testState;
  const q = s.questions[s.current];
  const total = s.questions.length;
  document.getElementById('testFill').style.width = (s.current / total * 100) + '%';
  document.getElementById('testProgressText').textContent = `Вопрос ${s.current+1} из ${total}`;
  const body = document.getElementById('testBody');
  body.innerHTML = `
    <div class="q-block">
      <h3>${q.q}</h3>
      <div class="q-options">
        ${q.opts.map((o,i)=>`
          <button class="q-opt${s.answers[s.current]===i?' selected':''}" data-i="${i}" onclick="selectTestOpt(${i})">
            <span class="opt-emoji">${o.e||'•'}</span>
            <span>${o.t}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
  document.getElementById('testPrev').disabled = s.current === 0;
  document.getElementById('testNext').disabled = s.answers[s.current] === null;
  document.getElementById('testNext').textContent = s.current === total-1 ? 'Показать результат ✨' : 'Далее →';
}

function selectTestOpt(i){
  testState.answers[testState.current] = i;
  document.querySelectorAll('.q-opt').forEach((el,idx)=>{
    el.classList.toggle('selected', idx === i);
  });
  document.getElementById('testNext').disabled = false;
}

function testNext(){
  const s = testState;
  if(s.answers[s.current] === null) return;
  if(s.current < s.questions.length-1){
    s.current++;
    renderTestQuestion();
  } else {
    showTestResult();
  }
}

function testPrev(){
  if(testState.current > 0){ testState.current--; renderTestQuestion(); }
}

document.addEventListener('click', (e)=>{
  if(e.target.id === 'testNext') testNext();
  if(e.target.id === 'testPrev') testPrev();
});

function showTestResult(){
  const s = testState;
  s.finished = true;
  const scores = computeScores(s.questions, s.answers);
  const ranked = rankScores(scores);
  const top = ranked.slice(0,3);
  const secondary = ranked.slice(3,6);
  const total = s.questions.length;

  document.getElementById('testProgress').style.display = 'none';
  document.getElementById('testNav').style.display = 'none';

  const body = document.getElementById('testBody');
  const close = (top.length>1 && (top[0][1]-top[1][1]) <= 5);
  const insight = close
    ? 'Тебе подходит сразу несколько сфер — разница между ними небольшая. Это нормально! Посмотри все варианты и попробуй каждый на практике.'
    : `Больше всего тебе подходит сфера «${CATS[top[0][0]].name}». Начни изучать её в первую очередь!`;

  body.innerHTML = `
    <div class="test-result">
      <h3>Твои направления</h3>
      <div class="result-summary">💡 ${insight}</div>
      ${top.map(([cat, pct, raw, avail],idx)=>{
        const c = CATS[cat];
        const p = PROFESSIONS.find(x=>x.id===cat);
        return `
          <div class="result-item" style="border-left-color:${c.color}">
            <div class="r-body">
              <h4>${idx+1}. ${c.icon} ${c.name}</h4>
              <p>${p.desc}</p>
            </div>
            <div class="r-score">${Math.round(pct)}% совпадений</div>
          </div>
        `;
      }).join('')}
      ${secondary.length ? `<div style="font-size:13.5px;color:var(--muted);margin-top:8px;">Ещё может понравиться: ${secondary.map(([cat])=>`<span class="tag">${CATS[cat].name}</span>`).join(' ')}</div>` : ''}
      <div style="font-size:12.5px;color:var(--muted);margin-top:14px;line-height:1.5;">
        Результат считается честно: мы учитываем, как часто каждая сфера встречается в вариантах, чтобы ни одна не получала преимущество.
      </div>
      <div class="btn-row" style="margin-top:20px;">
        <button class="btn btn-primary btn-sm" id="btnDownloadPdf" onclick="downloadTestPdf()">📥 Скачать PDF</button>
        <button class="btn btn-outline btn-sm" onclick="prepareAndPrintPDF()">🖨 Распечатать</button>
        <button class="btn btn-outline btn-sm" onclick="navigate('test')">Пройти заново</button>
        <button class="btn btn-outline btn-sm" onclick="navigate('vacancies')">Вакансии</button>
      </div>
    </div>
  `;
}

function prepareAndPrintPDF(){
  const s = testState;
  if(!s.finished) return;

  const scores = computeScores(s.questions, s.answers);
  const ranked = rankScores(scores);
  const top = ranked.slice(0,3);
  const secondary = ranked.slice(3,6);
  const total = s.questions.length;
  const modeName = s.mode === 'short' ? `Экспресс (${QUESTIONS.filter(q=>q.short).length} вопросов)` : `Полный (${QUESTIONS.length} вопросов)`;

  const reportDiv = document.getElementById('print-report');

  reportDiv.innerHTML = `
    <div class="report-header">
      <div class="report-logo">СВОЙ ПУТЬ</div>
      <div class="report-title">Твой результат теста</div>
      <div class="report-meta">
        Режим: ${modeName} |
        Дата: ${new Date().toLocaleDateString('ru-RU')} |
        Всего вопросов: ${total}
      </div>
    </div>

    <div class="report-chart-container">
      <canvas id="radarCanvas" width="600" height="500"></canvas>
    </div>

    <div class="report-section-title">Топ-3 подходящих сфер</div>
    ${top.map(([cat, pct, raw, avail], idx)=>{
      const c = CATS[cat];
      const prof = PROFESSIONS.find(p=>p.id===cat);
      return `
        <div class="report-item" style="border-left-color:${c.color}">
          <h4>${idx+1}. ${c.name}</h4>
          <div class="score">${Math.round(pct)}% совпадений</div>
          <p><strong>Описание:</strong> ${prof.desc}</p>
          <p><strong>Зарплата:</strong> ${prof.salary} | <strong>Спрос:</strong> ${prof.demand}</p>
          <p><strong>Вузы:</strong> ${prof.moscow.slice(0, 4).join(', ')}</p>
        </div>
      `;
    }).join('')}

    ${secondary.length ? `
      <div class="report-section-title">Также может подойти</div>
      <p style="font-size:13px; margin-bottom:10px;">${secondary.map(([cat])=>CATS[cat].name).join(', ')}</p>
    ` : ''}

    <div class="report-footer">
      © 2026 Свой путь. Это учебный проект.
    </div>
  `;

  setTimeout(() => {
    drawRadarChart('radarCanvas', scores.pct);
    window.print();
  }, 100);
}

/* ---------- Радар-диаграмма (canvas) ---------- */
function drawRadarChart(canvasId, pct) {
  const canvas = document.getElementById(canvasId);
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2;
  const radius = Math.min(W, H) / 2 - 60;
  const cats = Object.keys(CATS);
  const numPoints = cats.length;
  const angleStep = (Math.PI * 2) / numPoints;

  ctx.clearRect(0, 0, W, H);

  const levels = 5;
  for (let level = 1; level <= levels; level++) {
    ctx.beginPath();
    const r = (radius / levels) * level;
    for (let i = 0; i < numPoints; i++) {
      const angle = i * angleStep - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#DCE3EC';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.font = 'bold 11px Arial';
  ctx.fillStyle = '#5A6B7C';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < numPoints; i++) {
    const angle = i * angleStep - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#EAEFF5';
    ctx.stroke();

    const labelR = radius + 25;
    const labelX = cx + Math.cos(angle) * labelR;
    const labelY = cy + Math.sin(angle) * labelR;

    const name = CATS[cats[i]].name;
    const words = name.split(' ');
    if(words.length > 1) {
       ctx.fillText(words[0], labelX, labelY - 6);
       ctx.fillText(words.slice(1).join(' '), labelX, labelY + 6);
    } else {
       ctx.fillText(name, labelX, labelY);
    }
  }

  // Теперь рисуем по ДОЛЕ совпадений (0–100%), а не по "сырым" баллам.
  ctx.beginPath();
  for (let i = 0; i < numPoints; i++) {
    const cat = cats[i];
    const val = pct[cat] || 0;
    const r = (val / 100) * radius;
    const angle = i * angleStep - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.fillStyle = 'rgba(11, 79, 158, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#0B4F9E';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i < numPoints; i++) {
    const cat = cats[i];
    const val = pct[cat] || 0;
    const r = (val / 100) * radius;
    const angle = i * angleStep - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#E31E24';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/* ---------- FAQ ---------- */
function renderFaq(){
  const items = [
    {q:"Чем ваш тест отличается от стандартных?", a:"В обычных тестах спрашивают: «Любишь ли ты математику?». У нас вопросы про жизнь: что бы ты сделал в той или иной ситуации. Это честнее. А в конце мы даем PDF с графиком, как в компьютерных играх."},
    {q:"Как выбрать профессию, если ничего не нравится?", a:"Это нормально. Начни с наблюдения: что тебе нравится делать в свободное время? Пройди наш тест, пообщайся с людьми из разных сфер. Часто интерес рождается в процессе."},
    {q:"Обязательно ли поступать в вуз?", a:"Нет. Для многих профессий достаточно колледжа или курсов: программист, дизайнер, повар, медсестра. Вуз нужен, если хочешь заниматься наукой, медициной или юриспруденцией."},
    {q:"Сколько зарабатывают специалисты?", a:"По-разному. В разделе «Зарплаты» есть вилки — от 35–90 тыс. в педагогике до 70–180 тыс. в IT. Верхняя граница обычно достижима с опытом 3–5 лет."},
    {q:"Что делать, если родители против выбора?", a:"Поговори спокойно: объясни, почему тебе важна эта профессия, покажи факты. Иногда родителям просто нужно больше информации."}
  ];
  return `
    <section class="section">
      <div class="container">
        <div class="section-head text-center" style="margin-left:auto;margin-right:auto;">
          <span class="section-label">Вопросы</span>
          <h2>Отвечаем на главное</h2>
        </div>
        <div style="max-width:800px;margin:0 auto;" id="faqList">
          ${items.map((it,i)=>`
            <div class="faq-item" data-i="${i}">
              <div class="faq-q" onclick="toggleFaq(${i})">
                <span>${it.q}</span>
                <span class="faq-icon">+</span>
              </div>
              <div class="faq-a">${it.a}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

function toggleFaq(i){
  const items = document.querySelectorAll('.faq-item');
  items.forEach((el,idx)=>{
    if(idx === i) el.classList.toggle('open');
    else el.classList.remove('open');
  });
}

/* ---------- Уведомления (toast) ---------- */
let toastTimer;
function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 2600);
}

/* ---------- Бургер-меню ---------- */
document.getElementById('burger').addEventListener('click', ()=>{
  document.getElementById('navLinks').classList.toggle('open');
});

/* ---------- Запуск ---------- */
(function init(){
  const page = location.hash.replace('#','') || 'home';
  navigate(page);
})();