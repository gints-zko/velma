/* Вельма v1.1.0 — нижний бар из 5 вкладок, шапка (сворачивается ТОЛЬКО кнопкой 🔼/🔽), «← Назад», «↑ Наверх», вкладка «☰ Ещё». */
(function (V) {
  'use strict';
  const { $, $$, esc } = V;
  const TABS = [['home', '🏠', 'Главная'], ['map', '🗺️', 'Атлас'], ['dict', '📖', 'Словарь'], ['pick', '📌', 'Подборка'], ['more', '☰', 'Ещё']];
  const tabOf = r => ({ home: 'home', f: 'home', c: 'home', e: 'home', search: 'home', map: 'map', dict: 'dict', more: 'more', master: 'more', newrec: 'more', laws: 'more', time: 'more' }[r.name] || 'home');
  let hid = false; try { hid = localStorage.getItem('velma.hdr') === '1'; } catch (e) { }

  V.navInit = function () {
    $('#tabs').innerHTML = TABS.map(t => '<button data-act="tab" data-t="' + t[0] + '" id="tab_' + t[0] + '"><i>' + t[1] + '</i><span>' + t[2] + '</span></button>').join('');
    $('#tabs').classList.add('on'); $('#hdrTog').classList.add('on'); $('#totop').classList.add('on');
    const hq = $('#hq'), x = $('#hqx');
    hq.addEventListener('input', () => { x.classList.toggle('on', !!hq.value); clearTimeout(V._hq); V._hq = setTimeout(() => { const q = hq.value.trim(); if (q.length > 1) { V._skipHist = false; history.replaceState(null, '', '#/search/' + encodeURIComponent(q)); V._skipHist = true; V.render(); } }, 300); });
    hq.addEventListener('keydown', e => { if (e.key === 'Enter') { hq.blur(); } });
    window.addEventListener('scroll', onScroll, { passive: true });
    setHdr(hid);
  };
  V.onRoute = function (r) {
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tabOf(r)));
    if (V.helpify) setTimeout(V.helpify, 0);
    // кнопка «🎛️ Пульт»: только при локальном запуске (localhost / 127.0.0.1); на публичном сайте её нет вовсе
    let pb = $('#pultBtn');
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { if (!pb) { pb = document.createElement('button'); pb.id = 'pultBtn'; pb.dataset.act = 'gopult'; pb.textContent = '🎛️ Пульт'; document.body.appendChild(pb); } } else if (pb) pb.remove();
    // кнопка ИИ-Хранителя: создаётся ТОЛЬКО в режиме автора, у читателей её нет в разметке вовсе
    let kb = $('#keeperBtn');
    if (V.isMasterMode && V.isMasterMode()) {
      if (!kb) { kb = document.createElement('button'); kb.id = 'keeperBtn'; kb.className = 'keeperbtn'; kb.dataset.act = 'keeper'; kb.textContent = '🪶 ИИ-Хранитель'; document.body.appendChild(kb); }
    } else if (kb) kb.remove();
    const hq = $('#hq'); if (hq && r.name === 'search') { hq.value = r.a || ''; $('#hqx').classList.toggle('on', !!hq.value); }
  };
  function setHdr(hide) {
    hid = !!hide; $('#hdr').classList.toggle('hid', hid);
    const t = $('#hdrTog'); t.textContent = hid ? '▼' : '▲'; t.setAttribute('aria-label', hid ? 'Показать шапку и поиск' : 'Свернуть шапку');
    try { localStorage.setItem('velma.hdr', hid ? '1' : '0'); } catch (e) { }
  }
  /* прокрутка больше НЕ трогает шапку — только показ кнопки «↑ Наверх» */
  function onScroll() { $('#totop').classList.toggle('show', window.scrollY > 400); }
  // адрес локального Единого Пульта: запоминаем, откуда нас открыли (порт не зашит — только то, что передал сам Пульт или ввёл владелец)
  try { if (document.referrer) { const u = new URL(document.referrer); if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && u.origin !== location.origin) localStorage.setItem('velma.pult', u.origin + '/'); } } catch (e) { }
  V.A.gopult = () => {
    let a = ''; try { a = localStorage.getItem('velma.pult') || ''; } catch (e) { }
    if (!a) { a = (prompt('Адрес Единого Пульта (например 127.0.0.1:порт — его видно в строке браузера Пульта):') || '').trim(); if (!a) return; if (!/^https?:\/\//.test(a)) a = 'http://' + a; try { localStorage.setItem('velma.pult', a); } catch (e) { } }
    location.href = a;
  };
  V.A.hdrtog = () => setHdr(!hid);
  V.A.totop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  V.A.hqx = () => { const q = $('#hq'); q.value = ''; $('#hqx').classList.remove('on'); q.focus(); };
  V.A.back = () => {
    if (V.hist.length > 1) { V.hist.pop(); const prev = V.hist.pop(); if (prev === (location.hash || '#/')) { V.go('#/'); } else location.hash = prev; } else V.go('#/');
  };
  V.A.tab = el => {
    const t = el.dataset.t;
    if (t === 'pick') return V.A.pick();
    V.go({ home: '#/', map: '#/map', dict: '#/dict', more: '#/more' }[t]);
  };

  /* ---------- вкладка «☰ Ещё» ---------- */
  V.routes.more = function () {
    const op = V.CFG['другиеПроекты'] || [];
    let h = '<h2>☰ Ещё</h2><div class="list">' +
      '<button class="row2" data-act="help"><i>📖</i><span><b>Путеводитель читателя</b><small>как листать этажи, темы, карту и словарь</small></span></button>' +
      '<button class="row2" data-act="rnd"><i>🎲</i><span><b>Случайный свиток</b><small>вытянуть случайную статью</small></span></button>' +
      '<a class="row2" href="#/laws"><i>⚖️</i><span><b>Законы и Табу</b><small>свиток всех запретов мира</small></span></a>' +
      '<a class="row2" href="#/time"><i>⏳</i><span><b>Хронология Эпох</b><small>лента событий саги</small></span></a>' +
      '<a class="row2" href="#/search/"><i>🔍</i><span><b>Поиск</b><small>по всем статьям</small></span></a>';
    if (V.isAuthorDevice() && V.hasSession()) h += '<a class="row2 gold" href="#/master"><i>✒️</i><span><b>Мастерская автора</b><small>записи, черновики, резервная копия</small></span></a>';
    else if (V.isAuthorDevice()) h += '<button class="row2 gold" data-act="openmaster"><i>✒️</i><span><b>Мастерская автора</b><small>войти по ПИН-коду</small></span></button>';
    h += '</div><h3 class="sec">🌐 Другие проекты ГИНЦ ЗКО</h3><div class="list">' + (op.length ? op.map(p => p.url ? '<a class="row2" href="' + esc(p.url) + '" target="_blank" rel="noopener"><i>🔗</i><span><b>' + esc(p['название']) + '</b><small>' + esc(p['описание'] || 'проект ГИНЦ ЗКО') + '</small></span></a>' : '<div class="row2 off"><i>🔗</i><span><b>' + esc(p['название']) + '</b><small>ссылка ещё не указана</small></span></div>').join('') : '<p class="muted">Список проектов пуст.</p>') + '</div>';
    return h;
  };
  V.A.openmaster = () => V.openMaster();
})(window.V);
