/* Вельма v1.0.3 — «✒️ Мастерская автора и Черновик»: автономная работа в браузере (память телефона + офлайн). */
(function (V) {
  'use strict';
  const { $, $$, esc } = V;
  const uid = p => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  const SEC = V.SECTIONS;
  const secBy = k => SEC.find(x => x[0] === k);
  const secOfFolder = fid => SEC.find(x => x[2] === fid);
  const QUICK = [['Стихии', ['Огонь', 'Вода', 'Земля', 'Воздух', 'Свет', 'Тьма']], ['Лики', ['Светлый Лик', 'Тёмный Лик', 'Безлик']]];
  let REC = null;
  const guard = () => (V.reader || !V.hasSession()) ? '<div class="box">Мастерская открывается по ПИН-коду автора. Нажмите на номер версии внизу и держите 2 секунды.</div>' : '';
  const nextOrd = pid => V.nodes().filter(n => n.parent === pid).reduce((m, n) => Math.max(m, n.ord || 0), 0) + 1;
  const stamp = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()); };
  const ago = t => { if (!t) return 'ещё ни разу'; const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'сегодня' : d + ' дн. назад'; };

  /* ---------- главная страница Мастерской ---------- */
  V.routes.master = function () {
    const g = guard(); if (g) return g;
    const cards = V.nodes().filter(n => n.kind === 'card'), dr = cards.filter(n => n.draft).length;
    const last = +V.LS.get('velma.lastbackup', '0'), stale = !last || Date.now() - last > 7 * 864e5;
    const night = V.LS.get('velma.night', '0') === '1';
    let h = '<h2>✒️ Мастерская автора</h2>' +
      '<div class="bigbtns"><button class="big" data-act="backup">💾 Сохранить резервную копию книги</button>' +
      '<label class="big filebtn">📂 Загрузить из копии<input type="file" id="restf" accept=".json,application/json"></label>' +
      '<button class="big" data-act="cloudpush">☁️ Сохранить книгу в облако</button><button class="big" data-act="cloudpull">📥 Загрузить свежую книгу из облака</button></div><div id="cloudnote"></div><div id="tgbox"></div>' +
      '<p class="muted small' + (stale ? ' warn' : '') + '">Последняя копия: ' + ago(last) + (stale ? ' — сохраните новую, чтобы не потерять записи.' : '.') + ' Записей: ' + cards.length + ', черновиков: ' + dr + '.</p>' +
      '<button class="big pri" data-act="newrec">➕ Новая запись в гримуар</button>' +
      '<div class="tools"><button data-act="authorguide">✍️ Руководство автора</button><button data-act="preview">👁 Глазами читателя</button><button data-act="night">' + (night ? '☀ Выключить' : '🌘 Включить') + ' «Ночь Безлика»</button><button data-act="logout">🚪 Выйти</button></div>' +
      '<h3 class="hh">Все записи</h3><input id="mq" placeholder="Найти запись…" autocomplete="off"><div class="tools"><button data-act="mflt" data-f="all" class="on">Все</button><button data-act="mflt" data-f="dr">Только черновики</button></div><div id="mlist"></div>';
    return h;
  };
  let flt = 'all';
  function listHtml() {
    const q = (($('#mq') || {}).value || '').toLowerCase().trim();
    let c = V.nodes().filter(n => n.kind === 'card');
    if (flt === 'dr') c = c.filter(n => n.draft);
    if (q) c = c.filter(n => (n.title + ' ' + (n.alias || []).join(' ')).toLowerCase().includes(q));
    c.sort((a, b) => (b.draft ? 1 : 0) - (a.draft ? 1 : 0) || (b.mt || 0) - (a.mt || 0) || a.title.localeCompare(b.title, 'ru'));
    const shown = c.slice(0, 80);
    return (shown.map(n => {
      const s = secOfFolder(n.parent), where = s ? s[1] : ((V.node(n.parent) || {}).title || '—');
      return '<div class="mrow"><a class="mt" href="#/c/' + n.id + '">' + esc(n.icon || '📜') + ' <b>' + esc(n.title) + '</b></a><small class="muted">' + (n.draft ? '📝 черновик · ' : '') + esc(where) + '</small>' +
        '<div class="mact"><a class="btn" href="#/e/' + n.id + '">✏️</a><select data-act="mmove" data-id="' + n.id + '" aria-label="Перенести в раздел"><option value="">В раздел…</option>' + SEC.map(x => '<option value="' + x[0] + '">' + esc(x[1]) + '</option>').join('') + '</select>' + (n.draft ? '<button class="btn pri" data-act="mpub" data-id="' + n.id + '">✨</button>' : '') + '</div></div>';
    }).join('') || '<div class="empty">Записей не найдено.</div>') + (c.length > 80 ? '<p class="muted small">Показано 80 из ' + c.length + ' — уточните поиск.</p>' : '');
  }
  V.after.master = function () {
    const m = $('#mlist'); if (!m) return; flt = 'all'; m.innerHTML = listHtml();
    $('#mq').oninput = () => { m.innerHTML = listHtml(); };
    const f = $('#restf'); if (f) f.onchange = () => restore(f.files[0]);
    autoCheck();
  };
  V.A.mflt = el => { flt = el.dataset.f; $$('[data-act=mflt]').forEach(b => b.classList.toggle('on', b === el)); $('#mlist').innerHTML = listHtml(); };
  V.A.mmove = el => {
    const k = el.value; if (!k) return; const n = V.node(el.dataset.id), s = secBy(k); if (!n || !s) return;
    n.parent = s[2]; n.draft = k === 'draft'; n.ord = nextOrd(s[2]); n.mt = Date.now(); V.save(); V.toast(n.draft ? 'Перенесено в черновики' : 'Перенесено: ' + s[1]);
    $('#mlist').innerHTML = listHtml();
  };
  document.addEventListener('change', e => { const el = e.target; if (el.matches && el.matches('select[data-act=mmove]')) V.A.mmove(el); });
  V.A.mpub = el => {
    const n = V.node(el.dataset.id); if (!n) return;
    const s = secBy(el.dataset.sec || 'magic'); n.draft = false; n.mt = Date.now();
    if (n.parent === 'f_drafts') { V.sheet('<h3>✨ Куда опубликовать «' + esc(n.title) + '»?</h3><div class="list">' + SEC.filter(x => x[0] !== 'draft').map(x => '<button class="row2" data-act="mpub2" data-id="' + n.id + '" data-sec="' + x[0] + '"><i>' + x[5] + '</i><span><b>' + esc(x[1]) + '</b></span></button>').join('') + '</div>', 'small'); n.draft = true; return; }
    V.save(); V.toast('Опубликовано'); $('#mlist').innerHTML = listHtml();
  };
  V.A.mpub2 = el => { V.sheetClose(); V.A.mmove({ value: el.dataset.sec, dataset: { id: el.dataset.id } }); };

  /* ---------- резервная копия ---------- */
  V.A.backup = async () => {
    await V.saveNow();
    const blob = new Blob([JSON.stringify(V.DB)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'velma_zapisi.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    V.LS.set('velma.lastbackup', String(Date.now())); V.toast('Копия книги сохранена: velma_zapisi.json'); setTimeout(() => { if (location.hash.startsWith('#/master')) V.render(); }, 400);
  };
  async function restore(file) {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text()); if (!d || !d.nodes) throw new Error('Это не копия Гримуара «Вельма»');
      const cnt = Object.values(d.nodes).filter(n => n.kind === 'card').length;
      V.sheet('<h3>📂 Загрузить из копии?</h3><p>В копии записей: <b>' + cnt + '</b>. Текущая книга на этом телефоне будет заменена.</p><div class="tools"><button class="btn pri" id="rok">Да, заменить</button><button class="btn ghost" data-act="sheetx">Отмена</button></div>', 'small');
      $('#rok').onclick = async () => { V.DB = V.fixDB(d); await V.saveNow(); V.sheetClose(); V.toast('Книга загружена'); setTimeout(() => location.reload(), 500); };
    } catch (e) { V.toast(e.message || 'Не удалось прочитать файл'); }
  }

  /* ---------- новая запись ---------- */
  V.A.newrec = () => { REC = { sec: 'draft', title: '', body: '', tags: '' }; V.go('#/newrec'); };
  V.routes.newrec = function () {
    const g = guard(); if (g) return g;
    if (!REC) REC = { sec: 'draft', title: '', body: '', tags: '' };
    const t = (REC.tags || '').toLowerCase();
    return '<div class="edit"><h2>➕ Новая запись в гримуар</h2>' +
      '<label>1. Куда положить</label><select id="r_sec">' + SEC.map(x => '<option value="' + x[0] + '"' + (x[0] === REC.sec ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('') + '</select>' +
      '<label>2. Название карточки</label><input id="r_title" value="' + esc(REC.title) + '" placeholder="Например: Огненная ящерица Хеарши">' +
      '<label>3. Описание и детали <button type="button" class="mic" id="r_mic" data-act="mic" aria-label="Голосовой ввод">🎤</button></label><textarea id="r_body" rows="9" placeholder="Расскажите всё, что знаете. Можно диктовать голосом.">' + esc(REC.body) + '</textarea>' +
      '<label>4. Связи и теги <small class="muted">(через запятую: стихии, Лики, места, названия других карточек)</small></label><input id="r_tags" value="' + esc(REC.tags) + '" placeholder="Огонь, Тёмный Лик, Хеарша">' +
      QUICK.map(q => '<div class="chips"><small class="muted">' + q[0] + ':</small> ' + q[1].map(x => '<button type="button" class="chip' + (t.split(',').map(s => s.trim()).includes(x.toLowerCase()) ? ' on' : '') + '" data-act="qtag" data-t="' + x + '">' + x + '</button>').join('') + '</div>').join('') +
      '<div class="tools bottom"><button class="btn pri" data-act="recpub">✨ Опубликовать в раздел</button><button class="btn" data-act="recdraft">📝 Сохранить черновик</button><button class="btn ghost" data-act="reccancel">Отмена</button></div></div>';
  };
  function grab() { if (!$('#r_title')) return; REC.sec = $('#r_sec').value; REC.title = $('#r_title').value; REC.body = $('#r_body').value; REC.tags = $('#r_tags').value; }
  V.A.qtag = el => {
    grab(); const a = REC.tags.split(',').map(s => s.trim()).filter(Boolean), x = el.dataset.t, i = a.findIndex(s => s.toLowerCase() === x.toLowerCase());
    if (i >= 0) a.splice(i, 1); else a.push(x); REC.tags = a.join(', '); $('#r_tags').value = REC.tags; el.classList.toggle('on', i < 0);
  };
  V.A.mic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return V.toast('Голосовой ввод не поддерживается: нажмите 🎤 на клавиатуре телефона');
    const b = $('#r_mic'), ta = $('#r_body');
    if (V._rec) { V._rec.stop(); return; }
    const r = new SR(); r.lang = 'ru-RU'; r.interimResults = false; r.continuous = true; V._rec = r; b.classList.add('on');
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ta.value += (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + e.results[i][0].transcript.trim(); };
    r.onend = () => { V._rec = null; b.classList.remove('on'); }; r.onerror = () => { V._rec = null; b.classList.remove('on'); V.toast('Не удалось записать голос'); };
    try { r.start(); } catch (e) { V._rec = null; }
  };
  function makeCard(forceDraft) {
    grab(); const title = REC.title.trim();
    if (!title) { V.toast('Введите название карточки'); return; }
    const s = secBy(forceDraft ? 'draft' : REC.sec), tpl = s[3], id = uid('c'), body = REC.body.trim();
    const tags = REC.tags.split(',').map(x => x.trim()).filter(Boolean);
    const first = body.split(/\n/)[0].replace(/^[◆\->\s]+/, ''), desc = first.length > 140 ? first.slice(0, 137).trim() + '…' : first;
    V.DB.nodes[id] = { id, kind: 'card', tpl, parent: s[2], ord: nextOrd(s[2]), title, icon: V.TPL[tpl].icon, desc, body, fields: {}, extra: [], gallery: [], faces: { l: '', d: '', n: '' }, draft: s[0] === 'draft', sys: false, sysJson: '', tabu: '', alias: [], floors: [], term: '', tags, mt: Date.now() };
    V.save(); REC = null; V.toast(s[0] === 'draft' ? 'Сохранено в черновиках' : 'Опубликовано: ' + s[1]); V.go('#/c/' + id);
  }
  V.A.recpub = () => { grab(); if (REC.sec === 'draft') { V.toast('Выберите раздел или сохраните как черновик'); return; } makeCard(false); };
  V.A.recdraft = () => makeCard(true);
  V.A.reccancel = () => { REC = null; V.go('#/master'); };


  /* ---------- облако: телефон ↔ Google Таблица ↔ ноутбук ---------- */
  async function gw(br, payload) {
    let r;
    try { r = await fetch(br.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ master: br.key }, payload)) }); }
    catch (e) { throw new Error('нет связи с облаком — проверьте интернет'); }
    let d; try { d = await r.json(); } catch (e) { throw new Error('шлюз ответил не по формату — проверьте развёртывание скрипта'); }
    if (!d.ok) throw new Error(d.error || 'шлюз отказал');
    return d;
  }
  V.A.cloudpush = () => V.needBridge(async br => {
    try {
      V.toast('Проверяю облако…'); const meta = await gw(br, { action: 'meta' });
      const doPush = async () => { await V.saveNow(); const d = await gw(br, { action: 'push', db: JSON.stringify(V.DB), rev: V.DB.rev }); V.toast('Книга в облаке ☁️ (' + Math.round(JSON.stringify(V.DB).length / 1024) + ' КБ)'); };
      if (meta.rev && meta.rev > (V.DB.rev || 0)) {
        V.sheet('<h3>☁️ В облаке более свежая книга</h3><p>Если сохранить сейчас, облачная версия будет заменена вашей.</p><div class="tools"><button class="btn pri" id="cok">Всё равно сохранить</button><button class="btn ghost" data-act="sheetx">Отмена</button></div>', 'small');
        $('#cok').onclick = async () => { V.sheetClose(); try { await doPush(); } catch (e) { V.toast('Не удалось: ' + e.message); } };
      } else await doPush();
    } catch (e) { V.toast('Не удалось: ' + e.message); }
  });
  V.A.cloudpull = () => V.needBridge(async br => {
    try {
      V.toast('Загружаю из облака…'); const d = await gw(br, { action: 'pull' });
      if (!d.db) return V.toast('В облаке ещё нет книги — сначала сохраните её с другого устройства');
      const db = JSON.parse(d.db), cnt = Object.values(db.nodes || {}).filter(n => n.kind === 'card').length;
      V.sheet('<h3>📥 Заменить книгу облачной?</h3><p>В облачной книге записей: <b>' + cnt + '</b>. Текущая книга на этом устройстве будет заменена.</p><div class="tools"><button class="btn pri" id="pok">Да, заменить</button><button class="btn ghost" data-act="sheetx">Отмена</button></div>', 'small');
      $('#pok').onclick = async () => { V.DB = V.fixDB(db); await V.saveNow(); V.sheetClose(); V.toast('Свежая книга загружена'); setTimeout(() => location.reload(), 500); };
    } catch (e) { V.toast('Не удалось: ' + e.message); }
  });
  /* заметки и фото-референсы из Telegram → только в «Пока в черновиках» (необязательная функция) */
  V.A.tgpull = () => V.needBridge(async br => {
    try {
      V.toast('Забираю заметки…'); const d = await gw(br, { action: 'drafts' });
      if (d.tg === false) return V.toast('Telegram отключён (по желанию)');
      const rows = d.drafts || []; if (!rows.length) return V.toast('Новых заметок нет');
      const s = secBy('draft'); let ph = 0;
      rows.forEach(r => {
        const id = uid('c'), text = String(r.text || ''), title = (text.trim().split('\n')[0] || 'Заметка ' + (r.date || '')).slice(0, 60), gal = r.photo ? [r.photo] : []; ph += gal.length;
        V.DB.nodes[id] = { id, kind: 'card', tpl: 2, parent: s[2], ord: nextOrd(s[2]), title, icon: '✉️', desc: text.slice(0, 90), body: text, fields: {}, extra: [], gallery: gal, faces: { l: '', d: '', n: '' }, draft: true, sys: false, sysJson: '', tabu: '', alias: [], floors: [], term: '', tags: ['Telegram'], mt: Date.now() };
      });
      V.save(); await V.saveNow();
      await gw(br, { action: 'draftsDone', ids: rows.map(r => r.row) });
      V.toast('Принято заметок: ' + rows.length + (ph ? ', фото: ' + ph : '') + ' — в «Пока в черновиках»');
      if (location.hash.startsWith('#/master')) V.render();
    } catch (e) { V.toast('Не удалось: ' + e.message); }
  });
  /* автопроверка при входе в Мастерскую (если мост уже открыт ПИН-кодом) */
  async function autoCheck() {
    const note = $('#cloudnote'); if (!note || !V.BRIDGE) return;
    const br = V.bridge(); if (!br) { note.innerHTML = '<p class="muted small">☁️ Облако подключено. Нажмите кнопку облака и введите ПИН — книга сверится с облаком.</p>'; return; }
    try {
      const meta = await gw(br, { action: 'meta' });
      if (meta.tg) $('#tgbox').innerHTML = '<button class="big" data-act="tgpull">📨 Забрать заметки из Telegram</button>';
      if (meta.rev && meta.rev > (V.DB.rev || 0)) note.innerHTML = '<div class="box">☁️ В облаке есть более свежая книга. <button class="btn pri" data-act="cloudpull">Загрузить</button></div>';
      else note.innerHTML = '<p class="muted small">☁️ Книга на этом устройстве не старше облачной.</p>';
    } catch (e) { note.innerHTML = '<p class="muted small warn">☁️ Облако не ответило: ' + esc(e.message) + '</p>'; }
  }

  /* ---------- выход ---------- */
  V.A.logout = () => { V.endSession(); sessionStorage.removeItem('velma.gomaster'); location.hash = '#/'; location.reload(); };
})(window.V);
