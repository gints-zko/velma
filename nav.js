/* Вельма v1.0.1 — нижний бар из 5 вкладок, сворачиваемая шапка, «← Назад», «↑ Наверх», вкладка «☰ Ещё». */
(function (V) {
  'use strict';
  const { $, $$, esc } = V;
  const TABS = [['home', '🏠', 'Главная'], ['map', '🗺️', 'Атлас'], ['dict', '📖', 'Словарь'], ['pick', '📌', 'Подборка'], ['more', '☰', 'Ещё']];
  const tabOf = r => ({ home: 'home', f: 'home', c: 'home', e: 'home', search: 'home', map: 'map', dict: 'dict', more: 'more', master: 'more', newrec: 'more', laws: 'more', time: 'more' }[r.name] || 'home');
  let man = null, last = 0;

  V.navInit = function () {
    $('#tabs').innerHTML = TABS.map(t => '<button data-act="tab" data-t="' + t[0] + '" id="tab_' + t[0] + '"><i>' + t[1] + '</i><span>' + t[2] + '</span></button>').join('');
    $('#tabs').classList.add('on'); $('#hdrTog').classList.add('on'); $('#totop').classList.add('on');
    const hq = $('#hq'), x = $('#hqx');
    hq.addEventListener('input', () => { x.classList.toggle('on', !!hq.value); clearTimeout(V._hq); V._hq = setTimeout(() => { const q = hq.value.trim(); if (q.length > 1) { V._skipHist = false; history.replaceState(null, '', '#/search/' + encodeURIComponent(q)); V._skipHist = true; V.render(); } }, 300); });
    hq.addEventListener('keydown', e => { if (e.key === 'Enter') { hq.blur(); } });
    window.addEventListener('scroll', onScroll, { passive: true });
    setHdr();
  };
  V.onRoute = function (r) {
    man = null; setHdr(); last = 0;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tabOf(r)));
    const hq = $('#hq'); if (hq && r.name === 'search') { hq.value = r.a || ''; $('#hqx').classList.toggle('on', !!hq.value); }
  };
  function hidden() { return $('#hdr').classList.contains('hid'); }
  function setHdr(hide) {
    const h = $('#hdr'); if (hide === undefined) hide = man === 'closed';
    h.classList.toggle('hid', !!hide); $('#hdrTog').textContent = hide ? '🔽' : '🔼'; $('#hdrTog').setAttribute('aria-label', hide ? 'Показать шапку и поиск' : 'Свернуть шапку');
  }
  function onScroll() {
    const y = window.scrollY, tt = $('#totop'); tt.classList.toggle('show', y > 400);
    if (man === null) { if (y > last && y > 90) setHdr(true); else if (y < last - 6 || y < 10) setHdr(false); }
    last = y;
  }
  V.A.hdrtog = () => { man = hidden() ? 'open' : 'closed'; setHdr(man === 'closed'); };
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
