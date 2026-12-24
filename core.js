/* Вельма v1.0.0 — ядро: хранилище, вход, темы, разметка текста, маршрутизация, главные экраны.
   Номера портов нигде не зашиты: приложение работает с любым адресом, с которого открыто. */
window.V = window.V || {};
(function (V) {
  'use strict';
  V.VERSION = 'v1.0.7';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = p => (p || 'n') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  V.$ = $; V.$$ = $$; V.esc = esc; V.uid = uid;
  V.DB = null; V.CFG = {}; V.server = false; V.reader = false; V.preview = false;
  V.A = {}; V.hist = [];                       // обработчики data-act
  V.routes = {};                  // маршруты
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  V.LS = LS;

  /* ---------- хранилище (IndexedDB + файл сервера, если открыто через velma_server.py) ---------- */
  function idb() { return new Promise((res, rej) => { const r = indexedDB.open('velma', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function kvGet(k) { try { const d = await idb(); return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); } catch (e) { return null; } }
  async function kvSet(k, v) { try { const d = await idb(); return await new Promise(res => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); }); } catch (e) { return false; } }
  V.kvGet = kvGet; V.kvSet = kvSet;

  const PILLARS = [
    ['p_cosmos', 'Космос и Вселенная', '🌌', 'Светило, Светлое и Тёмное Лико, Безликая ночь, ткань мироздания.'],
    ['p_pantheon', 'Пантеон богов и Высшие силы', '🕯️', 'Храмы Ликов, локальные духи, духи рода, элементалии.'],
    ['p_magic', 'Магия, Башни и Гильдии', '🔮', 'Первостихии и их 12 форм, 8 высших сил, башни, гильдии.'],
    ['p_map', 'Карта земель', '🗺️', 'Материки, острова, проливы, народы и многослойный атлас.']
  ];
  const BUILTIN = [
    ['m0', 'Общая карта мира', 'img/maps/map0.jpg', 1448, 1086], ['m1', 'Навемари', 'img/maps/map1.jpg', 1024, 1536], ['m2', 'Мирьян', 'img/maps/map2.jpg', 1079, 1536],
    ['m3', 'Хеарша (южная пустыня)', 'img/maps/map3.jpg', 1536, 1024], ['m4', 'Остров Руин', 'img/maps/map4.jpg', 1271, 1238], ['m5', 'Затуманенный Остров', 'img/maps/map5.jpg', 1536, 1024]];
  V.BUILTIN = BUILTIN;
  function newDB() {
    const S = window.VELMA_SEED, nodes = {};
    if (!S && V.pubWorld) { const c = JSON.parse(JSON.stringify(V.pubWorld)); delete c['режим']; c.settings = { mode: 'closed', pinned: [], chapter: '', threads: ((V.pubWorld.settings || {}).threads || []) }; c.rev = Date.now(); return c; }
    if (S) S.nodes.forEach((n, i) => { n.ord = i; nodes[n.id] = n; });
    else PILLARS.forEach((p, i) => { nodes[p[0]] = { id: p[0], kind: 'folder', parent: 'root', title: p[1], icon: p[2], desc: p[3], ord: i }; });
    const terms = S ? S.terms.map(t => ({ id: uid('t'), term: t.term, def: t.def_, topic: t.topic || '' })) : [];
    const timeline = S ? S.timeline.slice() : [];
    return {
      v: 1, rev: Date.now(), settings: { mode: 'closed', pinned: [], chapter: '' }, nodes, terms, timeline,
      atlas: { maps: BUILTIN.map(m => ({ id: m[0], name: m[1], src: m[2], img: '', w: m[3], h: m[4] })), feats: [] }
    };
  }
  V.SECTIONS = [['draft', '📝 Пока в черновиках', 'f_drafts', 2, 'p_cosmos', '📝'], ['magic', 'Магия и стихии', 'f_forms', 2, 'p_magic', '🔮'], ['beasts', 'Существа и духи', 'f_local', 1, 'p_pantheon', '🐾'], ['races', 'Расы и народы', 'f_peoples', 3, 'p_map', '👥'], ['jobs', 'Профессии и ремёсла', 'f_castes', 3, 'p_magic', '⚒️'], ['orders', 'Королевства и ордена', 'f_guilds', 3, 'p_magic', '🏰']];
  function fixDB(d) {
    d.nodes = d.nodes || {};
    d.settings = d.settings || {}; d.settings.pinned = d.settings.pinned || []; d.settings.mode = d.settings.mode || 'closed';
    d.terms = d.terms || []; d.timeline = d.timeline || []; d.atlas = d.atlas || { maps: [], feats: [] };
    BUILTIN.forEach((m, i) => { let x = d.atlas.maps.find(y => y.id === m[0]); if (!x) d.atlas.maps.splice(i, 0, x = { id: m[0], name: m[1], img: '', w: m[3], h: m[4] }); x.src = m[2]; if (!x.img) { x.w = m[3]; x.h = m[4]; } });
    PILLARS.forEach((p, i) => { if (!d.nodes[p[0]]) d.nodes[p[0]] = { id: p[0], kind: 'folder', parent: 'root', title: p[1], icon: p[2], desc: p[3], ord: i }; });
    V.SECTIONS.forEach((x, k) => { if (!d.nodes[x[2]]) d.nodes[x[2]] = { id: x[2], kind: 'folder', parent: x[4], title: x[1].replace(/^📝 /, ''), icon: x[5], desc: 'Раздел Мастерской автора.', ord: 900 + k }; });
    let i = 0; Object.values(d.nodes).forEach(n => { if (n.ord == null) n.ord = 1000 + (i++); });
    return d;
  }
  let saveT = null;
  V.save = function () {
    V.DB.rev = Date.now(); V._idx = null;
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      await kvSet('db', V.DB);
      if (V.server) { try { await fetch('/__db', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(V.DB) }); } catch (e) { } }
    }, 350);
  };
  V.saveNow = async function () { clearTimeout(saveT); V.DB.rev = Date.now(); await kvSet('db', V.DB); if (V.server) { try { await fetch('/__db', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(V.DB) }); } catch (e) { } } };

  /* ---------- дерево ---------- */
  V.node = id => V.DB.nodes[id];
  V.nodes = () => Object.values(V.DB.nodes);
  V.isVisible = n => !(V.reader || V.preview) || !n.draft;
  V.kids = function (pid) {
    return V.nodes().filter(n => n.parent === pid).sort((a, b) => ((a.kind === 'folder' ? 0 : 1) - (b.kind === 'folder' ? 0 : 1)) || (a.ord - b.ord));
  };
  V.target = n => n && n.kind === 'portal' ? V.DB.nodes[n.target] : n;
  V.pathOf = function (id) { const out = []; let n = V.DB.nodes[id], g = 0; while (n && g++ < 60) { out.unshift(n); n = V.DB.nodes[n.parent]; } return out; };
  V.descendants = function (id) { const out = new Set(); const st = [id]; while (st.length) { const x = st.pop(); V.nodes().forEach(n => { if (n.parent === x && !out.has(n.id)) { out.add(n.id); st.push(n.id); } }); } return out; };
  V.hasVisible = function (f) { // папка видна, если внутри есть что показать
    if (!(V.reader || V.preview)) return true;
    return V.kids(f.id).some(k => { const t = V.target(k); if (!t) return false; return t.kind === 'folder' ? V.hasVisible(t) : V.isVisible(t); });
  };
  V.floorOf = id => Math.max(0, V.pathOf(id).length - 0);

  /* ---------- шаблоны карточек ---------- */
  const ACT = ['высокая', 'обычная', 'спит', 'не задана'];
  V.ACT = ACT;
  V.TPL = {
    1: { name: 'Существо / Дух / Элементаль', icon: '🐾', fields: [['elem', 'Стихия и форма', 'text'], ['act', 'Активность по Ликам', 'act'], ['areal', 'Ареал на карте', 'area'], ['char', 'Характер', 'area'], ['res', 'Добываемые ресурсы', 'area']] },
    2: { name: 'Магия / Стихия / Артефакт', icon: '🔮', fields: [['src', 'Источник', 'text'], ['owner', 'Кто владеет', 'text'], ['reson', 'Резонанс с Ликами', 'area'], ['price', 'Цена', 'text']] },
    3: { name: 'Персонаж / Профессия / Орден', icon: '🧙', fields: [['rank', 'Ступень / ранг', 'text'], ['land', 'Земля и храм', 'text'], ['skills', 'Навыки / клятвы', 'area'], ['relic', 'Личный артефакт / дух рода', 'text']] },
    4: { name: 'Земля / Город / Башня / Место силы', icon: '🏰', fields: [['pin', 'Метка на карте', 'pin'], ['patron', 'Покровительство Лика', 'text'], ['trade', 'Промыслы и ресурсы', 'area']] }
  };
  V.FACES = [['l', 'Светлый Лик', '🌕'], ['d', 'Тёмный Лик', '🌑'], ['n', 'Безлик', '🌘']];

  /* ---------- разметка текста, термины и подсказки ---------- */
  function stemRx(w) {
    const L = w.length; let st = L >= 6 ? w.slice(0, L - 2) : L >= 4 ? w.slice(0, L - 1) : w;
    return st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (L >= 4 ? '[а-яё]{0,3}' : '(?![а-яё])');
  }
  function phraseRx(s) { return s.trim().split(/[\s\-]+/).filter(Boolean).map(stemRx).join('[\\s\\-]+'); }
  V.termIndex = function () {
    if (V._idx) return V._idx;
    const ents = [];
    V.nodes().forEach(n => { if (n.kind === 'card' && V.isVisible(n)) [n.title].concat(n.alias || []).forEach(t => t && t.trim().length > 2 && ents.push({ t: t.trim(), card: n.id, def: n.term || n.desc || '' })); });
    V.DB.terms.forEach(t => t.term && ents.push({ t: t.term.trim(), card: null, def: t.def }));
    ents.sort((a, b) => b.t.length - a.t.length);
    let rx = null;
    try { rx = new RegExp('(^|[^А-Яа-яЁё0-9_])(' + ents.map(e => '(' + phraseRx(e.t) + ')').join('|') + ')', 'giu'); } catch (e) { rx = null; }
    V._idx = { ents, rx }; return V._idx;
  };
  V.entryRx = function (n) { // регулярка «где упоминается» для карточки
    const arr = [n.title].concat(n.alias || []).filter(x => x && x.trim().length > 2);
    if (!arr.length) return null;
    try { return new RegExp('(^|[^А-Яа-яЁё0-9_])(' + arr.map(phraseRx).join('|') + ')', 'iu'); } catch (e) { return null; }
  };
  function inline(raw, ctx) {
    // [[Ссылки]] + автоподсказки (первое вхождение каждого термина в статье)
    const parts = raw.split(/\[\[([^\]]+)\]\]/);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      if (i % 2) {
        const nm = parts[i].trim().toLowerCase();
        const c = V.nodes().find(n => n.kind === 'card' && V.isVisible(n) && (n.title.toLowerCase() === nm));
        out += c ? '<a href="#/c/' + c.id + '" class="ln">' + esc(parts[i]) + '</a>' : '<span class="ln dead">' + esc(parts[i]) + '</span>';
        continue;
      }
      const seg = parts[i], idx = V.termIndex();
      if (!idx.rx || !seg) { out += esc(seg); continue; }
      let last = 0, m; idx.rx.lastIndex = 0;
      while ((m = idx.rx.exec(seg))) {
        let gi = -1; for (let k = 3; k < m.length; k++) if (m[k] !== undefined) { gi = k - 3; break; }
        const e = idx.ents[gi]; const lead = m[1] || '';
        const start = m.index + lead.length, word = m[2];
        if (!e || (e.card && e.card === ctx.self) || ctx.seen.has(e.t.toLowerCase())) { continue; }
        ctx.seen.add(e.t.toLowerCase());
        out += esc(seg.slice(last, start)) + '<span class="tm" data-act="tip" data-card="' + (e.card || '') + '" data-def="' + esc(e.def) + '" data-t="' + esc(e.t) + '">' + esc(word) + '</span>';
        last = start + word.length;
      }
      out += esc(seg.slice(last));
    }
    return out;
  }
  V.fmt = function (text, self) {
    if (!text) return '';
    const ctx = { self: self || '', seen: new Set() };
    const lines = String(text).split('\n'); let h = '', inUl = false;
    const close = () => { if (inUl) { h += '</ul>'; inUl = false; } };
    lines.forEach(l => {
      if (/^◆ /.test(l)) { close(); h += '<h4>' + esc(l.slice(2)) + '</h4>'; }
      else if (/^[-•] /.test(l)) { if (!inUl) { h += '<ul>'; inUl = true; } h += '<li>' + inline(l.slice(2), ctx) + '</li>'; }
      else if (/^> /.test(l)) { close(); h += '<blockquote>' + inline(l.slice(2), ctx) + '</blockquote>'; }
      else if (!l.trim()) { close(); }
      else { close(); h += '<p>' + inline(l, ctx) + '</p>'; }
    });
    close(); return h;
  };
  V.byTitle = function (t) { t = String(t).trim().toLowerCase(); return V.nodes().find(c => c.kind === 'card' && V.isVisible(c) && (c.title.toLowerCase() === t || (c.alias || []).some(a => a.toLowerCase() === t))); };
  V.cardText = function (n) {
    const f = n.fields || {}; const ex = (n.extra || []).map(e => e.k + ' ' + e.v).join(' ');
    return [n.desc, n.body, Object.values(f).join(' '), ex, (n.faces || {}).l, (n.faces || {}).d, (n.faces || {}).n, n.tabu, (n.floors || []).map(x => x.n + ' ' + x.text).join(' '), (n.tags || []).join(' ')].join(' \n ');
  };
  V.mentions = function (n) {
    const rx = V.entryRx(n); if (!rx) return [];
    return V.nodes().filter(c => c.kind === 'card' && c.id !== n.id && V.isVisible(c) && rx.test(V.cardText(c)));
  };

  /* ---------- темы ---------- */
  V.THEMES = [['light', 'Светлый Лик · Пергамент', 'img/emblem_gold.jpg'], ['dark', 'Тёмный Лик · Обсидиановая Ночь', 'img/emblem_silver.jpg'], ['draft', 'Мастерская Артефактора · Чертёжная', 'img/emblem_fire.jpg']];
  V.theme = function () { return LS.get('velma.theme', 'light'); };
  V.applyTheme = function (t) {
    if (!V.THEMES.some(x => x[0] === t)) t = 'light';
    LS.set('velma.theme', t);
    const night = LS.get('velma.night', '0') === '1';
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-night', night ? '1' : '0');
    const th = V.THEMES.find(x => x[0] === t);
    const img = $('#embImg'); if (img) img.src = night ? 'img/emblem_fire.jpg' : th[2];
    $$('.seal').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    const mt = document.querySelector('meta[name=theme-color]');
    if (mt) mt.content = night ? '#0a0806' : ({ light: '#5b3a1a', dark: '#0b1020', draft: '#2b5d8a' }[t]);
  };
  V.A.theme = el => { V.applyTheme(el.dataset.t); };
  V.A.night = () => { LS.set('velma.night', LS.get('velma.night', '0') === '1' ? '0' : '1'); V.applyTheme(V.theme()); render(); };

  /* ---------- шапка ---------- */
  function drawHeader() {
    $('#hdr').innerHTML =
      '<div class="hrow"><button class="hb" data-act="back" aria-label="Назад">←</button><a class="emb" href="#/" title="В начало"><img id="embImg" alt="VELMA"></a>' +
      '<div class="hname"><h1>Вельма</h1><small>Гримуар-энциклопедия' + (V.reader ? '' : ' автора') + (V.preview ? ' · глазами читателя' : '') + '</small></div></div>' +
      '<div class="hpanel"><div class="seals">' + V.THEMES.map(t => '<button class="seal" data-act="theme" data-t="' + t[0] + '" title="' + esc(t[1]) + '" aria-label="' + esc(t[1]) + '"><img src="' + t[2] + '" alt=""></button>').join('') + '</div>' +
      '<div class="hs"><input id="hq" type="search" placeholder="Поиск по Гримуару…" autocomplete="off" enterkeyhint="search"><button type="button" class="xq" id="hqx" data-act="hqx" aria-label="Очистить">✕</button></div></div>';
    const hp = $('#hdr .hpanel'); if (hp) hp.insertAdjacentHTML('beforeend', '<div class="sky" id="sky"></div>'); V.skyRender();
    V.applyTheme(V.theme()); V.helpify();
  }

  /* ---------- маршрутизация ---------- */
  function parseHash() {
    const h = (location.hash || '#/').replace(/^#\/?/, ''); const q = h.split('?'); const p = q[0].split('/');
    return { name: p[0] || 'home', a: decodeURIComponent(p[1] || ''), b: decodeURIComponent(p[2] || ''), q: new URLSearchParams(q[1] || '') };
  }
  V.go = function (h) { if (location.hash === h) render(); else location.hash = h; };
  function crumbs(r) {
    let id = null;
    if (r.name === 'f' || r.name === 'c') id = r.a;
    if (!id) return r.name === 'home' ? '' : '<div class="crumbs"><a href="#/">⌂ В начало</a></div>';
    const path = V.pathOf(id);
    let h = '<a class="home" href="#/">⌂ В начало</a>';
    path.forEach((n, i) => { h += '<span class="sep">›</span>' + (i === path.length - 1 ? '<b>' + esc(n.title) + '</b>' : '<a href="#/f/' + n.id + '">' + esc(n.title) + '</a>'); });
    return '<div class="crumbs">' + h + '<span class="floor">Этаж ' + path.length + '</span></div>';
  }
  function render() {
    if (!V.DB) return;
    const r = parseHash(); const view = $('#view');
    const fn = V.routes[r.name] || V.routes.home;
    $('#crumbs').innerHTML = crumbs(r);
    let html = '';
    try { html = fn(r); } catch (e) { console.error(e); html = '<div class="box err">Ошибка показа: ' + esc(e.message) + '</div>'; }
    view.innerHTML = html;
    if (V._skipHist) V._skipHist = false; else { const hh = location.hash || '#/'; if (V.hist[V.hist.length - 1] !== hh) V.hist.push(hh); if (V.hist.length > 80) V.hist.shift(); }
    if (V.onRoute) V.onRoute(r);
    view.classList.remove('flip'); void view.offsetWidth; view.classList.add('flip');
    window.scrollTo(0, 0);
    if (V.after && V.after[r.name]) V.after[r.name](r);
    V.closeTip();
  }
  V.render = render;
  window.addEventListener('hashchange', render);

  /* ---------- плашки ---------- */
  V.tile = function (n, opt) {
    opt = opt || {}; const real = V.target(n); if (!real) return '';
    if (real.kind === 'card' && !V.isVisible(real)) return '';
    if (real.kind === 'folder' && !V.hasVisible(real)) return '';
    const isP = n.kind === 'portal';
    const href = (real.kind === 'folder' ? '#/f/' : '#/c/') + real.id;
    const cnt = real.kind === 'folder' ? V.kids(real.id).filter(k => { const t = V.target(k); return t && (t.kind === 'folder' ? V.hasVisible(t) : V.isVisible(t)); }).length : 0;
    return '<a class="tile' + (opt.big ? ' big' : '') + (real.kind === 'folder' ? ' fold' : '') + '" href="' + href + '">' +
      '<span class="ti">' + esc(real.icon || (real.kind === 'folder' ? '📁' : '📜')) + '</span>' +
      '<span class="tx"><b>' + esc(real.title) + '</b><small>' + esc(real.desc || '') + '</small>' +
      '<span class="bd">' + (isP ? '<i class="bg portal">🔗 портал</i>' : '') + (real.draft ? '<i class="bg draft">черновик</i>' : '') + (real.kind === 'folder' && cnt ? '<i class="bg">' + cnt + ' внутри</i>' : '') + (real.sys && !V.reader ? '<i class="bg sys">игра</i>' : '') + '</span></span><i class="chev">›</i></a>';
  };

  /* ---------- главная (этаж 0) ---------- */
  V.routes.home = function () {
    const pil = PILLARS.map(p => V.tile(V.node(p[0]), { big: true })).join('');
    const n = V.nodes().filter(x => x.kind === 'card' && V.isVisible(x)).length;
    return '<div class="floor0"><div class="fl">Этаж 0 · Главная страница Гримуара</div><div class="pillars">' + pil + '</div>' +
      '<div class="tools"><button class="btn pri" data-act="randmystery">🎲 Случайная тайна Гримуара</button></div>' + threadsBlock() +
      '<h2 class="sec">Свитки автора</h2><div class="scrolls">' +
      '<a class="mini" href="#/map">🗺️<b>Атлас</b><small>Карта земель</small></a>' +
      '<a class="mini" href="#/laws">⚖️<b>Законы и Табу</b><small>свиток запретов</small></a>' +
      '<a class="mini" href="#/time">⏳<b>Хронология Эпох</b><small>лента саги</small></a>' +
      '<a class="mini" href="#/dict">🔤<b>А–Я · Словарь</b><small>термины мира</small></a></div>' +
      '<p class="muted center">В Гримуаре ' + n + ' ' + (V.reader ? 'статей' : 'карточек') + '. Откройте столп, чтобы спуститься на этаж ниже.</p></div>';
  };

  /* ---------- папка (этаж N) ---------- */
  V.routes.f = function (r) {
    const f = V.node(r.a); if (!f || f.kind !== 'folder') return '<div class="box">Раздел не найден.</div>';
    const kids = V.kids(f.id).map(k => V.tile(k)).join('');
    let h = '<div class="ftitle"><span class="ti">' + esc(f.icon || '📁') + '</span><div><h2>' + esc(f.title) + '</h2><p class="muted">' + esc(f.desc || '') + '</p></div></div>';
    if (V.canEdit()) h += '<div class="tools"><button data-act="newfolder" data-id="' + f.id + '">＋ Раздел</button><button data-act="newcard" data-id="' + f.id + '">＋ Карточка</button><button data-act="portaladd" data-id="' + f.id + '">🔗 Плашка-портал</button>' +
      (f.parent !== 'root' || true ? '<button data-act="movebranch" data-id="' + f.id + '">⤴ Перенести ветку</button>' : '') + '<button data-act="editfolder" data-id="' + f.id + '">✏️ Изменить</button><button data-act="exportbranch" data-id="' + f.id + '">⬇ .txt</button><button data-act="pubbranch" data-id="' + f.id + '" data-v="1">🌐 Опубликовать всё</button><button data-act="pubbranch" data-id="' + f.id + '" data-v="0">📝 В черновики</button></div>';
    h += '<div class="tiles">' + (kids || '<div class="empty">Здесь пока пусто.' + (V.canEdit() ? ' Добавьте раздел или карточку.' : '') + '</div>') + '</div>';
    return h;
  };
  V.canEdit = () => !V.reader && !V.preview;

  /* ---------- карточка ---------- */
  const FACE = {};
  V.routes.c = function (r) {
    const n = V.node(r.a); if (!n || n.kind !== 'card') return '<div class="box">Карточка не найдена.</div>';
    if (!V.isVisible(n)) return '<div class="box">Эта статья ещё не опубликована автором.</div>';
    const tpl = V.TPL[n.tpl] || V.TPL[2], fc = FACE[n.id] || '';
    const f = n.fields || {};
    let h = '<article class="dos" data-face="' + fc + '"><header class="dh"><span class="ti big cardemoji">' + esc(n.icon || '📜') + '</span><div><h2>' + esc(n.title) + '</h2><div class="meta"><i class="bg tpl">' + tpl.icon + ' ' + esc(tpl.name) + '</i> ' +
      (n.draft ? '<i class="bg draft">Черновик</i>' : n.disputed ? '<i class="bg disp">Спорно</i>' : '<i class="bg ok">Канон</i>') + (n.sys && !V.reader && !V.preview ? ' <i class="bg sys">Системный параметр</i>' : '') + '</div>' + (!n.draft && !n.disputed ? '<div class="canseal gold">✍️ Утверждённый канон</div>' : '<div class="canseal grey">📜 Летопись в работе</div>') + '</div></header>' + (V.cloudBanner ? V.cloudBanner(n) : '') + '<div class="tools noscroll"><button data-act="scrollmode">📜 Режим свитка</button></div>';
    if (n.desc) h += '<p class="lead">' + esc(n.desc) + '</p>';
    // трёхпозиционный переключатель фаз
    h += '<div class="faces" role="group" aria-label="Как меняется объект по фазам">' + V.FACES.map(x => '<button data-act="face" data-id="' + n.id + '" data-f="' + x[0] + '" class="' + (fc === x[0] ? 'on' : '') + '">' + x[2] + ' ' + x[1] + '</button>').join('') + '</div>';
    if (fc) {
      const t = (n.faces || {})[fc];
      h += '<div class="facebox f-' + fc + '"><b>' + V.FACES.find(x => x[0] === fc)[1] + '</b>' + (t ? '<p>' + esc(t) + '</p>' : '<p class="muted">Для этой фазы автор ещё ничего не записал.</p>') + '</div>';
    }
    if (n.gallery && n.gallery.length) h += '<div class="gal">' + n.gallery.map((g, i) => '<img src="' + g + '" data-act="zoom" alt="Иллюстрация ' + (i + 1) + '">').join('') + '</div>';
    if (n.body) h += '<div class="body">' + V.fmt(n.body, n.id) + '</div>';
    // поля шаблона
    let rows = '';
    tpl.fields.forEach(fd => {
      if (fd[2] === 'act') {
        rows += '<div class="fr"><span>Активность по Ликам</span><em>' + V.FACES.map((x, i) => x[2] + ' ' + x[1].replace(' Лик', '') + ': ' + esc(f[['actL', 'actD', 'actN'][i]] || '—')).join(' · ') + '</em></div>';
      } else if (fd[2] === 'pin' || fd[2] === 'area') {
        if (fd[2] === 'area' || (f[fd[0]])) { const v = f[fd[0]]; if (v) rows += '<div class="fr"><span>' + esc(fd[1]) + '</span><em>' + esc(v) + '</em></div>'; }
      } else if (f[fd[0]]) rows += '<div class="fr"><span>' + esc(fd[1]) + '</span><em>' + esc(f[fd[0]]) + '</em></div>';
    });
    (n.extra || []).forEach(e => { if (e.k || e.v) rows += '<div class="fr"><span>' + esc(e.k) + '</span><em>' + esc(e.v) + '</em></div>'; });
    if (rows) h += '<div class="fields">' + rows + '</div>';
    if (n.tpl === 4 && n.floors && n.floors.length) {
      h += '<h4 class="hh">Поэтажная схема</h4><div class="floors">' + n.floors.slice().reverse().map((fl, i) => '<div class="flr"><span class="fn">' + esc(fl.n) + '</span><span class="ft">' + esc(fl.text) + '</span></div>').join('') + '</div>';
    }
    if (n.tabu && n.tabu.trim()) h += '<h4 class="hh">Запреты и табу</h4><ul class="tabu">' + n.tabu.split('\n').filter(x => x.trim()).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (n.tags && n.tags.length) h += '<h4 class="hh">Связи и теги</h4><div class="chips">' + n.tags.map(t => { const c = V.byTitle(t); return c ? '<a class="chip lnk" href="#/c/' + c.id + '">' + esc(c.icon || '') + ' ' + esc(c.title) + '</a>' : '<a class="chip" href="#/search/' + encodeURIComponent(t) + '">#' + esc(t) + '</a>'; }).join('') + '</div>';
    // на карте
    const feats = V.DB.atlas.feats.filter(x => x.card === n.id);
    if (feats.length) { const mp = feats[0].map; h += '<a class="onmap" href="#/map/' + mp + '?card=' + n.id + '">🗺️ Показать на карте (' + feats.length + ')</a>'; }
    // порталы
    const por = V.nodes().filter(p => p.kind === 'portal' && p.target === n.id);
    if (por.length) h += '<p class="muted">🔗 Показана также в: ' + por.map(p => { const pf = V.node(p.parent); return pf ? '<a href="#/f/' + pf.id + '">' + esc(pf.title) + '</a>' : ''; }).join(', ') + '</p>';
    // где ещё упоминается
    const mn = V.mentions(n);
    h += '<h4 class="hh">Где ещё упоминается</h4>' + (mn.length ? '<div class="chips">' + mn.map(c => '<a class="chip" href="#/c/' + c.id + '">' + esc(c.icon || '') + ' ' + esc(c.title) + '</a>').join('') + '</div>' : '<p class="muted">Пока нигде.</p>');
    // действия
    const pinned = V.DB.settings.pinned.includes(n.id);
    h += '<div class="tools bottom"><button data-act="pinadd" data-id="' + n.id + '">' + (pinned ? '📌 Убрать из подборки' : '📌 В подборку главы') + '</button>';
    if (V.canEdit()) h += '<a class="btn" href="#/e/' + n.id + '">✏️ Править</a><button data-act="portalto" data-id="' + n.id + '">🔗 Показать ещё в разделе…</button><button data-act="movecard" data-id="' + n.id + '">⤴ Перенести</button><button class="danger" data-act="delnode" data-id="' + n.id + '">🗑 Удалить</button>';
    h += '</div>';
    const sob = String(V.CFG['адресСобора'] || '').trim();
    if (/^https?:\/\//i.test(sob)) h += '<a class="sobor" href="' + esc(sob + (sob.indexOf('?') >= 0 ? '&' : '?') + 'card=' + encodeURIComponent(n.id)) + '" target="_blank" rel="noopener">⚔️ Открыть в Соборе Вельмы</a>';
    h += '</article>';
    return h;
  };
  V.A.face = el => { const id = el.dataset.id, f = el.dataset.f; FACE[id] = FACE[id] === f ? '' : f; render(); };
  V.A.zoom = el => { V.sheet('<img class="zoomimg" src="' + el.src + '" alt="">', 'zoom'); };

  /* ---------- подсказки ---------- */
  V.closeTip = () => { const t = $('#tip'); if (t) t.classList.remove('on'); };
  V.A.tip = (el, ev) => {
    const t = $('#tip'); const c = el.dataset.card;
    t.innerHTML = '<b>' + esc(el.dataset.t) + '</b><p>' + esc(el.dataset.def || 'Описание ещё не записано.') + '</p>' + (c ? '<a href="#/c/' + c + '">Открыть карточку ›</a>' : '');
    const r = el.getBoundingClientRect(); t.classList.add('on');
    const w = Math.min(300, window.innerWidth - 20); t.style.maxWidth = w + 'px';
    let x = Math.max(10, Math.min(window.innerWidth - w - 10, r.left)); let y = r.bottom + 8 + window.scrollY;
    if (r.bottom + 140 > window.innerHeight) y = r.top - t.offsetHeight - 8 + window.scrollY;
    t.style.left = x + 'px'; t.style.top = y + 'px'; ev.stopPropagation();
  };

  /* ---------- окно-лист ---------- */
  V.sheet = function (html, cls) {
    let s = $('#sheet'); s.className = 'on ' + (cls || '');
    s.innerHTML = '<div class="shb"><button class="shx" data-act="sheetx" aria-label="Закрыть">✕</button><div class="shc">' + html + '</div></div>';
    document.body.classList.add('noscroll');
  };
  V.sheetClose = function () { const s = $('#sheet'); s.className = ''; s.innerHTML = ''; document.body.classList.remove('noscroll'); };
  V.A.sheetx = () => V.sheetClose();
  V.toast = function (m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(V._tt); V._tt = setTimeout(() => t.classList.remove('on'), 2600); };

  /* ---------- клики ---------- */
  /* справки «?» (v1.0.5): только для автора, вызывающий код сам проверяет режим */
  V.isMasterMode = () => !V.reader && !V.preview && V.hasSession();
  { const _sh = V.sheet; V.sheet = function () { const r = _sh.apply(this, arguments); if (V.helpify) V.helpify(); return r; }; }
  /* справки «?» (v1.0.7): один знак — одно модальное окно поверх экрана, вёрстка не двигается */
  V.HELP = V.HELP || {};
  V.renderHelpBtn = function (helpId, text) {
    V.HELP[helpId] = text;
    return '<button type="button" class="velma-help-btn" data-help="' + esc(helpId) + '" aria-label="Справка">?</button>';
  };
  window.renderHelpBtn = V.renderHelpBtn;
  V.helpModal = function (title, text) {
    V.helpClose();
    const d = document.createElement('div'); d.id = 'helpmodal';
    d.innerHTML = '<div class="hm-box" role="dialog" aria-modal="true"><button type="button" class="hm-x" aria-label="Закрыть">✕</button><div class="hm-h">❔ Справка</div><div class="hm-t"></div></div>';
    d.querySelector('.hm-t').textContent = text;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.hm-x')) V.helpClose(); });
    document.body.appendChild(d);
  };
  V.helpClose = () => { const m = $('#helpmodal'); if (m) m.remove(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') V.helpClose(); });
  document.addEventListener('click', ev => {
    const hb = ev.target.closest && ev.target.closest('.velma-help-btn');
    if (!hb) return;
    ev.preventDefault(); ev.stopPropagation();
    V.helpModal('', V.HELP[hb.dataset.help] || 'Справка для этого элемента пока не написана.');
  }, true);
  /* автоматические «?» у заголовков и ключевых кнопок по всему сайту: [селектор или data-act, текст, только автор] */
  const BTN = {
    newfolder: ['＋ Раздел создаёт новый подраздел внутри текущего. Назовите его и выберите значок — внутри можно создавать карточки и ещё подразделы.', 1],
    newcard: ['＋ Карточка создаёт новую статью в этом разделе: значок, название, краткое описание, текст с разметкой и фазы по Ликам.', 1],
    portaladd: ['🔗 Плашка-портал показывает ссылку на карточку из другого раздела, не копируя её: одна карточка живёт в одном месте, а видна в нескольких.', 1],
    movebranch: ['⤴ Перенести ветку переносит весь раздел вместе со всем содержимым в другое место Гримуара.', 1],
    exportbranch: ['⬇ .txt выгружает все тексты этого раздела одним текстовым файлом.', 1],
    pubbranch: ['Опубликовать всё делает видимыми для читателей все черновики ветки; «В черновики» прячет ветку от читателей.', 1],
    movecard: ['⤴ Перенести перемещает эту карточку в другой раздел.', 1],
    night: ['Ночь Безлика — тёмное оформление сайта для чтения ночью. Выключается тем же переключателем.', 0],
    backup: ['💾 Сохранить резервную копию скачивает файл со всей книгой на ваше устройство. Хранится только у вас.', 1],
    cloudpush: ['☁️ Сохранить книгу в облако отправляет книгу в вашу Google-Таблицу. Перед отправкой автоматически делается снимок.', 1],
    cloudpull: ['📥 Загрузить свежую книгу из облака: по умолчанию «Объединить и дополнить» — недостающее добавляется, ваши записи не теряются, а спорные карточки сохраняются в двух версиях.', 1],
    canonup: ['Заливка .txt-оригиналов канона в закрытый лист «Канон_Оригиналы». На них опирается ИИ-Хранитель. Читатели этих текстов не видят.', 1],
    linkcheck: ['Проверка ссылок находит [[ссылки]] без карточки (создать черновик в 1 клик) и старые черновые названия.', 1],
    threads: ['Путеводитель — открытая подборка для читателей. Закрытая нить — рабочий блокнот автора для глав. Видимость выбирается при создании.', 1],
    revert: ['⏪ Откатить версию: два набора снимков книги — Backup (5 недавних) и Old Backup (5 архивных). Любой можно восстановить в один клик.', 1],
    authorguide: ['Руководство автора: как работать с Мастерской, редактором и публикацией.', 1],
    preview: ['👁 Глазами читателя показывает сайт так, как его видят посетители: без черновиков и без инструментов автора.', 1],
    newrec: ['➕ Новая запись — быстрый способ добавить статью: заполните поля и опубликуйте в раздел или сохраните черновик.', 1],
    termnew: ['＋ Мини-термин добавляет определение в одну строку в Словарь.', 1],
    tlnew: ['＋ Событие добавляет запись на ленту эпох.', 1],
    mapnew: ['＋ Добавить новую карту создаёт слот для ещё одной карты или острова.', 1],
    rulertog: ['📏 Линейка пути: касайтесь карты — получится ломаная; внизу время пути на обозе, верхом и морем по канону Вельмы.', 0],
    randmystery: ['🎲 Открывает случайную опубликованную статью со статусом «Канон».', 0],
    scrollmode: ['📜 Режим свитка скрывает всё лишнее: остаётся страница для чтения с кнопками А- / А+.', 0],
    skyfl: ['Два плавающих дня года стоят вне месяцев: в эти дни нет Лико, луна не видна, а остров Белмора скрыт.', 0]
  };
  const HEAD = [
    ['#hdr .hname h1', 'Шапка Гримуара: «←» — назад, значок — на главную, три круга — темы оформления, поле — поиск, «▲» сворачивает шапку в компактную полоску.', 0, 'append'],
    ['#sky .skycap', '«Живое небо Вельмы» — календарь Ликов: 28 делений месяца. 1–13 Тёмное Лико, 14 Светлая ночь, 15–27 Светлое Лико, 28 Безликая ночь. Коснитесь деления, чтобы выбрать день; месяц выбирается списком.', 0, 'append'],
    [/Словарь/, 'Словарь собирается сам из строки «Мини-термин» в карточках. Касание термина открывает карточку.', 0],
    [/^Поиск/, 'Поиск идёт по названиям, кратким описаниям, тегам и тексту статей.', 0],
    [/Карта земель/, 'Атлас: выберите карту вверху, слои включайте кнопками. Касание метки открывает карточку. «📏 Линейка пути» считает время дороги.', 0],
    [/Хронология/, 'Лента событий по эпохам Вельмы. У автора есть кнопки добавления и выгрузки.', 0],
    [/Законы и Табу/, 'Свиток запретов Вельмы — собирается из поля «Запреты и табу» в карточках.', 0],
    [/Свитки автора/, 'Свитки — быстрые входы в избранные разделы и инструменты Гримуара.', 0],
    [/Путеводитель/, 'Путеводитель — пошаговое знакомство с миром: открывайте нити по порядку.', 0],
    [/Подборка/, 'Подборка — до 5 закреплённых карточек, нужных для текущей главы. Закрепляется кнопкой 📌 в карточке.', 1],
    [/Мастерская автора/, 'Мастерская — рабочее место автора: копии, облако, новые записи, дубли, оригиналы для ИИ, откат версий.', 1],
    [/ИИ-Хранитель/, 'ИИ-Хранитель отвечает по загруженным оригиналам (строго), даёт идеи (по согласованию) или раскладывает заметки по карточкам. Всё сохраняется только после вашей проверки.', 1],
    [/Все записи/, 'Здесь все записи раздела. Касание открывает карточку.', 0]
  ];
  V.helpify = function () {
    const master = V.isMasterMode && V.isMasterMode();
    const put = (el, key, text, how) => {
      if (!el || el.dataset.hh) return; el.dataset.hh = '1'; V.HELP[key] = text;
      const h = '<button type="button" class="velma-help-btn" data-help="' + esc(key) + '" aria-label="Справка">?</button>';
      el.insertAdjacentHTML(how === 'append' ? 'beforeend' : 'afterend', h);
    };
    Object.keys(BTN).forEach(k => { if (BTN[k][1] && !master) return; $$('[data-act="' + k + '"]').forEach(el => { if (!el.closest('.velma-help-btn')) put(el, 'a_' + k, BTN[k][0]); }); });
    HEAD.forEach((h, i) => {
      if (h[2] && !master) return;
      if (typeof h[0] === 'string') $$(h[0]).forEach(el => put(el, 'h_' + i, h[1], h[3]));
      else $$('h2,h3').forEach(el => { if (h[0].test(el.textContent) && !el.closest('.propcard')) put(el, 'h_' + i, h[1]); });
    });
    const hs = location.hash || '#/', main = $('main') || document, h2 = main.querySelector && main.querySelector('h2');
    if (h2 && /^#\/f\//.test(hs)) put(h2, 'h_sect', 'Раздел: внутри подразделы и карточки. Касайтесь, чтобы открыть. ' + (master ? 'Кнопки автора вверху добавляют подраздел, карточку, плашку-портал или переносят ветку.' : ''));
    if (h2 && /^#\/c\//.test(hs)) put(h2, 'h_card', 'Карточка-статья. Вверху: значок, название, путь и печать статуса. Переключатель Ликов меняет описание по фазам, «📜 Режим свитка» даёт чистый лист для чтения.');
    const kb = $('#keeperBtn'); if (kb) put(kb, 'a_keeper', 'ИИ-Хранитель — помощник автора: отвечает по оригиналам канона, предлагает идеи, раскладывает заметки по карточкам. Виден только вам.');
  };
  V.sheetHelpHook = true;

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (el && V.A[el.dataset.act]) { if (el.tagName === 'A' && el.dataset.act !== 'tip') ev.preventDefault(); V.A[el.dataset.act](el, ev); return; }
    if (!ev.target.closest('#tip')) V.closeTip();
    if (ev.target.id === 'sheet') V.sheetClose();
  });

  /* ---------- вход автора по ПИН-коду (v1.0.4) ---------- */
  async function pbk(pw, salt, iters) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Для проверки ПИН-кода нужен защищённый адрес (https или localhost).');
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iters }, k, 256);
    return Array.prototype.map.call(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  }
  V.chkHash = async (pw, rec) => (await pbk(pw, rec.salt, rec.iters)) === rec.hash;
  /* хэш ПИН-кода задаёт только владелец (Пульт → author_auth.json); в браузере ПИН создать нельзя */
  V.authRec = () => (V.AUTH && V.AUTH.hash && V.AUTH.salt) ? V.AUTH : null;
  V.hasSession = () => LS.get('velma.sess', '0') === '1';
  V.isAuthorDevice = () => LS.get('velma.author', '0') === '1';
  V.startSession = () => { LS.set('velma.sess', '1'); LS.set('velma.author', '1'); };
  V.endSession = () => { LS.set('velma.sess', '0'); try { sessionStorage.removeItem('velma.br'); } catch (e) { } };
  /* зашифрованный «мост» к облаку: расшифровывается в браузере только после верного ПИН-кода */
  const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
  V.unlockBridge = async function (pin) {
    const b = V.BRIDGE; if (!b) return null;
    try {
      const te = new TextEncoder(), sub = crypto.subtle, salt = b64(b.salt), nonce = b64(b.nonce), ct = b64(b.ct), tag = b64(b.tag);
      const km = await sub.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
      const bits = new Uint8Array(await sub.deriveBits({ name: 'PBKDF2', salt, iterations: b.iters, hash: 'SHA-256' }, km, 512));
      const ek = await sub.importKey('raw', bits.slice(0, 32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const mk = await sub.importKey('raw', bits.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
      const msg = new Uint8Array(nonce.length + ct.length); msg.set(nonce); msg.set(ct, nonce.length);
      if (!(await sub.verify('HMAC', mk, tag, msg))) return null;
      const pt = new Uint8Array(ct.length);
      for (let i = 0; i * 32 < ct.length; i++) {
        const blk = new Uint8Array(nonce.length + 4); blk.set(nonce); new DataView(blk.buffer).setUint32(nonce.length, i, false);
        const ks = new Uint8Array(await sub.sign('HMAC', ek, blk));
        for (let j = 0; j < 32 && i * 32 + j < ct.length; j++) pt[i * 32 + j] = ct[i * 32 + j] ^ ks[j];
      }
      return JSON.parse(new TextDecoder().decode(pt));
    } catch (e) { return null; }
  };
  V.bridge = () => { try { return JSON.parse(sessionStorage.getItem('velma.br') || 'null'); } catch (e) { return null; } };
  let fails = 0, lockUntil = 0;
  /* окно ввода ПИН-кода автора: ровно одно поле, создавать ПИН нельзя */
  V.askPin = function (cb, opt) {
    const rec = V.authRec();
    if (!rec) { V.sheet('<h3>✒️ Мастерская автора</h3><p class="muted">ПИН-код автора на этом сайте ещё не задан владельцем. Войти пока нельзя.</p><button class="btn ghost" data-act="sheetx">Закрыть</button>', 'small'); return; }
    V.sheet('<h3>✒️ Введите ПИН-код автора</h3><div class="pwrow"><input id="apin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="ПИН-код"><button type="button" class="eye" id="aeye" aria-label="Показать или скрыть ПИН-код">👁</button></div><div id="aerr" class="err hide"></div><button class="btn pri" id="ago">Войти</button>', 'small');
    const err = m => { const e = $('#aerr'); e.textContent = m; e.classList.remove('hide'); };
    const go = async () => {
      const pin = $('#apin').value.trim(); if (!pin) return;
      if (Date.now() < lockUntil) return err('Слишком много попыток. Подождите ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' сек.');
      let ok = false; try { ok = await V.chkHash(pin, rec); } catch (e) { return err('Не удалось проверить: ' + e.message); }
      if (!ok) { if (++fails >= 3) { lockUntil = Date.now() + 15000; fails = 0; } return err('Неверный ПИН-код.'); }
      fails = 0; const br = await V.unlockBridge(pin); if (br) sessionStorage.setItem('velma.br', JSON.stringify(br));
      if (!(opt && opt.noSession)) V.startSession(); V.sheetClose(); cb(br);
    };
    $('#aeye').onclick = () => { const i = $('#apin'), h = i.type === 'password'; i.type = h ? 'text' : 'password'; $('#aeye').textContent = h ? '🙈' : '👁'; i.focus(); };
    $('#ago').onclick = go; $('#apin').addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); setTimeout(() => $('#apin') && $('#apin').focus(), 60);
  };
  /* доступ к облаку: если мост уже открыт — сразу, иначе просим ПИН-код (ПИН нигде не хранится) */
  V.needBridge = function (cb) {
    if (!V.BRIDGE) { V.toast('Облако не настроено владельцем (Пульт → «ВСЁ В ОДНОМ»).'); return; }
    const br = V.bridge(); if (br) return cb(br);
    V.askPin(b => { if (b) cb(b); else V.toast('Не удалось открыть мост к облаку'); }, { noSession: false });
  };
  /* вход в Мастерскую: из «☰ Ещё» или по удержанию версии */
  V.openMaster = function () {
    if (V.hasSession() && !V.reader) { V.go('#/master'); return; }
    V.askPin(() => { sessionStorage.setItem('velma.gomaster', '1'); location.reload(); });
  };
  function closedScreen() {
    $('#lock').className = 'on';
    $('#lock').innerHTML = '<div class="lk"><img class="lkimg" src="img/splash.jpg" alt="Вельма"><h2>Гримуар пока закрыт</h2><p class="muted">Автор ещё не открыл мир для читателей.</p><button class="btn ghost" id="lkm">✒️ Я автор — войти</button></div>';
    $('#lkm').onclick = () => V.askPin(() => { sessionStorage.setItem('velma.gomaster', '1'); location.reload(); });
  }
  /* удержание 2 секунды на номере версии */
  function bindVersion() {
    const v = $('#ver'); let t = null;
    const start = () => { clearTimeout(t); t = setTimeout(() => { t = null; V.openMaster(); }, 2000); };
    const stop = () => { clearTimeout(t); t = null; };
    v.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach(x => v.addEventListener(x, stop));
    v.addEventListener('contextmenu', e => e.preventDefault());
    v.textContent = V.VERSION;
  }

  /* ---------- запуск ---------- */
  async function fetchJson(u) { try { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } }
  /* прямые ссылки для моста с «Вельма Браузером»: ?card=ID (карточка) и ?section=ID (раздел) */
  function readDeep() {
    try {
      const q = new URLSearchParams(location.search), id = q.get('card') || q.get('section');
      if (id && /^[\w\-]{1,64}$/.test(id)) sessionStorage.setItem('velma.deep', JSON.stringify({ id }));
      if (q.has('card') || q.has('section')) history.replaceState(null, '', location.pathname + location.hash);
    } catch (e) { }
  }
  function takeDeep() {
    let d = null; try { d = JSON.parse(sessionStorage.getItem('velma.deep') || 'null'); sessionStorage.removeItem('velma.deep'); } catch (e) { }
    if (!d) return false;
    const n = V.DB.nodes[d.id];
    if (n && (n.kind === 'folder' || n.kind === 'card')) { location.hash = (n.kind === 'folder' ? '#/f/' : '#/c/') + n.id; return true; }
    V._deepMiss = true; return false;
  }
  V.boot = async function () {
    readDeep(); bindVersion(); V.applyTheme(V.theme());
    if (!sessionStorage.getItem('velma.splash')) {
      sessionStorage.setItem('velma.splash', '1'); const sp = $('#splash'); if (sp) { sp.classList.add('on'); setTimeout(() => sp.classList.remove('on'), 1300); }
    }
    V.CFG = (await fetchJson('config.json')) || {};
    const ping = await fetchJson('__ping'); V.server = !!(ping && ping.ok);
    if (V.server) { const c2 = await fetchJson('__cfg'); if (c2) V.CFG = Object.assign(V.CFG, c2); }
    V.AUTH = await fetchJson('author_auth.json'); V.BRIDGE = await fetchJson('author_bridge.json'); if (!(V.BRIDGE && V.BRIDGE.ct)) V.BRIDGE = null;
    const pub = await fetchJson('world_public.json'); V.pubWorld = pub && pub.nodes ? pub : null;
    const pubOn = !!(V.pubWorld && V.pubWorld['режим'] === 'public');
    if (V.hasSession()) {
      let local = await kvGet('db'), srv = null;
      if (V.server) { const r = await fetchJson('__db'); if (r && r.ok && r.db) srv = r.db; }
      const best = [local, srv].filter(Boolean).sort((a, b) => (b.rev || 0) - (a.rev || 0))[0];
      V.DB = fixDB(best || newDB());
      if (!best) await V.saveNow();
    } else if (pubOn) { V.reader = true; V.DB = fixDB(JSON.parse(JSON.stringify(V.pubWorld))); }
    else { closedScreen(); return; }
    $('#lock').className = ''; $('#lock').innerHTML = '';
    const deepOk = takeDeep();
    drawHeader(); if (V.navInit) V.navInit(); render();
    if (V._deepMiss) V.toast('Запись не найдена или ещё не опубликована');
    if (!deepOk && sessionStorage.getItem('velma.gomaster')) { sessionStorage.removeItem('velma.gomaster'); V.go('#/master'); }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const hadCtl = !!navigator.serviceWorker.controller;
      const bar = reg => { if ($('#updbar')) return; const d = document.createElement('div'); d.id = 'updbar'; d.innerHTML = '<span>✨ Вышла новая редакция Гримуара</span><button type="button" id="updgo">Обновить</button>'; document.body.appendChild(d); $('#updgo').onclick = () => { if (reg.waiting) reg.waiting.postMessage('skipWaiting'); else location.reload(); }; };
      navigator.serviceWorker.register('sw.js').then(reg => {
        if (reg.waiting && hadCtl) bar(reg);
        reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) bar(reg); }); });
        setInterval(() => { try { reg.update(); } catch (e) { } }, 30 * 60 * 1000);
      }).catch(() => { });
      let rl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl && !rl) { rl = true; location.reload(); } });
    }
  };


  /* ---------- Путеводитель / нити (v1.0.6) ---------- */
  const threadsOf = () => ((V.DB.settings || {}).threads || []).filter(t => t.vis === 'open' || (t.vis === 'closed' && V.isMasterMode()));
  function threadsBlock() {
    const L = threadsOf().filter(t => t.ids.some(i => V.node(i) && V.isVisible(V.node(i))));
    if (!L.length) return '';
    return '<h2 class="sec">🧭 Путеводитель</h2><div class="scrolls">' + L.map(t => '<a class="mini" href="#" data-act="thopen" data-id="' + esc(t.id) + '">' + (t.vis === 'closed' ? '🔒' : '🌍') + '<b>' + esc(t.title) + '</b><small>' + (t.vis === 'closed' ? 'нить автора' : 'шагов: ' + t.ids.length) + '</small></a>').join('') + '</div>';
  }
  V.A.thopen = el => {
    const t = threadsOf().find(x => x.id === el.dataset.id); if (!t) return;
    V.sheet('<h3>' + (t.vis === 'closed' ? '🔒 ' : '🧭 ') + esc(t.title) + '</h3><div class="list">' + t.ids.map(i => V.node(i)).filter(n => n && V.isVisible(n)).map((n, k) => '<a class="btn" href="#/c/' + n.id + '" data-act="sheetx">' + (k + 1) + '. ' + esc(n.icon || '') + ' ' + esc(n.title) + '</a>').join('') + '</div>');
  };
  V.A.randmystery = () => {
    const L = V.nodes().filter(n => n.kind === 'card' && V.isVisible(n) && !n.draft && !n.disputed && !n.sys);
    if (!L.length) { V.toast('Пока нет статей со статусом «Канон»'); return; }
    V.go('#/c/' + L[Math.floor(Math.random() * L.length)].id);
  };
  /* ---------- режим свитка ---------- */
  V.A.scrollmode = () => {
    document.body.classList.add('scrollmode');
    let sf = +LS.get('velma.sf', '18') || 18; const set = v => { sf = Math.max(13, Math.min(34, v)); LS.set('velma.sf', String(sf)); document.documentElement.style.setProperty('--sf', sf + 'px'); }; set(sf);
    if (!$('#scrollbar')) { const d = document.createElement('div'); d.id = 'scrollbar'; d.innerHTML = '<button data-act="sfm">А-</button><button data-act="sfp">А+</button><button data-act="scrollexit">✕ Выйти</button>'; document.body.appendChild(d); }
    V._sfSet = set; V._sfGet = () => sf; window.scrollTo(0, 0);
  };
  V.A.sfm = () => V._sfSet(V._sfGet() - 2); V.A.sfp = () => V._sfSet(V._sfGet() + 2);
  V.A.scrollexit = () => { document.body.classList.remove('scrollmode'); const b = $('#scrollbar'); if (b) b.remove(); };
  window.addEventListener('hashchange', () => { if (document.body.classList.contains('scrollmode') && !/^#\/c\//.test(location.hash)) V.A.scrollexit(); });

  /* ---------- «Живое небо Вельмы» (v1.0.6): 28 делений, 13 месяцев + 2 плавающих дня ---------- */
  const MONTHS = ['Снежняк', 'Морозник', 'Метельник', 'Капельник', 'Ручейник', 'Цветень', 'Травень', 'Громовик', 'Жарник', 'Медовик', 'Листопадник', 'Хмурень', 'Ледник'];
  V.sky = (() => { let s = { m: 1, d: 1, fl: 0 }; try { s = Object.assign(s, JSON.parse(LS.get('velma.sky', '{}'))); } catch (e) { } return s; })();
  V.skyPhase = function (s) {
    s = s || V.sky;
    if (s.fl) return { k: 'fl', name: 'Плавающий день без Лико', txt: 'Луна не видна на небе. Остров Белмора полностью скрыт.' };
    if (s.d <= 13) return { k: 'dark', name: 'Тёмное Лико', txt: 'Усиливает магию тьмы, теней, снов, ритуалов памяти, договоров с духами и элементалей Сумеров.' };
    if (s.d === 14) return { k: 'spark', name: 'Светлая ночь', txt: 'Переход от Тёмного Лика к Светлому — ночь надежды, огней и скорого возвращения света.' };
    if (s.d <= 27) return { k: 'light', name: 'Светлое Лико', txt: 'Усиливает магию света, воды, роста, исцеления, природную магию Навемари и элементалей Тихунов.' };
    return { k: 'none', name: 'Безликая ночь', txt: 'Тишина, защита дома, поминовение и покой. В эту ночь исчезает остров Белмора.' };
  };
  V.skyHidesBelmora = () => V.sky.fl > 0 || V.sky.d === 28;
  V.skyRender = function () {
    const el = $('#sky'); if (!el) return; const s = V.sky, ph = V.skyPhase();
    let cells = ''; for (let i = 1; i <= 28; i++) { const k = i <= 13 ? 'dark' : i === 14 ? 'spark' : i <= 27 ? 'light' : 'none'; cells += '<i class="sc ' + k + (!s.fl && i === s.d ? ' cur' : '') + ([1, 7, 14, 21, 28].includes(i) ? ' key' : '') + '" data-act="skyday" data-d="' + i + '" title="День ' + i + '"><b>' + i + '</b></i>'; }
    el.innerHTML = '<div class="skyrow"><span class="dot dk" aria-label="Тёмное Лико"></span><div class="cap' + (s.fl ? ' fl' : '') + '">' + cells + '</div><span class="dot lt" aria-label="Светлое Лико"></span></div>' +
      '<div class="skyctl"><select id="skym" aria-label="Месяц">' + MONTHS.map((n, i) => '<option value="' + (i + 1) + '"' + (s.m === i + 1 ? ' selected' : '') + '>' + (i + 1) + '. ' + n + '</option>').join('') + '</select>' +
      '<button type="button" class="btn s' + (s.fl ? ' pri' : '') + '" data-act="skyfl">2 плавающих дня без Лико' + (s.fl ? ': день ' + s.fl : '') + '</button></div>' +
      '<div class="skycap"><b>' + (s.fl ? 'Месяц ' + MONTHS[s.m === 13 ? 12 : 0] + ', плавающий день ' + s.fl : MONTHS[s.m - 1] + ', день ' + s.d) + ' · ' + ph.name + '</b><br>' + ph.txt + '</div>';
    const sel = $('#skym'); if (sel) sel.onchange = () => { V.sky.m = +sel.value; skySave(); };
  };
  function skySave() { LS.set('velma.sky', JSON.stringify(V.sky)); V.skyRender(); document.dispatchEvent(new Event('velma-sky')); }
  V.A.skyday = el => { V.sky.d = +el.dataset.d; V.sky.fl = 0; skySave(); };
  V.A.skyfl = () => { V.sky.fl = (V.sky.fl + 1) % 3; if (V.sky.fl && V.sky.m !== 1 && V.sky.m !== 13) V.sky.m = 1; skySave(); };

  V.fetchJson = fetchJson; V.fixDB = fixDB; V.newDB = newDB;
})(window.V);
