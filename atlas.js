/* Вельма v1.0.0 — многослойный атлас «Карта земель»: зум, 6 слоёв, редактор на телефоне. */
(function (V) {
  'use strict';
  const { $, $$, esc, uid } = V;
  const LAYERS = [[1, '🏙️', 'Города и крепости'], [2, '🗼', 'Башни, храмы и гильдии'], [3, '🚩', 'Границы и владения'], [4, '🛤️', 'Торговые пути и переправы'], [5, '✨', 'Места силы, ресурсы и разломы'], [6, '🐾', 'Точечные ареалы существ']];
  const PIN_ICON = { 1: '🏰', 2: '🗼', 5: '✨' };
  const A = { map: 'm0', tx: 0, ty: 0, s: 1, mode: 'move', tool: '', card: '', rad: 28, thread: [], ruler: [], ron: false, hist: [], hi: '' };
  const lay = () => { try { return JSON.parse(V.LS.get('velma.layers', '{}')); } catch (e) { return {}; } };
  const layOn = n => lay()[n] !== false;
  const curMap = () => V.DB.atlas.maps.find(m => m.id === A.map) || V.DB.atlas.maps[0];
  const H = m => 1000 * m.h / m.w;
  const color = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return 'hsl(' + h + ',70%,55%)'; };
  const W = () => $('#atlas').clientWidth;
  const k = () => W() / 1000;

  V.routes.map = function (r) {
    if (r.a && V.DB.atlas.maps.some(m => m.id === r.a)) { if (A.map !== r.a) { A.map = r.a; A.tx = A.ty = 0; A.s = 1; A.thread = []; A.hist = []; } }
    A.hi = r.q.get('card') || '';
    const m = curMap(), ed = V.canEdit();
    const cards1 = V.nodes().filter(n => n.kind === 'card' && n.tpl === 1).sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    let h = '<h2>🗺️ Карта земель</h2><div class="chips maps">' + V.DB.atlas.maps.map(x => '<a class="chip' + (x.id === m.id ? ' on' : '') + '" href="#/map/' + x.id + '">' + esc(x.name) + '</a>').join('') + (ed ? '<button class="chip add" data-act="mapnew">＋ Добавить новую карту / остров</button>' : '') + '</div>';
    h += '<div class="rulerbar"><button class="btn s' + (A.ron ? ' pri' : '') + '" data-act="rulertog">📏 Линейка пути</button>' + (A.ron ? '<button class="btn s" data-act="rulerundo">↩ Отменить последнюю точку</button><button class="btn s" data-act="rulerreset">🗑 Сбросить линейку</button>' : '') + '</div>' + (A.ron ? '<div class="rulerbox" id="rulerbox"></div>' : '');
    h += '<div class="layers">' + LAYERS.map(l => '<button class="lay' + (layOn(l[0]) ? ' on' : '') + '" data-act="layer" data-n="' + l[0] + '" title="' + esc(l[2]) + '"><i>' + (layOn(l[0]) ? '👁' : '🚫') + '</i> ' + l[1] + ' <span>' + esc(l[2]) + '</span></button>').join('') + '</div>';
    if (ed && V.isMasterMode()) h += '<div class="hlprow"><b>Справки</b> <span>Карты ' + V.renderHelpBtn('ha_map', 'Выбор карты: касание названия вверху переключает мир, остров или регион. Кнопка «+ Добавить» создаёт пустой слот для новой картинки.') + '</span> <span>Фильтры ' + V.renderHelpBtn('ha_flt', 'Слои — это виды меток (города, башни, пути, границы, ареалы). Нажатие на слой включает или прячет его, на карте остаются только нужные.') + '</span> <span>Метки ' + V.renderHelpBtn('ha_pin', 'Режим «Рисовать» → инструмент «Поставить печать»: коснитесь карты, и метка встанет в это место. На телефоне режим «Двигать» нужен, чтобы листать карту, не оставляя меток.') + '</span></div>';
    if (ed) {
      h += '<div class="atools"><div class="seg"><button data-act="amode" data-m="move" class="' + (A.mode === 'move' ? 'on' : '') + '">✋ Двигать карту</button><button data-act="amode" data-m="draw" class="' + (A.mode === 'draw' ? 'on' : '') + '">✏️ Рисовать</button></div>';
      if (A.mode === 'draw') {
        h += '<div class="tl">' + [['brush', '🖌️ Кисть ареала'], ['erase', '🧽 Ластик'], ['thread', '🧵 Нить маршрута'], ['seal', '📍 Поставить печать']].map(t => '<button data-act="atool" data-t="' + t[0] + '" class="' + (A.tool === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '<button data-act="aundo">↩ Отмена шага</button></div>';
        if (A.tool === 'brush') h += '<div class="brow"><select id="bcard"><option value="">— существо для ареала —</option>' + cards1.map(c => '<option value="' + c.id + '"' + (A.card === c.id ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') + '</select><label>Размер <input type="range" id="brad" min="8" max="90" value="' + A.rad + '"></label></div>';
        if (A.tool === 'erase') h += '<div class="brow"><label>Размер ластика <input type="range" id="brad" min="8" max="90" value="' + A.rad + '"></label><small class="muted">стирает пятна ареалов</small></div>';
        if (A.tool === 'thread') h += '<div class="brow"><small class="muted">Касайтесь карты — точки нити. Точек: <b id="thn">' + A.thread.length + '</b></small><button data-act="thdone">✔ Готово</button><button data-act="thclr">✖ Сбросить</button></div>';
      }
      h += '<div class="brow"><label class="btn ghost filebtn s">🖼 Заменить картинку карты<input type="file" id="mapfile" accept="image/*"></label>' + (/^m\d+$/.test(m.id) && V.BUILTIN.some(b => b[0] === m.id) ? '' : '<button class="btn danger s" data-act="mapdel">Удалить карту</button>') + '<button class="btn ghost s" data-act="maprename">Название</button></div></div>';
    }
    h += '<div class="atlaswrap"><div id="atlas" class="atlas ' + (A.mode === 'draw' && A.tool && ed ? 'drawing' : '') + '"><div id="stage"></div><div class="zoomc"><button data-act="zin" aria-label="Приблизить">＋</button><button data-act="zout" aria-label="Отдалить">－</button><button data-act="zreset" aria-label="Сбросить">⟲</button></div></div></div>';
    h += '<p class="muted small">Колёсико или два пальца — зум; один палец — двигать' + (ed ? ' (в режиме «Двигать»)' : '') + '. Нажмите на печать, чтобы открыть карточку.</p>';
    return h;
  };
  V.after.map = function () {
    const m = curMap(), st = $('#stage'), w = W(); st.style.width = w + 'px'; st.style.height = (w * m.h / m.w) + 'px';
    const src = m.img || m.src;
    st.innerHTML = (src ? '<img id="mimg" src="' + src + '" alt="' + esc(m.name) + '" draggable="false">' : '<div class="mph"><b>' + esc(m.name) + '</b><span>Пустой слот. Нажмите «Заменить картинку карты» и загрузите карту.</span></div>') + '<svg id="msvg" viewBox="0 0 1000 ' + H(m) + '" preserveAspectRatio="none"></svg>';
    const im = $('#mimg'); if (im && !m.img) im.onerror = () => { st.querySelector('#mimg').remove(); };
    apply(); bind();
    const ph = $('#atlas'); if (A.hi) { const f = V.DB.atlas.feats.find(x => x.map === m.id && x.card === A.hi && x.pts && x.pts[0]); if (f) { A.s = 2.4; const p = f.pts[0]; A.tx = w / 2 - p[0] * k() * A.s; A.ty = ph.clientHeight / 2 - p[1] * k() * A.s; apply(); } }
    const fi = $('#mapfile'); if (fi) fi.onchange = async () => {
      try { V.toast('Сжимаю карту…'); const d = await V.compress(fi.files[0], 2000, 0.82); const im2 = new Image(); im2.onload = () => { m.img = d; m.w = im2.naturalWidth; m.h = im2.naturalHeight; V.save(); V.render(); }; im2.src = d; } catch (e) { V.toast(e.message); }
    };
    const bc = $('#bcard'); if (bc) bc.onchange = () => A.card = bc.value; const br = $('#brad'); if (br) br.oninput = () => A.rad = +br.value;
    const ah = Math.max(280, Math.min(window.innerHeight * 0.62, w * m.h / m.w)); $('#atlas').style.height = ah + 'px';
  };
  function apply() { const st = $('#stage'); if (!st) return; st.style.transform = 'translate(' + A.tx + 'px,' + A.ty + 'px) scale(' + A.s + ')'; draw(); }
  let raf = 0; const lazy = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

  /* ---------- отрисовка слоёв ---------- */
  function draw() {
    const sv = $('#msvg'); if (!sv) return; const m = curMap(), u = 1 / (k() * A.s); let h = '';
    const vis = f => f.map === m.id && layOn(f.layer) && (!f.card || (V.node(f.card) && V.isVisible(V.node(f.card))));
    const F = V.DB.atlas.feats.filter(vis);
    F.filter(f => f.layer === 6).forEach(f => { const c = color(f.card || f.id), pts = f.pts.map(p => p.join(',')).join(' '); h += f.pts.length === 1 ? '<circle cx="' + f.pts[0][0] + '" cy="' + f.pts[0][1] + '" r="' + f.r + '" fill="' + c + '" opacity=".38"/>' : '<polyline points="' + pts + '" fill="none" stroke="' + c + '" stroke-width="' + f.r * 2 + '" stroke-linecap="round" stroke-linejoin="round" opacity=".38"/>'; });
    F.filter(f => f.layer === 3 || f.layer === 4).forEach(f => { const pts = f.pts.map(p => p.join(',')).join(' ');
      h += f.layer === 4 ? '<polyline points="' + pts + '" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="' + 5 * u + '" stroke-linecap="round" stroke-linejoin="round"/><polyline points="' + pts + '" fill="none" stroke="#b8651b" stroke-width="' + 2.6 * u + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + 7 * u + ' ' + 4 * u + '"/>'
        : '<polyline points="' + pts + '" fill="none" stroke="#c0392b" stroke-width="' + 3 * u + '" stroke-dasharray="' + 10 * u + ' ' + 5 * u + '" stroke-linecap="round"/>';
      if (f.label && f.pts[0]) h += '<text x="' + f.pts[0][0] + '" y="' + (f.pts[0][1] - 6 * u) + '" font-size="' + 12 * u + '" class="mlbl" stroke-width="' + 3 * u + '">' + esc(f.label) + '</text>'; });
    F.filter(f => f.layer !== 3 && f.layer !== 4 && f.layer !== 6).forEach(f => { const p = f.pts[0], R = 15 * u, cd = f.card ? V.node(f.card) : null, ic = (cd && cd.icon) || PIN_ICON[f.layer] || '📍';
      h += '<g class="pin' + (/белмор/i.test((f.label || '') + ' ' + ((cd && cd.title) || '')) ? ' belm' + (V.skyHidesBelmora() ? ' off' : '') : '') + (A.hi && f.card === A.hi ? ' hi' : '') + '" data-act="pin" data-id="' + f.id + '" transform="translate(' + p[0] + ' ' + p[1] + ')"><circle r="' + R + '" fill="#7b1d2b" stroke="#f0d9a0" stroke-width="' + 2 * u + '"/><text text-anchor="middle" dominant-baseline="central" font-size="' + R * 1.15 + '">' + esc(ic) + '</text>' + (A.s > 1.3 && f.label ? '<text y="' + (R + 11 * u) + '" text-anchor="middle" font-size="' + 11 * u + '" class="mlbl" stroke-width="' + 3 * u + '">' + esc(f.label) + '</text>' : '') + '</g>'; });
    if (A.ron && A.ruler.length) { const rp = A.ruler.map(p => p.join(',')).join(' '); h += '<polyline points="' + rp + '" fill="none" stroke="#1e88e5" stroke-width="' + 3 * u + '" stroke-dasharray="' + 8 * u + ' ' + 5 * u + '" stroke-linecap="round" stroke-linejoin="round"/>' + A.ruler.map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + 6 * u + '" fill="#1e88e5" stroke="#fff" stroke-width="' + 1.5 * u + '"/><text x="' + (p[0] + 8 * u) + '" y="' + (p[1] - 8 * u) + '" font-size="' + 12 * u + '" class="mlbl" stroke-width="' + 3 * u + '">' + (i + 1) + '</text>').join(''); }
    rulerInfo();
    if (A.thread.length) { h += '<polyline points="' + A.thread.map(p => p.join(',')).join(' ') + '" fill="none" stroke="#2ecc71" stroke-width="' + 3 * u + '" stroke-dasharray="' + 6 * u + ' ' + 4 * u + '"/>' + A.thread.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + 4 * u + '" fill="#2ecc71"/>').join(''); }
    sv.innerHTML = h;
  }

  document.addEventListener('velma-sky', () => { const off = V.skyHidesBelmora(); $$('#msvg .belm').forEach(g => g.classList.toggle('off', off)); });

  /* ---------- жесты ---------- */
  function bind() {
    const el = $('#atlas'); if (!el) return; const P = new Map(); let g = null, stroke = null, tapStart = null;
    const toU = (cx, cy) => { const r = el.getBoundingClientRect(); return [((cx - r.left - A.tx) / A.s) / k(), ((cy - r.top - A.ty) / A.s) / k()]; };
    const drawing = () => V.canEdit() && A.mode === 'draw' && A.tool;
    const snap = () => { A.hist.push(JSON.stringify(V.DB.atlas.feats)); if (A.hist.length > 30) A.hist.shift(); };
    const zoomAt = (cx, cy, ns) => { const r = el.getBoundingClientRect(); ns = Math.max(0.6, Math.min(10, ns)); const x = cx - r.left, y = cy - r.top; A.tx = x - (x - A.tx) * (ns / A.s); A.ty = y - (y - A.ty) * (ns / A.s); A.s = ns; apply(); };
    el.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, A.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.zoomc')) return;
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { if (stroke) { stroke = null; } const a = [...P.values()]; g = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), s: A.s, c: [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], tx: A.tx, ty: A.ty }; return; }
      tapStart = [e.clientX, e.clientY, Date.now()];
      if (drawing() && (A.tool === 'brush' || A.tool === 'erase')) {
        if (A.tool === 'brush' && !A.card) { V.toast('Сначала выберите существо для ареала'); tapStart = null; return; }
        snap(); stroke = { pts: [toU(e.clientX, e.clientY)] }; if (A.tool === 'erase') erase(stroke.pts[0]); else preview(stroke);
      } else g = { pan: true, x: e.clientX, y: e.clientY, tx: A.tx, ty: A.ty };
    });
    el.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2 && g && g.d) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), c = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; const ns = Math.max(0.6, Math.min(10, g.s * d / g.d)); const r = el.getBoundingClientRect(); const x0 = g.c[0] - r.left, y0 = g.c[1] - r.top; A.tx = (c[0] - r.left) - (x0 - g.tx) * (ns / g.s); A.ty = (c[1] - r.top) - (y0 - g.ty) * (ns / g.s); A.s = ns; apply(); return; }
      if (stroke) { const p = toU(e.clientX, e.clientY), l = stroke.pts[stroke.pts.length - 1]; if (A.tool === 'erase') { erase(p); stroke.pts.push(p); return; } if (Math.hypot(p[0] - l[0], p[1] - l[1]) > A.rad / 3) { stroke.pts.push(p); preview(stroke); } return; }
      if (g && g.pan && P.size === 1) { A.tx = g.tx + e.clientX - g.x; A.ty = g.ty + e.clientY - g.y; const st = $('#stage'); st.style.transform = 'translate(' + A.tx + 'px,' + A.ty + 'px) scale(' + A.s + ')'; }
    });
    const up = e => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
      const moved = tapStart ? Math.hypot(e.clientX - tapStart[0], e.clientY - tapStart[1]) : 99, tap = tapStart && moved < 8 && Date.now() - tapStart[2] < 600;
      if (stroke) {
        if (A.tool === 'brush') { V.DB.atlas.feats.push({ id: uid('x'), map: A.map, layer: 6, type: 'stroke', pts: stroke.pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), r: A.rad / A.s * 0.6 + 4, card: A.card }); }
        V.save(); stroke = null; draw(); tapStart = null; if (P.size < 2) g = null; return;
      }
      if (tap && A.ron && !e.target.closest('.pin')) { const p = toU(e.clientX, e.clientY); A.ruler.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); draw(); }
      else if (tap && drawing() && !e.target.closest('.pin')) {
        const p = toU(e.clientX, e.clientY);
        if (A.tool === 'thread') { A.thread.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); const n = $('#thn'); if (n) n.textContent = A.thread.length; draw(); }
        else if (A.tool === 'seal') sealForm(p);
      }
      if (P.size === 1 && g && g.d) { const a = [...P.values()][0]; g = { pan: true, x: a[0], y: a[1], tx: A.tx, ty: A.ty }; } else if (P.size === 0) g = null;
      tapStart = null;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    function preview(s) { const sv = $('#msvg'); let t = $('#prev'); if (!t) { t = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); t.id = 'prev'; sv.appendChild(t); } t.setAttribute('points', s.pts.map(p => p.join(',')).join(' ')); t.setAttribute('fill', 'none'); t.setAttribute('stroke', color(A.card)); t.setAttribute('stroke-width', (A.rad / A.s * 0.6 + 4) * 2); t.setAttribute('stroke-linecap', 'round'); t.setAttribute('stroke-linejoin', 'round'); t.setAttribute('opacity', '.38'); if (s.pts.length === 1) t.setAttribute('points', s.pts[0].join(',') + ' ' + (s.pts[0][0] + 0.01) + ',' + s.pts[0][1]); }
    function erase(p) {
      const rr = A.rad / A.s * 0.9 + 2, out = [];
      V.DB.atlas.feats.forEach(f => {
        if (f.map !== A.map || f.layer !== 6) { out.push(f); return; }
        let runs = [[]], hit = false;
        f.pts.forEach(q => { if (Math.hypot(q[0] - p[0], q[1] - p[1]) < rr + f.r) { hit = true; runs.push([]); } else runs[runs.length - 1].push(q); });
        if (!hit) { out.push(f); return; }
        runs.filter(r => r.length).forEach(r => out.push(Object.assign({}, f, { id: uid('x'), pts: r })));
      });
      V.DB.atlas.feats = out; draw();
    }
    window.addEventListener('resize', lazy);
  }
  /* ---------- слои / режимы / инструменты ---------- */
  V.A.layer = el => { const l = lay(), n = el.dataset.n; l[n] = !(l[n] !== false); V.LS.set('velma.layers', JSON.stringify(l)); const on = l[n] !== false; el.classList.toggle('on', on); el.querySelector('i').textContent = on ? '👁' : '🚫'; draw(); };
  /* ---------- линейка пути (v1.0.6): масштаб канона — запад–восток ≈ 366 дн. на обозе, север–юг ≈ 732 дн. ---------- */
  const dayTxt = d => { d = Math.max(0, Math.round(d)); const y = Math.floor(d / 366), r = d - y * 366, mo = Math.floor(r / 28), dd = r - mo * 28; return d + ' дн.' + (d >= 28 ? ' (≈ ' + (y ? y + ' г. ' : '') + (mo ? mo + ' мес. ' : '') + (dd ? dd + ' дн.' : '') + ')' : ''); };
  function rulerDays() {
    const m = curMap(), H = 1000 * m.h / m.w; let L = 0;
    for (let i = 1; i < A.ruler.length; i++) { const dx = (A.ruler[i][0] - A.ruler[i - 1][0]) / 1000 * 366, dy = (A.ruler[i][1] - A.ruler[i - 1][1]) / H * 732; L += Math.hypot(dx, dy); }
    return L;
  }
  function rulerInfo() {
    const b = $('#rulerbox'); if (!b) return;
    if (A.ruler.length < 2) { b.innerHTML = 'Касайтесь карты: точки А → Б → В… Ломаная считается по звеньям. Точек: ' + A.ruler.length; return; }
    const L = rulerDays();
    b.innerHTML = '<b>Путь по канону Вельмы</b><br>🐂 На обозе (с ночёвками): ' + dayTxt(L) + '<br>🐎 Верхом налегке: ' + dayTxt(L / 2) + '<br>⛵ Морем на корабле: ' + dayTxt(L / 2.5) + '<br><small class="muted">Точек: ' + A.ruler.length + '. Расчёт ориентировочный: ширина карты = ширина материка.</small>';
  }
  V.A.rulertog = () => { A.ron = !A.ron; if (!A.ron) A.ruler = []; V.render(); };
  V.A.rulerundo = () => { A.ruler.pop(); draw(); };
  V.A.rulerreset = () => { A.ruler = []; draw(); };
  V.A.amode = el => { A.mode = el.dataset.m; if (A.mode === 'move') A.tool = ''; A.thread = []; V.render(); };
  V.A.atool = el => { A.tool = el.dataset.t; A.thread = []; V.render(); };
  V.A.aundo = () => { const s = A.hist.pop(); if (!s) { V.toast('Нечего отменять'); return; } V.DB.atlas.feats = JSON.parse(s); V.save(); draw(); };
  const zoomC = f => { const el = $('#atlas'), r = el.getBoundingClientRect(); const ns = Math.max(0.6, Math.min(10, A.s * f)), x = r.width / 2, y = r.height / 2; A.tx = x - (x - A.tx) * (ns / A.s); A.ty = y - (y - A.ty) * (ns / A.s); A.s = ns; apply(); };
  V.A.zin = () => zoomC(1.4); V.A.zout = () => zoomC(1 / 1.4); V.A.zreset = () => { A.s = 1; A.tx = A.ty = 0; apply(); };
  V.A.thclr = () => { A.thread = []; V.render(); };
  V.A.thdone = () => {
    if (A.thread.length < 2) { V.toast('Нужно хотя бы две точки'); return; }
    V.sheet('<h3>Нить готова</h3><label>Что это</label><select id="th_l"><option value="4">🛤️ Торговый путь / переправа</option><option value="3">🚩 Граница / владение</option></select><label>Подпись</label><input id="th_t" placeholder="Например: Дорога Мирьян"><button class="btn pri" id="th_s">Сохранить нить</button>', 'small');
    $('#th_s').onclick = () => { A.hist.push(JSON.stringify(V.DB.atlas.feats)); V.DB.atlas.feats.push({ id: uid('x'), map: A.map, layer: +$('#th_l').value, type: 'line', pts: A.thread.slice(), label: $('#th_t').value.trim() }); A.thread = []; V.save(); V.sheetClose(); V.render(); };
  };
  function sealForm(p) {
    const cards = V.nodes().filter(n => n.kind === 'card').sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    V.sheet('<h3>Поставить печать</h3><label>Слой</label><select id="sl_l"><option value="1">🏙️ Город или крепость</option><option value="2">🗼 Башня, храм или гильдия</option><option value="5">✨ Место силы, ресурс, разлом</option></select><label>Привязать карточку (переход при нажатии)</label><select id="sl_c"><option value="">— без карточки —</option>' + cards.map(c => '<option value="' + c.id + '">' + esc(c.icon || '') + ' ' + esc(c.title) + '</option>').join('') + '</select><label>Подпись на карте</label><input id="sl_t" placeholder="По умолчанию — название карточки"><button class="btn pri" id="sl_s">Поставить</button>', 'small');
    $('#sl_s').onclick = () => { const cid = $('#sl_c').value, cd = cid ? V.node(cid) : null; A.hist.push(JSON.stringify(V.DB.atlas.feats)); V.DB.atlas.feats.push({ id: uid('x'), map: A.map, layer: +$('#sl_l').value, type: 'pin', pts: [[Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]], card: cid || null, label: $('#sl_t').value.trim() || (cd ? cd.title : '') }); V.save(); V.sheetClose(); draw(); };
  }
  V.A.pin = el => {
    const f = V.DB.atlas.feats.find(x => x.id === el.dataset.id); if (!f) return; const cd = f.card ? V.node(f.card) : null, L = LAYERS.find(l => l[0] === f.layer);
    V.sheet('<h3>' + esc(f.label || (cd && cd.title) || 'Метка') + '</h3><p class="muted">' + L[1] + ' ' + esc(L[2]) + '</p>' + (cd ? '<a class="btn pri" href="#/c/' + cd.id + '" data-act="sheetx">Открыть карточку ›</a>' : '') + (V.canEdit() ? '<button class="btn danger" data-act="pindel" data-id="' + f.id + '">Убрать метку</button>' : ''), 'small');
  };
  V.A.pindel = el => { A.hist.push(JSON.stringify(V.DB.atlas.feats)); V.DB.atlas.feats = V.DB.atlas.feats.filter(f => f.id !== el.dataset.id); V.save(); V.sheetClose(); draw(); };
  /* ---------- карты ---------- */
  V.A.mapnew = () => {
    V.sheet('<h3>Новая карта / остров</h3><label>Название</label><input id="mn_t" placeholder="Например: Седьмой остров"><button class="btn pri" id="mn_s">Создать слот</button>', 'small');
    $('#mn_s').onclick = () => { const t = $('#mn_t').value.trim(); if (!t) return; const id = uid('m'); V.DB.atlas.maps.push({ id, name: t, img: '', w: 1000, h: 750 }); V.save(); V.sheetClose(); V.go('#/map/' + id); };
  };
  V.A.maprename = () => { const m = curMap(); V.sheet('<h3>Название карты</h3><input id="mr_t" value="' + esc(m.name) + '"><button class="btn pri" id="mr_s">Сохранить</button>', 'small'); $('#mr_s').onclick = () => { m.name = $('#mr_t').value.trim() || m.name; V.save(); V.sheetClose(); V.render(); }; };
  V.A.mapdel = () => { const m = curMap(); if (!confirm('Удалить карту «' + m.name + '» вместе с её отметками?')) return; V.DB.atlas.feats = V.DB.atlas.feats.filter(f => f.map !== m.id); V.DB.atlas.maps = V.DB.atlas.maps.filter(x => x.id !== m.id); V.save(); A.map = 'm0'; V.go('#/map/m0'); };
})(window.V);
