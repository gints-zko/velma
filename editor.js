/* Вельма v1.0.0 — редактор: разделы, карточки, перенос веток, плашки-порталы, сжатие фото. */
(function (V) {
  'use strict';
  const { $, $$, esc, uid } = V;
  let ED = null;

  /* ---------- автосжатие фото с телефона ---------- */
  V.compress = function (file, max, q) {
    max = max || 1280; q = q || 0.74;
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        let out = c.toDataURL('image/jpeg', q), qq = q;
        while (out.length > 420000 && qq > 0.4) { qq -= 0.1; out = c.toDataURL('image/jpeg', qq); }
        URL.revokeObjectURL(url); res(out);
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Не удалось открыть изображение')); };
      im.src = url;
    });
  };

  const nextOrd = pid => V.kids(pid).reduce((m, k) => Math.max(m, k.ord || 0), 0) + 1;

  /* ---------- выбор раздела (для переноса и порталов) ---------- */
  V.pickFolder = function (title, exclude, cb) {
    const rows = [];
    (function walk(pid, d) {
      V.kids(pid).forEach(k => { if (k.kind === 'folder' && !exclude.has(k.id)) { rows.push('<button class="pf" style="padding-left:' + (12 + d * 16) + 'px" data-act="pfpick" data-id="' + k.id + '">' + esc(k.icon || '📁') + ' ' + esc(k.title) + '</button>'); walk(k.id, d + 1); } });
    })('root', 0);
    V._pf = cb; V.sheet('<h3>' + esc(title) + '</h3><div class="pflist">' + rows.join('') + '</div>');
  };
  V.A.pfpick = el => { const cb = V._pf; V.sheetClose(); cb && cb(el.dataset.id); };

  /* ---------- разделы ---------- */
  function folderForm(f, isNew) {
    V.sheet('<h3>' + (isNew ? 'Новый раздел' : 'Раздел') + '</h3><label>Значок (эмодзи)</label><input id="ff_i" value="' + esc(f.icon || '📁') + '" maxlength="4"><label>Название</label><input id="ff_t" value="' + esc(f.title || '') + '"><label>Краткое описание (1–2 строки)</label><textarea id="ff_d" rows="2">' + esc(f.desc || '') + '</textarea><button class="btn pri" id="ff_s">Сохранить</button>', 'small');
    $('#ff_s').onclick = () => {
      const t = $('#ff_t').value.trim(); if (!t) { V.toast('Введите название'); return; }
      f.icon = $('#ff_i').value.trim() || '📁'; f.title = t; f.desc = $('#ff_d').value.trim();
      V.DB.nodes[f.id] = f; V.save(); V.sheetClose(); if (isNew) V.go('#/f/' + f.id); else V.render();
    };
  }
  V.A.newfolder = el => folderForm({ id: uid('f'), kind: 'folder', parent: el.dataset.id, ord: nextOrd(el.dataset.id) }, true);
  V.A.editfolder = el => folderForm(V.node(el.dataset.id), false);

  /* ---------- новая карточка ---------- */
  V.A.newcard = el => {
    V._np = el.dataset.id;
    V.sheet('<h3>Выберите шаблон досье</h3><div class="tpls">' + [1, 2, 3, 4].map(i => '<button class="tplb" data-act="mkcard" data-t="' + i + '"><span>' + V.TPL[i].icon + '</span><b>' + esc(V.TPL[i].name) + '</b><small>' + V.TPL[i].fields.map(f => f[1]).join(' · ') + '</small></button>').join('') + '</div>');
  };
  V.newDraftFromText = text => {
    if (!V.isMasterMode()) return;
    const id = uid('c'), t = 2, pid = 'f_drafts', first = String(text).split('\n').find(l => l.trim()) || 'Черновик от ИИ-Хранителя';
    V.DB.nodes[id] = { id, kind: 'card', tpl: t, parent: pid, ord: nextOrd(pid), title: first.replace(/^[\s◆•>#-]+/, '').slice(0, 60), icon: '🪶', desc: '', body: String(text), fields: {}, extra: [], gallery: [], faces: { l: '', d: '', n: '' }, draft: true, sys: false };
    V.save(); V.go('#/e/' + id);
  };
  V.A.mkcard = el => {
    const t = +el.dataset.t, id = uid('c'), pid = V._np;
    V.DB.nodes[id] = { id, kind: 'card', tpl: t, parent: pid, ord: nextOrd(pid), title: 'Новая карточка', icon: V.TPL[t].icon, desc: '', body: '', fields: {}, extra: [], gallery: [], faces: { l: '', d: '', n: '' }, draft: true, sys: false, sysJson: '', tabu: '', alias: [], floors: [], term: '', _new: true };
    V.save(); V.sheetClose(); V.go('#/e/' + id);
  };

  /* ---------- редактор карточки ---------- */
  function collect() {
    if (!ED) return;
    const g = id => { const e = $('#' + id); return e ? e.value : undefined; };
    const set = (k, id) => { const v = g(id); if (v !== undefined) ED[k] = v; };
    set('title', 'e_title'); set('icon', 'e_icon'); set('desc', 'e_desc'); set('body', 'e_body'); set('tabu', 'e_tabu'); set('term', 'e_term'); set('sysJson', 'e_sysj');
    const tg = g('e_tags'); if (tg !== undefined) ED.tags = tg.split(',').map(s => s.trim()).filter(Boolean);
    const al = g('e_alias'); if (al !== undefined) ED.alias = al.split(',').map(s => s.trim()).filter(Boolean);
    ED.fields = ED.fields || {};
    V.TPL[ED.tpl].fields.forEach(fd => { if (fd[2] === 'act') ['actL', 'actD', 'actN'].forEach(k => { const v = g('e_f_' + k); if (v !== undefined) ED.fields[k] = v; }); else { const v = g('e_f_' + fd[0]); if (v !== undefined) ED.fields[fd[0]] = v; } });
    ED.faces = { l: g('e_fl') || '', d: g('e_fd') || '', n: g('e_fn') || '' };
    ED.extra = $$('.exrow').map(r => ({ k: $('.ek', r).value, v: $('.ev', r).value }));
    ED.floors = $$('.flrow').map(r => ({ n: $('.fn', r).value, text: $('.ft', r).value }));
    const dr = $('#e_draft'); if (dr) { ED.draft = dr.value === '1'; ED.disputed = dr.value === '2'; }
    const sy = $('#e_sys'); if (sy) ED.sys = sy.checked;
  }
  function selAct(k, v) { return '<select id="e_f_' + k + '">' + V.ACT.map(a => '<option' + (a === v ? ' selected' : '') + '>' + a + '</option>').join('') + '</select>'; }
  function form() {
    const n = ED, tpl = V.TPL[n.tpl], f = n.fields || {};
    let h = '<div class="edit"><div class="ehead"><h2>' + (n._new ? 'Новая карточка' : 'Правка карточки') + '</h2><span class="bg tpl">' + tpl.icon + ' ' + esc(tpl.name) + '</span></div>' +
      '<div class="row"><div style="flex:0 0 74px"><label>Значок' + V.renderHelpBtn('h_icon', 'Один эмодзи-символ, который станет гербом карточки в списке и шапке. Например: 🐾 для существа, 🔥 для стихии, 🏰 для места.') + '</label><input id="e_icon" placeholder="🐾" value="' + esc(n.icon || '') + '" maxlength="4"></div><div><label>Название' + V.renderHelpBtn('h_title', 'Главное имя сущности. По этому слову Гримуар автоматически превращает упоминания в других статьях в кликабельные ссылки.') + '</label><input id="e_title" placeholder="Например: Светлый Лик или Алхимик" value="' + esc(n.title) + '"></div></div>' +
      '<label>Кратко (1–2 строки для плашки)' + V.renderHelpBtn('h_desc', 'Короткий анонс, который читатель видит на карточке в общем списке раздела до нажатия.') + '</label><textarea id="e_desc" rows="2" placeholder="Суть в 1–2 предложениях — видна в списке до открытия карточки">' + esc(n.desc || '') + '</textarea>' +
      '<label>Другие названия через запятую (для подсказок и поиска)' + V.renderHelpBtn('h_alias', 'Синонимы, прозвища или формы слова через запятую. Помогают поиску и автоссылкам находить карточку в тексте других статей.') + '</label><input id="e_alias" placeholder="Например: Светлая луна, Лик дня" value="' + esc((n.alias || []).join(', ')) + '">' +
      '<label>Связи и теги через запятую (стихии, Лики, места, названия карточек)' + V.renderHelpBtn('h_tags', 'Слова-маячки через запятую. Привязывают карточку к фильтрам Ликов, Атласу и блоку «Где упоминается».') + '</label><input id="e_tags" placeholder="Например: Светлый Лик, Огонь, Велиар" value="' + esc((n.tags || []).join(', ')) + '">' +
      '<label>Мини-термин одной строкой (для словаря)' + V.renderHelpBtn('h_term', 'Определение строго в одну строку. Если заполнено, карточка автоматически попадает в общий Глоссарий (Словарь) для читателей.') + '</label><input id="e_term" placeholder="Короткое определение для раздела «Словарь»" value="' + esc(n.term || '') + '">' +
      '<label>Текст статьи <small class="muted">(«◆ Заголовок», «- пункт», «> цитата», [[Название карточки]] — ссылка)</small>' + V.renderHelpBtn('h_body', 'Основной текст статьи. Поддерживает быструю разметку: ◆ Заголовок — подзаголовок раздела, • текст — пункт списка, > текст — выделенная врезка, [[Название]] — ручная ссылка на другую карточку.') + '</label><textarea id="e_body" rows="9" placeholder="Обычный текст. Разметка: ◆ Заголовок, • пункт списка, > цитата, [[Название карточки]]">' + esc(n.body || '') + '</textarea>';
    h += '<h3 class="hh">Поля шаблона</h3>';
    tpl.fields.forEach(fd => {
      if (fd[2] === 'act') h += '<label>Активность по Ликам</label><div class="row3"><div><small>🌕 Светлый</small>' + selAct('actL', f.actL || 'не задана') + '</div><div><small>🌑 Тёмный</small>' + selAct('actD', f.actD || 'не задана') + '</div><div><small>🌘 Безлик</small>' + selAct('actN', f.actN || 'не задана') + '</div></div>';
      else if (fd[2] === 'pin') h += '<label>Метка на карте</label><p class="muted small">Ставится на «Атласе» инструментом «Поставить печать» с привязкой к этой карточке. После сохранения откройте <a href="#/map">Атлас</a>.</p>';
      else if (fd[0] === 'areal') h += '<label>Ареал на карте</label><textarea id="e_f_areal" rows="2" placeholder="Описание словами; пятна рисуются кистью ареала на Атласе">' + esc(f.areal || '') + '</textarea>';
      else if (fd[2] === 'area') h += '<label>' + esc(fd[1]) + '</label><textarea id="e_f_' + fd[0] + '" rows="2">' + esc(f[fd[0]] || '') + '</textarea>';
      else h += '<label>' + esc(fd[1]) + '</label><input id="e_f_' + fd[0] + '" value="' + esc(f[fd[0]] || '') + '">';
    });
    h += '<label>Запреты и табу (по одному в строке — попадут в свиток «Законы и Табу»)</label><textarea id="e_tabu" rows="3">' + esc(n.tabu || '') + '</textarea>';
    h += '<h3 class="hh">Свои строки</h3><div id="exrows">' + (n.extra || []).map((e, i) => '<div class="exrow"><input class="ek" placeholder="Название строки" value="' + esc(e.k) + '"><input class="ev" placeholder="Значение" value="' + esc(e.v) + '"><button class="x" data-act="exdel" data-i="' + i + '" aria-label="Убрать">✕</button></div>').join('') + '</div><button data-act="exadd" class="btn ghost">+ Добавить свою строку</button>';
    if (n.tpl === 4) h += '<h3 class="hh">Поэтажная схема</h3><p class="muted small">Сверху вниз: верхний этаж — первым в списке будет внизу схемы; добавляйте снизу вверх (подвал, 1-й этаж, 2-й…).</p><div id="flrows">' + (n.floors || []).map((e, i) => '<div class="flrow"><input class="fn" placeholder="Этаж" value="' + esc(e.n) + '"><input class="ft" placeholder="Что здесь" value="' + esc(e.text) + '"><button class="x" data-act="fldel" data-i="' + i + '" aria-label="Убрать">✕</button></div>').join('') + '</div><button data-act="fladd" class="btn ghost">+ Добавить этаж</button>';
    h += '<h3 class="hh">Как меняется по фазам' + V.renderHelpBtn('h_liks', 'Лики — три фазы мира (Светлый, Тёмный, Нейтральный). Здесь описывается, как сущность выглядит и ведёт себя в каждой из них; читатель переключает фазы на карточке.') + '</h3><label>🌕 Светлый Лик</label><textarea id="e_fl" rows="2">' + esc((n.faces || {}).l || '') + '</textarea><label>🌑 Тёмный Лик</label><textarea id="e_fd" rows="2">' + esc((n.faces || {}).d || '') + '</textarea><label>🌘 Безлик</label><textarea id="e_fn" rows="2">' + esc((n.faces || {}).n || '') + '</textarea>';
    h += '<h3 class="hh">Галерея серии иллюстраций</h3><div class="gal ed">' + (n.gallery || []).map((g, i) => '<span class="gi"><img src="' + g + '" alt=""><button class="x" data-act="gdel" data-i="' + i + '" aria-label="Убрать фото">✕</button></span>').join('') + '</div><label class="btn ghost filebtn">📷 Добавить фото<input type="file" id="e_file" accept="image/*" multiple></label><p class="muted small">Фото сжимаются автоматически (до 1280 пикселей).</p>';
    h += '<h3 class="hh">Статус' + V.renderHelpBtn('h_status', 'Черновик — видит только автор. Канон — карточка опубликована и считается утверждённой. Спорно — опубликована, но с пометкой, что в каноне есть разночтения.') + '</h3><select id="e_draft"><option value="1"' + (n.draft ? ' selected' : '') + '>Черновик</option><option value="0"' + (!n.draft && !n.disputed ? ' selected' : '') + '>Канон</option><option value="2"' + (!n.draft && n.disputed ? ' selected' : '') + '>Спорно</option></select>';
    h += '<details class="sysbox"><summary>⚙ Для будущей игры (скрыто от читателей)</summary><label class="chk"><input type="checkbox" id="e_sys"' + (n.sys ? ' checked' : '') + '> Системный параметр (для игры)</label><label>Данные для «Вельма Браузер» (JSON)</label><textarea id="e_sysj" rows="4" placeholder=\'{"тип":"существо","уровень":3}\'>' + esc(n.sysJson || '') + '</textarea></details>';
    h += '<div class="tools bottom"><button class="btn pri" data-act="esave">Сохранить</button><button class="btn ghost" data-act="ecancel">Отмена</button></div></div>';
    return h;
  }
  V.routes.e = function (r) {
    if (V.reader || V.preview) return '<div class="box">Редактирование недоступно.</div>';
    const n = V.node(r.a); if (!n || n.kind !== 'card') return '<div class="box">Карточка не найдена.</div>';
    ED = JSON.parse(JSON.stringify(n)); return form();
  };
  V.after = V.after || {};
  V.after.e = function () {
    const fi = $('#e_file'); if (!fi) return;
    fi.onchange = async () => {
      collect(); V.toast('Сжимаю фото…');
      for (const f of fi.files) { try { ED.gallery.push(await V.compress(f)); } catch (e) { V.toast(e.message); } }
      redraw();
    };
  };
  function redraw() { $('#view').innerHTML = form(); V.after.e(); }
  V.A.exadd = () => { collect(); ED.extra.push({ k: '', v: '' }); redraw(); };
  V.A.exdel = el => { collect(); ED.extra.splice(+el.dataset.i, 1); redraw(); };
  V.A.fladd = () => { collect(); ED.floors.push({ n: '', text: '' }); redraw(); };
  V.A.fldel = el => { collect(); ED.floors.splice(+el.dataset.i, 1); redraw(); };
  V.A.gdel = el => { collect(); ED.gallery.splice(+el.dataset.i, 1); redraw(); };
  V.A.esave = () => {
    collect();
    if (!ED.title.trim()) { V.toast('Введите название'); return; }
    if (ED.sysJson && ED.sysJson.trim()) { try { JSON.parse(ED.sysJson); } catch (e) { V.toast('Поле для игры — не верный JSON'); return; } }
    delete ED._new; ED.mt = Date.now(); ED.title = ED.title.trim(); V.DB.nodes[ED.id] = ED; V.save(); V.toast('Сохранено'); V.go('#/c/' + ED.id);
  };
  V.A.ecancel = () => { const n = V.node(ED.id); if (n && n._new) { delete V.DB.nodes[ED.id]; V.save(); V.go('#/f/' + n.parent); } else V.go('#/c/' + ED.id); };

  /* ---------- перенос ветки / карточки ---------- */
  V.A.movebranch = el => {
    const f = V.node(el.dataset.id); if (!f) return;
    if (['p_cosmos', 'p_pantheon', 'p_magic', 'p_map'].includes(f.id)) { V.toast('Четыре столпа Этажа 0 переносить нельзя'); return; }
    const ex = V.descendants(f.id); ex.add(f.id);
    V.pickFolder('Перенести «' + f.title + '» в раздел…', ex, dest => { f.parent = dest; f.ord = nextOrd(dest); V.save(); V.toast('Ветка перенесена, ссылки целы'); V.go('#/f/' + f.id); });
  };
  V.A.movecard = el => {
    const c = V.node(el.dataset.id);
    V.pickFolder('Перенести «' + c.title + '» в раздел…', new Set(), dest => { c.parent = dest; c.ord = nextOrd(dest); V.save(); V.toast('Перенесено'); V.go('#/c/' + c.id); });
  };
  /* ---------- порталы ---------- */
  V.A.portalto = el => {
    const c = V.node(el.dataset.id);
    V.pickFolder('Показать «' + c.title + '» ещё и в разделе…', new Set(), dest => {
      if (dest === c.parent || V.nodes().some(p => p.kind === 'portal' && p.target === c.id && p.parent === dest)) { V.toast('Здесь карточка уже есть'); return; }
      const id = uid('pt'); V.DB.nodes[id] = { id, kind: 'portal', parent: dest, target: c.id, ord: nextOrd(dest) }; V.save(); V.toast('Плашка-портал создана'); V.render();
    });
  };
  V.A.portaladd = el => {
    const dest = el.dataset.id;
    const cards = V.nodes().filter(n => n.kind === 'card' && n.parent !== dest).sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    V.sheet('<h3>Какую карточку показать здесь?</h3><input id="pa_q" placeholder="Найти…" autocomplete="off"><div class="pflist" id="pa_l">' + cards.map(c => '<button class="pf" data-act="pamk" data-dest="' + dest + '" data-id="' + c.id + '">' + esc(c.icon || '📜') + ' ' + esc(c.title) + '</button>').join('') + '</div>');
    $('#pa_q').oninput = e => { const q = e.target.value.toLowerCase(); $$('#pa_l .pf').forEach(b => b.style.display = b.textContent.toLowerCase().includes(q) ? '' : 'none'); };
  };
  V.A.pamk = el => {
    const dest = el.dataset.dest, cid = el.dataset.id;
    if (V.nodes().some(p => p.kind === 'portal' && p.target === cid && p.parent === dest)) { V.toast('Уже есть'); return; }
    const id = uid('pt'); V.DB.nodes[id] = { id, kind: 'portal', parent: dest, target: cid, ord: nextOrd(dest) }; V.save(); V.sheetClose(); V.render();
  };
  /* ---------- удаление ---------- */
  V.A.delnode = el => {
    V._stayMaster = !!el.dataset.master;
    const n = V.node(el.dataset.id);
    V.sheet('<h3>Удалить «' + esc(n.title) + '»?</h3><p class="muted">' + (n.kind === 'folder' ? 'Раздел будет удалён вместе со всем, что внутри.' : 'Карточка будет удалена; плашки-порталы на неё тоже исчезнут.') + ' Отменить нельзя — сделайте копию в Пульте, если сомневаетесь.</p><button class="btn danger" data-act="delyes" data-id="' + n.id + '">Да, удалить</button>', 'small');
  };
  V.A.delyes = el => {
    const n = V.node(el.dataset.id); const kill = V.descendants(n.id); kill.add(n.id);
    Object.keys(V.DB.nodes).forEach(k => { const x = V.DB.nodes[k]; if (kill.has(k) || (x.kind === 'portal' && kill.has(x.target))) delete V.DB.nodes[k]; });
    V.DB.atlas.feats.forEach(f => { if (kill.has(f.card)) f.card = null; });
    V.DB.settings.pinned = V.DB.settings.pinned.filter(i => !kill.has(i));
    let back = V.DB.nodes[n.parent] ? '#/f/' + n.parent : '#/'; if (V._stayMaster) { back = '#/master'; V._stayMaster = false; V._keepFlt = true; } V.save(); V.sheetClose(); V.go(back);
  };
  V.A.pubbranch = el => {
    const f = V.node(el.dataset.id), val = el.dataset.v === '1'; const ids = V.descendants(f.id); let c = 0;
    ids.forEach(i => { const n = V.node(i); if (n && n.kind === 'card') { n.draft = !val; c++; } });
    V.save(); V.toast((val ? 'Опубликовано' : 'В черновики') + ': ' + c); V.render();
  };
})(window.V);
