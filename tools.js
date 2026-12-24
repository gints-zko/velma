/* Вельма v1.0.0 — словарь А–Я, писательские инструменты, пульт автора, резервные копии, облако. */
(function (V) {
  'use strict';
  const { $, $$, esc, uid } = V;
  const dl = (name, text, type) => { const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); };
  V.download = dl;
  const stamp = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()); };

  /* ---------- словарь А–Я ---------- */
  const ALPHA = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('');
  const letterOf = s => { let c = (s || '').trim().replace(/^[«"“(]+/, '').charAt(0).toUpperCase(); return c === 'Ё' ? 'Е' : c; };
  function topOf(n) { const p = V.pathOf(n.id); return p.length > 1 ? p[0].id : ''; }
  const mh = (id, t) => (V.isMasterMode && V.isMasterMode()) ? V.renderHelpBtn(id, t) : '';
  V.routes.dict = function (r) {
    const topic = r.q.get('t') || '', q = (r.q.get('q') || '').toLowerCase();
    let ents = [];
    V.nodes().forEach(n => { if (n.kind === 'card' && V.isVisible(n)) ents.push({ t: n.title, d: n.term || n.desc, id: n.id, top: topOf(n) }); });
    V.DB.terms.forEach(t => ents.push({ t: t.term, d: t.def, id: null, top: 'mini', tid: t.id, sub: t.topic }));
    if (topic) ents = ents.filter(e => e.top === topic);
    if (q) ents = ents.filter(e => (e.t + ' ' + e.d).toLowerCase().includes(q));
    ents.sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    const by = {}; ents.forEach(e => { const l = letterOf(e.t); (by[l] = by[l] || []).push(e); });
    const tops = [['', 'Все']].concat(['p_cosmos', 'p_pantheon', 'p_magic', 'p_map'].map(i => [i, (V.node(i) || {}).title || i])).concat([['mini', 'Мини-термины']]);
    let h = '<h2>А–Я · Словарь</h2>' + mh('ht_dict', 'Словарь собирается сам из строки «Мини-термин» в карточках. Чтобы слово появилось здесь, заполните это поле в редакторе.') + '<div class="ruler">' + ALPHA.map(l => by[l] ? '<a href="#" data-act="jump" data-l="' + l + '" class="on">' + l + '</a>' : '<span>' + l + '</span>').join('') + '</div>' +
      '<input id="dq" placeholder="Найти слово…" value="' + esc(r.q.get('q') || '') + '" autocomplete="off"><div class="chips">' + tops.map(t => '<a class="chip' + (topic === t[0] ? ' on' : '') + '" href="#/dict?t=' + t[0] + '">' + esc(t[1]) + '</a>').join('') + '</div>';
    if (V.canEdit()) h += '<div class="tools"><button data-act="termnew">＋ Мини-термин</button></div>';
    const keys = Object.keys(by).sort((a, b) => ALPHA.indexOf(a) - ALPHA.indexOf(b));
    h += keys.map(l => '<section id="L' + l + '"><h3 class="lt">' + l + '</h3>' + by[l].map(e => '<div class="de">' + (e.id ? '<a href="#/c/' + e.id + '"><b>' + esc(e.t) + '</b></a>' : '<b>' + esc(e.t) + '</b> <i class="bg">терм.</i>' + (V.canEdit() ? ' <button class="x s" data-act="termedit" data-id="' + e.tid + '">✎</button>' : '')) + '<span>' + esc(e.d || '') + '</span></div>').join('') + '</section>').join('') || '<div class="empty">Ничего не найдено.</div>';
    return h;
  };
  V.after.dict = function (r) { const i = $('#dq'); if (i) i.oninput = () => { const q = i.value; clearTimeout(V._dq); V._dq = setTimeout(() => { const t = r.q.get('t') || ''; history.replaceState(null, '', '#/dict?t=' + t + '&q=' + encodeURIComponent(q)); V.render(); const j = $('#dq'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } }, 250); }; };
  V.A.jump = (el) => { const s = $('#L' + el.dataset.l); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  function termForm(t) {
    V.sheet('<h3>Мини-термин</h3><label>Слово</label><input id="tf_t" value="' + esc(t.term || '') + '"><label>Определение одной строкой</label><textarea id="tf_d" rows="2">' + esc(t.def || '') + '</textarea><label>Тема (необязательно)</label><input id="tf_p" value="' + esc(t.topic || '') + '"><button class="btn pri" id="tf_s">Сохранить</button>' + (t.id && V.DB.terms.some(x => x.id === t.id) ? '<button class="btn danger" id="tf_x">Удалить</button>' : ''), 'small');
    $('#tf_s').onclick = () => { if (!$('#tf_t').value.trim()) return; t.term = $('#tf_t').value.trim(); t.def = $('#tf_d').value.trim(); t.topic = $('#tf_p').value.trim(); if (!V.DB.terms.some(x => x.id === t.id)) V.DB.terms.push(t); V.save(); V.sheetClose(); V.render(); };
    const x = $('#tf_x'); if (x) x.onclick = () => { V.DB.terms = V.DB.terms.filter(y => y.id !== t.id); V.save(); V.sheetClose(); V.render(); };
  }
  V.A.termnew = () => termForm({ id: uid('t') });
  V.A.termedit = el => termForm(V.DB.terms.find(t => t.id === el.dataset.id));

  /* ---------- поиск ---------- */
  V.routes.search = function (r) {
    const q = (r.a || '').toLowerCase();
    let h = '<h2>Поиск</h2>' + mh('ht_search', 'Ищет по названиям, кратким описаниям, тегам и тексту статей. Для автора найденные черновики помечены.') + '' + (q.length > 1 ? '' : '<p class="muted">Введите слово или фразу в строку поиска вверху (стрелка 🔽 в углу раскрывает шапку).</p>');
    if (q.length > 1) {
      const res = V.nodes().filter(n => n.kind === 'card' && V.isVisible(n) && (n.title + ' ' + (n.alias || []).join(' ') + ' ' + V.cardText(n)).toLowerCase().includes(q));
      h += '<div class="tiles">' + (res.map(n => V.tile(n)).join('') || '<div class="empty">Ничего не найдено.</div>') + '</div>';
    }
    return h;
  };
  V.after.search = function () { };

  /* ---------- случайный свиток ---------- */
  V.A.rnd = () => { const c = V.nodes().filter(n => n.kind === 'card' && V.isVisible(n)); if (!c.length) return V.toast('Карточек пока нет'); V.go('#/c/' + c[Math.floor(Math.random() * c.length)].id); };

  /* ---------- подборка под сцену главы ---------- */
  function cardPlain(n, full) {
    const f = n.fields || {}, tpl = V.TPL[n.tpl] || V.TPL[2];
    let t = n.title.toUpperCase() + '\n' + (n.draft ? '[черновик]\n' : '') + (n.desc ? n.desc + '\n' : '');
    if (n.body) t += '\n' + n.body.replace(/^◆ /gm, '').trim() + '\n';
    const rows = []; tpl.fields.forEach(fd => { if (fd[2] === 'act') rows.push('Активность по Ликам: ' + ['actL', 'actD', 'actN'].map((k, i) => V.FACES[i][1] + ' — ' + (f[k] || '—')).join('; ')); else if (f[fd[0]]) rows.push(fd[1] + ': ' + f[fd[0]]); });
    (n.extra || []).forEach(e => e.k && rows.push(e.k + ': ' + e.v));
    if (rows.length) t += '\n' + rows.join('\n') + '\n';
    const fc = n.faces || {}; if (fc.l || fc.d || fc.n) t += '\nПо фазам:\n' + V.FACES.map(x => fc[x[0]] ? ' ' + x[1] + ': ' + fc[x[0]] : '').filter(Boolean).join('\n') + '\n';
    if (n.floors && n.floors.length) t += '\nЭтажи:\n' + n.floors.slice().reverse().map(x => ' ' + x.n + ' — ' + x.text).join('\n') + '\n';
    if (n.tabu && n.tabu.trim()) t += '\nТабу:\n' + n.tabu.split('\n').filter(Boolean).map(x => ' — ' + x).join('\n') + '\n';
    return t;
  }
  V.A.pinadd = el => {
    const p = V.DB.settings.pinned, id = el.dataset.id, i = p.indexOf(id);
    if (i >= 0) p.splice(i, 1); else { if (p.length >= 5) { V.toast('В подборке уже 5 карточек — уберите лишнюю'); return; } p.push(id); }
    V.save(); V.toast(i >= 0 ? 'Убрано из подборки' : 'Закреплено (' + p.length + '/5)'); V.render();
  };
  V.A.pick = () => {
    const ids = V.DB.settings.pinned.filter(i => V.node(i) && V.isVisible(V.node(i)));
    let h = '<h3>📌 Подборка под сцену главы</h3>' + mh('ht_pick', 'До 5 закреплённых карточек, нужных для текущей главы. «Экспорт подборки» отдаёт их одним .txt-файлом.') + '<input id="pk_ch" placeholder="Какая глава?" value="' + esc(V.DB.settings.chapter || '') + '">';
    if (!ids.length) h += '<p class="muted">Пусто. Откройте карточку и нажмите «📌 В подборку главы» (до 5 карточек).</p>';
    h += ids.map(i => { const n = V.node(i), f = n.fields || {}; return '<div class="pk"><a href="#/c/' + n.id + '" data-act="sheetx"><b>' + esc(n.icon || '') + ' ' + esc(n.title) + '</b></a><button class="x" data-act="pinadd" data-id="' + n.id + '" aria-label="Открепить">✕</button><p>' + esc(n.desc || '') + '</p>' + ((V.TPL[n.tpl] || V.TPL[2]).fields.filter(fd => fd[2] !== 'act' && fd[2] !== 'pin' && f[fd[0]]).slice(0, 3).map(fd => '<div class="fr"><span>' + esc(fd[1]) + '</span><em>' + esc(f[fd[0]]) + '</em></div>').join('')) + (n.tabu ? '<div class="pkt">⛔ ' + esc(n.tabu.split('\n')[0]) + '</div>' : '') + '</div>'; }).join('');
    if (ids.length) h += '<button class="btn pri" data-act="pickexp">⬇ Экспорт подборки в .txt</button>';
    V.sheet(h);
    const c = $('#pk_ch'); if (c) c.onchange = () => { V.DB.settings.chapter = c.value; V.save(); };
  };
  V.A.pickexp = () => {
    const ids = V.DB.settings.pinned.filter(i => V.node(i)); const ch = V.DB.settings.chapter;
    dl('вельма_подборка_' + stamp() + '.txt', 'ВЕЛЬМА · подборка под сцену' + (ch ? ': ' + ch : '') + '\n' + '='.repeat(40) + '\n\n' + ids.map(i => cardPlain(V.node(i))).join('\n' + '-'.repeat(40) + '\n\n'));
  };

  /* ---------- Законы и Табу ---------- */
  V.routes.laws = function () {
    const items = [];
    V.nodes().forEach(n => {
      if (n.kind !== 'card' || !V.isVisible(n)) return;
      const lines = (n.tabu || '').split('\n').map(s => s.trim()).filter(Boolean);
      (n.extra || []).forEach(e => { if (/табу|запрет|закон/i.test(e.k) && e.v) lines.push(e.v); });
      if (lines.length) items.push({ n, lines });
    });
    let h = '<h2>⚖️ Законы и Табу Вельмы</h2>' + mh('ht_laws', 'Свиток собирается сам из поля «Запреты и табу» в карточках — по одной строке на запрет. Править нужно в самих карточках.') + '<p class="muted">Свиток собирается сам из полей «Запреты и табу» всех ' + (V.reader ? 'опубликованных ' : '') + 'карточек.</p>';
    h += items.length ? '<div class="scroll">' + items.map(x => '<section><h3><a href="#/c/' + x.n.id + '">' + esc(x.n.icon || '') + ' ' + esc(x.n.title) + '</a></h3><ul class="tabu">' + x.lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul></section>').join('') + '</div><div class="tools"><button data-act="lawsexp">⬇ Свиток в .txt</button></div>' : '<div class="empty">Запретов пока нет.</div>';
    V._laws = items; return h;
  };
  V.A.lawsexp = () => dl('вельма_законы_и_табу_' + stamp() + '.txt', 'ЗАКОНЫ И ТАБУ ВЕЛЬМЫ\n' + '='.repeat(30) + '\n\n' + (V._laws || []).map(x => x.n.title + '\n' + x.lines.map(l => ' — ' + l).join('\n')).join('\n\n') + '\n');

  /* ---------- Хронология Эпох ---------- */
  V.routes.time = function () {
    const T = V.DB.timeline.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const eras = []; T.forEach(t => { let e = eras.find(x => x.n === t.era); if (!e) eras.push(e = { n: t.era, a: [] }); e.a.push(t); });
    let h = '<h2>⏳ Хронология Эпох</h2>' + mh('ht_time', 'Лента событий по эпохам. «＋ Событие» добавляет запись, «⬇ .txt» выгружает хронологию в текстовый файл.') + '<p class="muted">Лента событий саги. Даты в каноне пока не закреплены — эпохи названы условно.</p>';
    if (V.canEdit()) h += '<div class="tools"><button data-act="tlnew">＋ Событие</button><button data-act="timeexp">⬇ .txt</button></div>';
    h += eras.map(e => '<section class="era"><h3>' + esc(e.n) + '</h3>' + e.a.map(t => '<div class="ev"><i></i><div><b>' + esc(t.title) + '</b><p>' + esc(t.text) + '</p>' + (V.canEdit() ? '<button class="x s" data-act="tledit" data-id="' + t.id + '">✎</button>' : '') + '</div></div>').join('') + '</section>').join('') || '<div class="empty">Событий пока нет.</div>';
    return h;
  };
  function tlForm(t) {
    const exists = V.DB.timeline.some(x => x.id === t.id);
    V.sheet('<h3>Событие</h3><label>Эпоха</label><input id="tl_e" list="tl_eras" value="' + esc(t.era || '') + '"><datalist id="tl_eras">' + [...new Set(V.DB.timeline.map(x => x.era))].map(e => '<option value="' + esc(e) + '">').join('') + '</datalist><label>Название</label><input id="tl_t" value="' + esc(t.title || '') + '"><label>Описание</label><textarea id="tl_d" rows="3">' + esc(t.text || '') + '</textarea><label>Порядок (число)</label><input id="tl_o" type="number" value="' + (t.order || V.DB.timeline.length + 1) + '"><button class="btn pri" id="tl_s">Сохранить</button>' + (exists ? '<button class="btn danger" id="tl_x">Удалить</button>' : ''), 'small');
    $('#tl_s').onclick = () => { if (!$('#tl_t').value.trim()) return; t.era = $('#tl_e').value.trim() || 'Без эпохи'; t.title = $('#tl_t').value.trim(); t.text = $('#tl_d').value.trim(); t.order = +$('#tl_o').value || 0; if (!exists) V.DB.timeline.push(t); V.save(); V.sheetClose(); V.render(); };
    const x = $('#tl_x'); if (x) x.onclick = () => { V.DB.timeline = V.DB.timeline.filter(y => y.id !== t.id); V.save(); V.sheetClose(); V.render(); };
  }
  V.A.tlnew = () => tlForm({ id: uid('t') });
  V.A.tledit = el => tlForm(V.DB.timeline.find(t => t.id === el.dataset.id));
  V.A.timeexp = () => dl('вельма_хронология_' + stamp() + '.txt', 'ХРОНОЛОГИЯ ЭПОХ ВЕЛЬМЫ\n\n' + V.DB.timeline.slice().sort((a, b) => a.order - b.order).map(t => '[' + t.era + '] ' + t.title + '\n  ' + t.text).join('\n\n') + '\n');

  /* ---------- экспорт ветки ---------- */
  V.A.exportbranch = el => {
    const f = V.node(el.dataset.id); const out = [];
    (function walk(id, d) {
      V.kids(id).forEach(k => { const n = V.target(k); if (!n) return; if (n.kind === 'folder') { out.push('\n' + '#'.repeat(Math.min(d + 1, 4)) + ' ' + n.title.toUpperCase() + (n.desc ? '\n' + n.desc : '') + '\n'); walk(n.id, d + 1); } else out.push(cardPlain(n)); });
    })(f.id, 1);
    dl('вельма_' + f.title.replace(/[^А-Яа-яЁё\w]+/g, '_') + '_' + stamp() + '.txt', f.title.toUpperCase() + '\n' + (f.desc || '') + '\n' + '='.repeat(40) + '\n\n' + out.join('\n' + '-'.repeat(30) + '\n') + '\n');
    V.toast('Файл .txt готов');
  };

  /* ---------- импорт копии ---------- */
  V.importFile = async function (file, fresh) {
    if (!file) throw new Error('Файл не выбран');
    let txt;
    if (/\.zip$/i.test(file.name)) {
      const u = new Uint8Array(await file.arrayBuffer()); let i = 0, found = null;
      while (i + 30 < u.length && u[i] === 0x50 && u[i + 1] === 0x4b && u[i + 2] === 3 && u[i + 3] === 4) {
        const dv = new DataView(u.buffer, u.byteOffset + i), comp = dv.getUint16(8, true), sz = dv.getUint32(18, true), nl = dv.getUint16(26, true), el = dv.getUint16(28, true);
        const name = new TextDecoder().decode(u.subarray(i + 30, i + 30 + nl));
        if (name === 'velma_base.json') { if (comp !== 0) throw new Error('Архив сжат — распакуйте и загрузите velma_base.json'); found = u.subarray(i + 30 + nl + el, i + 30 + nl + el + sz); break; }
        i += 30 + nl + el + sz;
      }
      if (!found) throw new Error('В архиве нет velma_base.json');
      txt = new TextDecoder().decode(found);
    } else txt = await file.text();
    const d = JSON.parse(txt); if (!d || !d.nodes) throw new Error('Это не копия Гримуара «Вельма»');
    V.DB = V.fixDB(d); await V.saveNow(); if (fresh) return true; V.toast('Копия загружена'); V.go('#/'); return true;
  };


  /* ---------- сюжетные нити и Путеводитель (автор) ---------- */
  const THR = () => { V.DB.settings.threads = V.DB.settings.threads || []; return V.DB.settings.threads; };
  V.A.threads = () => {
    if (!V.isMasterMode()) return;
    let h = '<h3>🧭 Путеводитель и нити</h3>' + V.renderHelpBtn('ht_thr', '«Открытый Путеводитель» видят все читатели на главной — это пошаговое знакомство с миром. «Закрытая нить» — рабочий блокнот для глав: видна только вам. В нить попадают карточки из вашей подборки (📌).') + '<div class="list">';
    h += THR().map((t, i) => '<div class="pk"><b>' + (t.vis === 'closed' ? '🔒' : '🌍') + ' ' + esc(t.title) + '</b> <small class="muted">карточек: ' + t.ids.length + '</small><div class="tools"><button data-act="thvis" data-i="' + i + '">' + (t.vis === 'closed' ? 'Сделать открытым' : 'Сделать закрытой') + '</button><button data-act="thadd" data-i="' + i + '">＋ Закреплённые</button><button data-act="thdel" data-i="' + i + '">🗑</button></div></div>').join('') || '<p class="muted">Нитей пока нет.</p>';
    h += '</div><label>Название новой нити</label><input id="th_n" placeholder="Например: Глава 3 — Огненный перевал"><label>Видимость</label><select id="th_v"><option value="open">🌍 Открытый Путеводитель</option><option value="closed">🔒 Закрытая сюжетная нить (только для автора)</option></select><button class="btn pri" data-act="thnew">Создать из закреплённых карточек</button>';
    V.sheet(h);
  };
  V.A.thnew = () => { const n = ($('#th_n').value || '').trim(); if (!n) { V.toast('Введите название'); return; } THR().push({ id: uid('t'), title: n, vis: $('#th_v').value === 'closed' ? 'closed' : 'open', ids: V.DB.settings.pinned.slice() }); V.save(); V.A.threads(); };
  V.A.thvis = el => { const t = THR()[+el.dataset.i]; if (t) { t.vis = t.vis === 'closed' ? 'open' : 'closed'; V.save(); V.A.threads(); } };
  V.A.thadd = el => { const t = THR()[+el.dataset.i]; if (t) { V.DB.settings.pinned.forEach(i => { if (!t.ids.includes(i)) t.ids.push(i); }); V.save(); V.A.threads(); } };
  V.A.thdel = el => { THR().splice(+el.dataset.i, 1); V.save(); V.A.threads(); };

  /* ---------- проверка висячих ссылок и устаревших названий (автор) ---------- */
  const OLD = [['Зелёная Земля', 'Велиар'], ['Каменная Земля', 'Торриван'], ['Жёлтый Дух', 'Раэнгар'], ['Белая Земля', 'Белмора']];
  V.mkDraftByTitle = title => {
    const id = uid('c'), pid = 'f_drafts', sib = V.nodes().filter(n => n.parent === pid).length;
    V.DB.nodes[id] = { id, kind: 'card', tpl: 2, parent: pid, ord: sib, title: title, icon: '📜', desc: '', body: '', fields: {}, extra: [], gallery: [], faces: { l: '', d: '', n: '' }, draft: true, sys: false };
    V.save(); return id;
  };
  function allText(n) { return [n.title, n.desc, n.body, n.term, (n.tags || []).join(' '), Object.keys(n.fields || {}).map(k => n.fields[k]).join(' ')].join('\n'); }
  V.A.linkcheck = () => {
    if (!V.isMasterMode()) return;
    const cards = V.nodes().filter(n => n.kind === 'card'), names = new Set();
    cards.forEach(n => { names.add(String(n.title).trim().toLowerCase()); (n.alias || []).forEach(a => names.add(String(a).trim().toLowerCase())); });
    const missing = {}, olds = [];
    cards.forEach(n => {
      const tx = allText(n), re = /\[\[([^\]]+)\]\]/g; let m;
      while ((m = re.exec(tx))) { const nm = m[1].trim(); if (nm && !names.has(nm.toLowerCase())) (missing[nm] = missing[nm] || []).push(n.title); }
      OLD.forEach(o => { if (tx.toLowerCase().includes(o[0].toLowerCase())) olds.push({ n, o }); });
    });
    let h = '<h3>🔗 Проверка ссылок и названий</h3>' + V.renderHelpBtn('ht_lc', 'Показывает ссылки [[Название]], для которых нет карточки (можно создать черновик в 1 клик), и упоминания старых черновых названий — с переходом к правке.');
    const ks = Object.keys(missing);
    h += '<h4>Висячие ссылки: ' + ks.length + '</h4>' + (ks.length ? ks.slice(0, 60).map(k => '<div class="pk"><b>[[' + esc(k) + ']]</b> <small class="muted">в: ' + esc([...new Set(missing[k])].slice(0, 3).join(', ')) + '</small><div class="tools"><button data-act="lcmk" data-t="' + esc(k) + '">➕ Создать черновик</button></div></div>').join('') : '<p class="muted">Все ссылки ведут на существующие карточки ✅</p>');
    h += '<h4>Старые названия: ' + olds.length + '</h4>' + (olds.length ? olds.slice(0, 80).map(x => '<div class="pk"><a href="#/e/' + x.n.id + '" data-act="sheetx"><b>' + esc(x.n.title) + '</b></a><br><small>«' + esc(x.o[0]) + '» → «' + esc(x.o[1]) + '» · нажмите, чтобы править</small></div>').join('') : '<p class="muted">Старых названий не найдено ✅</p>');
    V.sheet(h);
  };
  V.A.lcmk = el => { V.mkDraftByTitle(el.dataset.t); V.toast('Черновик создан в «Пока в черновиках»'); V.A.linkcheck(); };
})(window.V);
