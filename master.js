/* Вельма v1.1.0 — «✒️ Мастерская автора и Черновик»: автономная работа в браузере (память телефона + офлайн). */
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
      '<button class="big" data-act="cloudpush">☁️ Сохранить книгу в облако</button><button class="big" data-act="cloudpull">📥 Загрузить свежую книгу из облака</button><button class="big" data-act="revert">⏪ Откатить версию</button><button class="big" data-act="canonup">📥 Залить .txt оригиналы в базу ИИ</button></div><div id="cloudnote"></div><div id="tgbox"></div>' +
      '<div class="hlprow"><b>Справки</b> ' +
      '<span>Облако ' + V.renderHelpBtn('hm_sync') + '</span> ' +
      '<span>JSON ' + V.renderHelpBtn('hm_json') + '</span> ' +
      '<span>Пароль ' + V.renderHelpBtn('hm_pw') + '</span> ' +
      '<span>Оригиналы ' + V.renderHelpBtn('hm_orig') + '</span></div>' +
      '<p class="muted small' + (stale ? ' warn' : '') + '">Последняя копия: ' + ago(last) + (stale ? ' — сохраните новую, чтобы не потерять записи.' : '.') + ' Записей: ' + cards.length + ', черновиков: ' + dr + '.</p>' +
      '<button class="big pri" data-act="newrec">➕ Новая запись в гримуар</button>' +
      '<div class="tools"><button data-act="linkcheck">🔗 Проверка ссылок</button><button data-act="threads">🧭 Путеводитель и нити</button><button data-act="authorguide">✍️ Руководство автора</button><button data-act="preview">👁 Глазами читателя</button><button data-act="night">' + (night ? '☀ Выключить' : '🌘 Включить') + ' «Ночь Безлика»</button><button data-act="logout">🚪 Выйти</button></div>' +
      '<h3 class="hh">Все записи</h3><input id="mq" placeholder="Найти запись…" autocomplete="off"><div class="tools"><button data-act="mflt" data-f="all" class="on">Все</button><button data-act="mflt" data-f="dr">Только черновики</button><button data-act="mflt" data-f="dup">🔍 Найти дубли</button></div><div id="mlist"></div>';
    return h;
  };
  let flt = 'all';
  const norm = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function dupHtml() {
    const g = {};
    V.nodes().filter(n => n.kind === 'card').forEach(n => { const k = norm(n.title); if (k) (g[k] = g[k] || []).push(n); });
    const groups = Object.values(g).filter(a => a.length > 1).sort((a, b) => b.length - a.length);
    if (!groups.length) return '<div class="empty">✅ Дублей по названию не найдено.</div>';
    return '<p class="muted small">Групп с одинаковым названием: <b>' + groups.length + '</b> (записей: ' + groups.reduce((s, a) => s + a.length, 0) + '). Откройте записи, сравните и удалите лишнюю.</p>' + groups.map(a => '<div class="dgrp"><b>«' + esc(a[0].title) + '» — ' + a.length + ' шт.</b>' + a.map(n => {
      const s = secOfFolder(n.parent), where = s ? s[1] : ((V.node(n.parent) || {}).title || '—'), len = String(n.body || '').length;
      return '<div class="mrow"><a class="mt" href="#/c/' + n.id + '">' + esc(n.icon || '📜') + ' ' + esc(n.title) + '</a><small class="muted">' + (n.draft ? '📝 черновик · ' : '') + esc(where) + ' · текста: ' + len + ' зн.</small><div class="mact"><a class="btn" href="#/c/' + n.id + '">👁</a><a class="btn" href="#/e/' + n.id + '">✏️</a><button class="btn danger" data-act="delnode" data-master="1" data-id="' + n.id + '">🗑</button></div></div>';
    }).join('') + '</div>').join('');
  }
  function listHtml() {
    if (flt === 'dup') return dupHtml();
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
    const m = $('#mlist'); if (!m) return; if (V._keepFlt) V._keepFlt = false; else flt = 'all'; m.innerHTML = listHtml(); $$('[data-act=mflt]').forEach(b => b.classList.toggle('on', b.dataset.f === flt));
    $('#mq').oninput = () => { m.innerHTML = listHtml(); };
    const f = $('#restf'); if (f) f.onchange = () => restore(f.files[0]);
    renderTg(); autoCheck();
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
  let lastGw = 0;
  async function gwPause() {              // между обращениями к Шлюзу — не меньше 2,5–3 секунд
    const gap = 2500 + Math.floor(Math.random() * 500), wait = lastGw + gap - Date.now();
    if (wait > 0) await new Promise(res => setTimeout(res, wait));
    lastGw = Date.now();
  }
  async function gw(br, payload) {
    let r; await gwPause();
    try { r = await fetch(br.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ master: br.key }, payload)) }); }
    catch (e) { throw new Error('нет связи с облаком — проверьте интернет'); }
    let d; try { d = await r.json(); } catch (e) { throw new Error('шлюз ответил не по формату — проверьте развёртывание скрипта'); }
    if (!d.ok) throw new Error(d.error || 'шлюз отказал');
    return d;
  }
  /* ---------- ИИ-Хранитель и оригиналы канона (v1.0.5, только автор) ---------- */
  V.canonChunks = function (text, file) {
    const lines = String(text).replace(/\r/g, '').split('\n'), out = []; let chapter = '', buf = '';
    const isHead = l => /^\s*(◆|#{1,3}\s|Глава\s|ГЛАВА\s|Часть\s|ЧАСТЬ\s|Раздел\s)/.test(l) || (l.trim().length > 0 && l.trim().length < 60 && l.trim() === l.trim().toUpperCase() && /[А-ЯA-Z]{3}/.test(l));
    const flush = () => { const t = buf.trim(); if (t) out.push({ source_file: file, chapter: chapter, status: 'канон', content: t }); buf = ''; };
    const addPara = p => {
      while (p.length > 1800) {                       // длинный абзац режем по пробелу, слова не ломаем
        let cut = p.lastIndexOf(' ', 1800); if (cut < 900) cut = 1800;
        if (buf.length + cut > 1800) flush();
        buf += p.slice(0, cut) + '\n'; p = p.slice(cut).trim(); flush();
      }
      if (buf.length + p.length + 1 > 1800) flush();
      buf += p + '\n';
    };
    lines.forEach(l => { if (isHead(l)) { flush(); chapter = l.replace(/^[\s◆#]+/, '').trim().slice(0, 120); buf = l.trim() + '\n'; } else if (l.trim()) addPara(l.trim()); else if (buf.length > 1200) flush(); });
    flush();
    out.forEach((o, i) => { o.n = i; });
    return out;
  };
  V.A.canonup = () => {
    if (!V.isMasterMode()) return;
    V.sheet('<h3>📥 Залить .txt оригиналы в базу ИИ' + V.renderHelpBtn('hk_up') + '</h3><label class="big filebtn">Выбрать .txt файлы<input type="file" id="canf" accept=".txt,text/plain" multiple></label><div id="canprog" class="muted small"></div>', 'small');
    $('#canf').onchange = async e => {
      const files = [...e.target.files]; if (!files.length) return;
      const prog = $('#canprog'), all = [];
      for (const f of files) { try { const t = await f.text(); V.canonChunks(t, f.name).forEach(x => all.push(x)); } catch (er) { prog.textContent = 'Не удалось прочитать ' + f.name; return; } }
      if (!all.length) { prog.textContent = 'В файлах нет текста.'; return; }
      V.needBridge(async br => {
        const clear = files.map(f => f.name), PK = 15; let done = 0, add = 0;
        try {
          for (let i = 0; i < all.length; i += PK) {
            const d = await gw(br, { action: 'uploadCanonTexts', items: all.slice(i, i + PK), clear: i === 0 ? clear : [] });
            done = Math.min(all.length, i + PK); add += d.added || 0;
            prog.textContent = 'Загружено порций: ' + done + ' из ' + all.length + ' (' + Math.round(done * 100 / all.length) + '%)';
          }
          prog.textContent = 'Готово ✅ Порций записано: ' + add + ' из ' + all.length + '. Файлов: ' + files.length + '.';
        } catch (er) { prog.textContent = 'Остановилось на порции ' + done + ' из ' + all.length + ': ' + er.message + '. Выберите файлы снова — уже записанное не задвоится.'; }
      });
    };
  };
  const KAI = { hist: [], mode: 'strict', busy: false }; V.KAI = KAI; V.kfeed = () => kfeed();

  /* ---------- «Разложить по карточкам»: карточки-предложения (все галочки по умолчанию СНЯТЫ) ---------- */
  const PK = [['icon', 'Значок (эмодзи)'], ['title', 'Название'], ['desc', 'Кратко для плашки'], ['term', 'Мини-термин для Словаря'], ['tags', 'Теги и Лики']];
  function propsHtml(h, mi) {
    let s = '<div class="km ai propbox" data-mi="' + mi + '"><b>Предложено карточек, которых ещё нет на сайте: ' + h.cards.length + '</b>' + (h.note ? '<div class="muted small">' + esc(h.note) + '</div>' : '');
    h.cards.forEach((c, ci) => {
      s += '<div class="propcard" data-ci="' + ci + '"><label class="chk"><input type="checkbox" class="pk-ck"' + (c.checked ? ' checked' : '') + '> Отметить эту карточку</label>' +
        PK.slice(0, 1).map(f => '<label>' + f[1] + '<input data-k="' + f[0] + '" value="' + esc(c[f[0]] || '') + '" maxlength="4"></label>').join('') +
        '<label>Раздел сайта<select data-k="section">' + SEC.filter(x => x[0] !== 'draft').map(x => '<option value="' + x[0] + '"' + (c.section === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('') + '</select></label>' +
        '<label>Статус<select data-k="status"><option' + (c.status !== 'Черновик' ? ' selected' : '') + '>Канон</option><option' + (c.status === 'Черновик' ? ' selected' : '') + '>Черновик</option></select></label>' +
        PK.slice(1).map(f => '<label>' + f[1] + '<input data-k="' + f[0] + '" value="' + esc(c[f[0]] || '') + '"></label>').join('') +
        '<label>Текст статьи (◆ заголовок, • пункт, [[ссылка]])<textarea data-k="body" rows="5">' + esc(c.body || '') + '</textarea></label></div>';
    });
    return s + '<div class="kbar"><button class="btn pri" data-act="proppub" data-mi="' + mi + '">✅ Опубликовать отмеченные (<span class="pk-n">' + h.cards.filter(c => c.checked).length + '</span>)</button><button class="btn" data-act="propdraft" data-mi="' + mi + '">📝 В черновики отмеченные (<span class="pk-n">' + h.cards.filter(c => c.checked).length + '</span>)</button></div></div>';
  }
  function propSync(ev) {
    const t = ev.target, pc = t.closest && t.closest('.propcard'); if (!pc) return;
    const box = pc.closest('.propbox'), h = KAI.hist[+box.dataset.mi]; if (!h || !h.cards) return;
    const c = h.cards[+pc.dataset.ci]; if (!c) return;
    if (t.classList.contains('pk-ck')) c.checked = t.checked; else if (t.dataset.k) c[t.dataset.k] = t.value;
    const n = h.cards.filter(x => x.checked).length; $$('.pk-n', box).forEach(x => x.textContent = n);
  }
  document.addEventListener('input', propSync); document.addEventListener('change', propSync);
  function propSave(mi, asDraft) {
    const h = KAI.hist[+mi]; if (!h || !h.cards || !V.isMasterMode()) return;
    const ch = h.cards.filter(c => c.checked); if (!ch.length) { V.toast('Ничего не отмечено — сохранять нечего'); return; }
    V.snapshot('перед массовой правкой ИИ');
    ch.forEach(c => {
      const sc = secBy(asDraft ? 'draft' : (c.section || 'draft')), tpl = sc[3], id = uid('c'), body = String(c.body || '').trim();
      const draft = asDraft || c.status === 'Черновик' || sc[0] === 'draft';
      V.DB.nodes[id] = { id, kind: 'card', tpl, parent: sc[2], ord: nextOrd(sc[2]), title: String(c.title || 'Без названия').trim(), icon: c.icon || V.TPL[tpl].icon, desc: String(c.desc || '').trim(), body, term: String(c.term || '').trim(), fields: {}, extra: [], gallery: [], faces: { l: '', d: '', n: '' }, draft, sys: false, sysJson: '', tabu: '', alias: [], tags: String(c.tags || '').split(',').map(x => x.trim()).filter(Boolean) };
    });
    h.cards = h.cards.filter(c => !c.checked); V.save(); V.toast((asDraft ? 'В черновики: ' : 'Сохранено: ') + ch.length); kfeed();
  }
  V.A.proppub = el => propSave(el.dataset.mi, false);
  V.A.propdraft = el => propSave(el.dataset.mi, true);
  function kfeed() { if (V.kaiSave) V.kaiSave(); const f = $('#kfeed'); if (!f) return; f.innerHTML = KAI.hist.length ? KAI.hist.map((h, i) => { if (h.cards) return propsHtml(h, i); return '<div class="km ' + (h.role === 'me' ? 'me' : 'ai') + '">' + esc(h.text) + (h.authUrl ? '<a class="btn pri authbtn" href="' + esc(h.authUrl) + '" target="_blank" rel="noopener">🔓 Разрешить доступ в Google</a><button class="btn authbtn" data-act="kairetry">🔄 Я разрешил — повторить вопрос</button>' : '') + (h.role === 'ai' && !h.err ? '<div class="kbar"><button class="btn s" data-act="kaidraft" data-i="' + i + '">➕ Создать черновик карточки</button></div>' : '') + '</div>'; }).join('') : '<p class="muted small">Спросите о каноне Вельмы или о работе сайта. В режиме «Строго по оригиналам» ИИ отвечает только по загруженным текстам.</p>'; f.scrollTop = f.scrollHeight; }
  V.A.keeper = () => {
    if (!V.isMasterMode()) return;
    V.sheet('<div class="kai"><h3>🪶 ИИ-Хранитель</h3><div class="kmodes"><button class="btn s ' + (KAI.mode === 'strict' ? 'pri' : '') + '" data-act="kaimode" data-m="strict">📜 Строго по оригиналам</button><button class="btn s ' + (KAI.mode === 'ideas' ? 'pri' : '') + '" data-act="kaimode" data-m="ideas">💡 Советы и идеи (по согласованию)</button><button class="btn s ' + (KAI.mode === 'sort' ? 'pri' : '') + '" data-act="kaimode" data-m="sort">🗂️ Разложить по карточкам</button></div><div class="kfeed" id="kfeed"></div><div class="kin"><textarea id="kq" rows="2" placeholder="Ваш вопрос…"></textarea><button class="btn pri" data-act="kaisend">Спросить</button></div><div class="kbar"><button class="btn s" data-act="kaiclear">🧹 Очистить чат</button></div></div>');
    kfeed();
  };
  V.A.kaimode = el => { KAI.mode = el.dataset.m; $$('.kmodes button').forEach(b => b.classList.toggle('pri', b.dataset.m === KAI.mode)); };
  V.A.kaiclear = () => { KAI.hist = []; kfeed(); if (V.kaiSave) V.kaiSave(); };
  async function askOnce(br, q, only) {
    await gwPause();
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), only === 'main' ? 30000 : 90000);
    try {
      const r = await fetch(br.url, { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ master: br.key, action: 'askKeeperAI', question: q, mode: KAI.mode, only: only, useCanon: true, persona: V.kaiPersona ? V.kaiPersona() : '', screen: V.screenCtx ? V.screenCtx().text : '', sections: SEC.filter(x => x[0] !== 'draft').map(x => [x[0], x[1]]), history: KAI.hist.filter(h => !h.err && h.text).slice(-8).map(h => ({ role: h.role, text: h.text })) }) });
      const d = await r.json(); if (d && d.error === 'need_auth') return { fail: true, needAuth: true, url: d.auth_url || br.url, debug: d.debug_error || '' }; return d && d.ok && (d.answer || d.cards) ? d : (d && d.error && /ключ/.test(d.error) ? { ok: false, fatal: d.error } : { fail: true, debug: (d && (d.debug_error || d.error)) || '' });
    } catch (e) { return { fail: true, debug: (only === 'main' ? 'основная модель: ' : 'запасные модели: ') + (e && e.name === 'AbortError' ? 'нет ответа за ' + (only === 'main' ? 30 : 90) + ' сек' : 'нет связи со Шлюзом') }; } finally { clearTimeout(tm); }
  }
  V.A.kaisend = () => {
    if (!V.isMasterMode() || KAI.busy) return;
    const q = ($('#kq').value || '').trim(); if (!q) return;
    V.needBridge(async br => {
      KAI.busy = true; KAI.hist.push({ role: 'me', text: q }); $('#kq').value = ''; kfeed();
      const f = $('#kfeed'); f.insertAdjacentHTML('beforeend', '<div class="km ai muted" id="kwait">Хранитель думает…</div>'); f.scrollTop = f.scrollHeight;
      let d = await askOnce(br, q, 'main'), dbg = '';
      if (d && d.fail && !d.needAuth) { dbg = d.debug; d = await askOnce(br, q, 'backup'); if (d && d.fail) d.debug = [dbg, d.debug].filter(Boolean).join(' | '); }   // тихая подмена модели
      KAI.busy = false;
      if (d && d.cards && d.cards.length) KAI.hist.push({ role: 'ai', cards: d.cards.map(c => Object.assign({ checked: false }, c)), note: d.note || '' });
      else if (d && d.answer) KAI.hist.push({ role: 'ai', text: d.answer, err: KAI.mode === 'sort' });
      else if (d && d.needAuth) KAI.hist.push({ role: 'ai', err: true, authUrl: d.url, text: 'Шлюзу нужно один раз разрешить доступ в интернет (внешние запросы к Gemini). Нажмите кнопку ниже, в окне Google выберите свой аккаунт и нажмите «Разрешить» — потом вернитесь сюда и нажмите «Повторить вопрос». Править код не нужно.' });
      else KAI.hist.push({ role: 'ai', err: true, text: d && d.fatal ? d.fatal : 'ИИ сейчас не ответил.' + (d && d.debug ? '\n\nДиагностика Google API: ' + d.debug : ' Повторите вопрос чуть позже.') });
      kfeed();
    });
  };
  V.A.kairetry = () => { const i = KAI.hist.map(h => h.role + (h.authUrl ? 'A' : '')).lastIndexOf('aiA'); const qs = KAI.hist.slice(0, i).reverse().find(h => h.role === 'me'); if (!qs) return; KAI.hist.splice(i - 1 >= 0 ? i - 1 : 0); $('#kq').value = qs.text; V.A.kaisend(); };
  V.A.kaidraft = el => { const h = KAI.hist[+el.dataset.i]; if (!h) return; V.sheetClose(); V.newDraftFromText(h.text); };

  V.A.cloudpush = () => V.needBridge(async br => {
    V.snapshot('перед сохранением в облако');
    try {
      V.toast('Проверяю облако…'); const meta = await gw(br, { action: 'meta' });
      const doPush = async () => { await V.saveNow(); const d = await gw(br, { action: 'push', db: JSON.stringify(V.DB), rev: V.DB.rev }); V.toast('Книга в облаке ☁️ (' + Math.round(JSON.stringify(V.DB).length / 1024) + ' КБ)'); };
      if (meta.rev && meta.rev > (V.DB.rev || 0)) {
        V.sheet('<h3>☁️ В облаке более свежая книга</h3><p>Если сохранить сейчас, облачная версия будет заменена вашей.</p><div class="tools"><button class="btn pri" id="cok">Всё равно сохранить</button><button class="btn ghost" data-act="sheetx">Отмена</button></div>', 'small');
        $('#cok').onclick = async () => { V.sheetClose(); try { await doPush(); } catch (e) { V.toast('Не удалось: ' + e.message); } };
      } else await doPush();
    } catch (e) { V.toast('Не удалось: ' + e.message); }
  });
  /* ---------- двойной авто-бэкап: Backup (5 недавних) + Old Backup (5 архивных) ---------- */
  const fmtAt = iso => { const d = new Date(iso); const p = x => String(x).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const cardCount = db => Object.values((db && db.nodes) || {}).filter(n => n.kind === 'card').length;
  let bkQ = Promise.resolve(), cloudQ = Promise.resolve();
  V.snapshot = function (reason) {
    const data = JSON.stringify(V.DB), at = new Date().toISOString();                 // состояние фиксируется СРАЗУ, до правки
    const snap = { id: String(Date.now()), at: at, reason: reason, count: cardCount(V.DB), data: data };
    bkQ = bkQ.then(async () => {
      try {
        const bk = (await V.kvGet('bk_backup')) || [], old = (await V.kvGet('bk_old')) || [], day = at.slice(0, 10);
        bk.unshift(Object.assign({}, snap, { tier: 'backup' }));
        const firstToday = !bk.slice(1).concat(old).some(x => x.at.slice(0, 10) === day);
        while (bk.length > 5) old.unshift(Object.assign({}, bk.pop(), { tier: 'old' }));    // вытесненное из Backup переезжает в Old Backup
        if (firstToday) old.unshift(Object.assign({}, snap, { tier: 'old', anchor: true })); // опорный снимок дня
        while (old.length > 5) { let k = -1; for (let i = old.length - 1; i >= 0; i--) if (!old[i].anchor) { k = i; break; } old.splice(k >= 0 ? k : old.length - 1, 1); }
        old.sort((x, y) => y.at < x.at ? -1 : 1);
        await V.kvSet('bk_backup', bk); await V.kvSet('bk_old', old);
      } catch (e) { }
    });
    const br = V.bridge && V.bridge();                                                     // в облако — только если мост уже открыт (без запроса ПИН), отдельной очередью
    if (br) cloudQ = cloudQ.then(() => gw(br, { action: 'backupPut', id: snap.id, at: at, reason: reason, count: snap.count, data: data })).catch(() => { });
    return bkQ;
  };
  V.A.revert = () => { if (V.isMasterMode()) revertUi('backup'); };
  async function revertUi(tab, cloud) {
    const bk = (await V.kvGet('bk_backup')) || [], old = (await V.kvGet('bk_old')) || [];
    let list = (tab === 'backup' ? bk : old).map(x => Object.assign({ src: 'local' }, x));
    if (cloud) list = list.concat(cloud.filter(x => x.tier === tab && !list.some(y => y.id === x.id)).map(x => Object.assign({ src: 'cloud' }, x)));
    list.sort((x, y) => y.at < x.at ? -1 : 1);
    const row = x => '<div class="pk"><b>' + esc(fmtAt(x.at)) + '</b>' + (x.anchor ? ' <i class="bg ok">опорный снимок дня</i>' : '') + (x.src === 'cloud' ? ' <i class="bg">☁️ облако</i>' : '') + '<br><small>' + esc(x.reason || '') + ' · записей: ' + x.count + '</small><div class="tools"><button class="btn pri" data-act="bkrestore" data-id="' + x.id + '" data-src="' + x.src + '" data-tier="' + tab + '">⏪ Восстановить</button></div></div>';
    V.sheet('<h3>⏪ Откатить версию</h3>' + V.renderHelpBtn('hk_rev') +
      '<div class="tools"><button class="btn s ' + (tab === 'backup' ? 'pri' : '') + '" data-act="bktab" data-tab="backup">Backup (' + bk.length + ')</button><button class="btn s ' + (tab === 'old' ? 'pri' : '') + '" data-act="bktab" data-tab="old">Old Backup (' + old.length + ')</button><button class="btn s" data-act="bkcloud" data-tab="' + tab + '">☁️ Показать облачные</button></div>' +
      '<div class="list">' + (list.map(row).join('') || '<p class="muted">Снимков пока нет — они появятся автоматически.</p>') + '</div>');
    V._bkCloud = cloud;
  }
  V.A.bktab = el => revertUi(el.dataset.tab, V._bkCloud);
  V.A.bkcloud = el => V.needBridge(async br => { try { const d = await gw(br, { action: 'backupList' }); V._bkCloud = d.items || []; revertUi(el.dataset.tab, V._bkCloud); } catch (e) { V.toast('Не удалось: ' + e.message); } });
  V.A.bkrestore = async el => {
    const id = el.dataset.id, tier = el.dataset.tier; let data = null;
    if (el.dataset.src === 'cloud') { const br = V.bridge(); if (!br) return V.toast('Откройте мост к облаку'); try { data = (await gw(br, { action: 'backupGet', id: id })).data; } catch (e) { return V.toast('Не удалось: ' + e.message); } }
    else { const l = (await V.kvGet(tier === 'old' ? 'bk_old' : 'bk_backup')) || []; const s = l.find(x => x.id === id); data = s && s.data; }
    if (!data) return V.toast('Снимок не найден');
    V.snapshot('перед откатом версии');
    await bkQ; V.DB = V.fixDB(JSON.parse(data)); await V.saveNow(); V.sheetClose(); V.toast('Версия восстановлена'); setTimeout(() => location.reload(), 500);
  };

  /* ---------- умное слияние книг без потерь ---------- */
  const CKEYS = ['title', 'desc', 'body', 'term', 'icon', 'draft', 'disputed', 'tags', 'alias', 'fields', 'faces', 'extra', 'tabu'];
  const sameC = (a, b) => CKEYS.every(k => JSON.stringify(a[k] === undefined ? null : a[k]) === JSON.stringify(b[k] === undefined ? null : b[k]));
  V.mergeBooks = function (cloud, cloudAt) {
    const L = V.DB, st = { added: 0, conflicts: 0, same: 0, other: 0 }, cn = cloud.nodes || {};
    Object.keys(cn).forEach(id => {
      const c = cn[id], l = L.nodes[id];
      if (!l) { const x = JSON.parse(JSON.stringify(c)); if (x.parent && x.parent !== 'root' && !L.nodes[x.parent] && !cn[x.parent]) x.parent = 'f_drafts'; L.nodes[id] = x; st.added++; return; }
      if (c.kind !== 'card' || l.kind !== 'card' || sameC(l, c)) { st.same++; return; }
      const dup = Object.values(L.nodes).find(n => n.cloudVer && n.cloudVer.of === id && sameC(n, c)); if (dup) { st.same++; return; }
      const nid = id + '_c' + Date.now().toString(36) + Math.floor(Math.random() * 100), x = JSON.parse(JSON.stringify(c));
      Object.assign(x, { id: nid, parent: l.parent, ord: (l.ord || 0) + 0.01, draft: true, cloudVer: { of: id, at: cloudAt } }); L.nodes[nid] = x; st.conflicts++;
    });
    const key = x => (x && (x.id || x.w || x.title || x.name)) || JSON.stringify(x);
    const un = (a, b) => { const have = new Set((a || []).map(key)); let n = 0; (b || []).forEach(x => { if (!have.has(key(x))) { a.push(JSON.parse(JSON.stringify(x))); n++; } }); return n; };
    L.terms = L.terms || []; L.timeline = L.timeline || []; L.atlas = L.atlas || { maps: [], feats: [] };
    st.other += un(L.terms, cloud.terms) + un(L.timeline, cloud.timeline) + un(L.atlas.maps, (cloud.atlas || {}).maps) + un(L.atlas.feats, (cloud.atlas || {}).feats);
    L.settings = L.settings || {}; L.settings.threads = L.settings.threads || []; st.other += un(L.settings.threads, (cloud.settings || {}).threads);
    return st;
  };
  V.A.cloudpull = () => V.needBridge(async br => {
    try {
      V.toast('Загружаю из облака…'); const d = await gw(br, { action: 'pull' });
      if (!d.db) return V.toast('В облаке ещё нет книги — сначала сохраните её с другого устройства');
      const db = JSON.parse(d.db), cnt = cardCount(db), at = new Date(d.rev || db.rev || Date.now()).toISOString();
      V.sheet('<h3>📥 Книга из облака</h3><p>В облачной книге записей: <b>' + cnt + '</b>, на этом устройстве: <b>' + cardCount(V.DB) + '</b>.</p><p><b>🔀 Объединить и дополнить</b> — недостающее добавится, ваши записи не удалятся; если карточка отличается, останутся обе версии.</p><div class="tools"><button class="btn pri" id="pmerge">🔀 Объединить и дополнить (безопасно)</button></div><div class="tools"><button class="btn ghost" id="pok">⚠️ Полностью заменить облачной</button><button class="btn ghost" data-act="sheetx">Отмена</button></div>', 'small');
      $('#pmerge').onclick = async () => {
        V.snapshot('перед слиянием с облаком'); await bkQ;
        const st = V.mergeBooks(db, at); await V.saveNow(); V.sheetClose();
        V.toast('Добавлено: ' + st.added + ', конфликтов (две версии): ' + st.conflicts + ', без изменений: ' + st.same); setTimeout(() => location.reload(), 1400);
      };
      $('#pok').onclick = async () => { V.snapshot('перед полной заменой облачной книгой'); await bkQ; V.DB = V.fixDB(db); await V.saveNow(); V.sheetClose(); V.toast('Свежая книга загружена'); setTimeout(() => location.reload(), 500); };
    } catch (e) { V.toast('Не удалось: ' + e.message); }
  });
  /* плашка «⚡ Версия из облака» и 3 кнопки (для карточки-копии) / пометка (для оригинала) */
  V.cloudBanner = function (n) {
    if (!V.isMasterMode()) return '';
    if (n.cloudVer) return '<div class="cvban"><b>⚡ Версия из облака (' + esc(fmtAt(n.cloudVer.at)) + ')</b><br><small>Эта карточка отличается от вашей. Ничего не потеряно: обе версии лежат рядом.</small><div class="tools"><button data-act="cvmerge" data-id="' + n.id + '">🔗 Объединить в одну</button><button data-act="cvkeep" data-id="' + n.id + '">✅ Оставить только эту</button><button data-act="cvedit" data-id="' + n.id + '">✏️ Редактировать вручную</button></div></div>';
    const cp = V.nodes().filter(x => x.cloudVer && x.cloudVer.of === n.id);
    return cp.length ? '<div class="cvban"><b>⚡ Есть версия из облака</b> (' + cp.map(x => '<a href="#/c/' + x.id + '">' + esc(fmtAt(x.cloudVer.at)) + '</a>').join(', ') + ')<div class="tools">' + cp.map(x => '<button data-act="cvdrop" data-id="' + x.id + '">✅ Оставить только эту (удалить облачную)</button>').join('') + '</div></div>' : '';
  };
  const cvDel = id => { delete V.DB.nodes[id]; };
  V.A.cvdrop = el => { V.snapshot('перед удалением облачной копии'); const c = V.node(el.dataset.id); if (!c) return; const of = c.cloudVer.of; cvDel(c.id); V.save(); V.go('#/c/' + of); };
  V.A.cvedit = el => V.go('#/e/' + el.dataset.id);
  V.A.cvkeep = el => {
    const c = V.node(el.dataset.id), l = c && V.node(c.cloudVer.of); if (!c || !l) return;
    V.snapshot('перед заменой карточки облачной версией');
    const dr = l.draft; CKEYS.forEach(k => { if (c[k] !== undefined) l[k] = c[k]; else delete l[k]; }); l.draft = dr; cvDel(c.id); V.save(); V.go('#/c/' + l.id);
  };
  V.A.cvmerge = el => {
    const c = V.node(el.dataset.id), l = c && V.node(c.cloudVer.of); if (!c || !l) return;
    V.snapshot('перед объединением двух версий');
    const lines = t => String(t || '').split('\n'), have = new Set(lines(l.body).map(x => x.trim()).filter(Boolean));
    const add = lines(c.body).filter(x => x.trim() && !have.has(x.trim()));
    if (add.length) l.body = (l.body ? l.body.replace(/\s+$/, '') + '\n\n' : '') + '◆ Из облачной версии\n' + add.join('\n');
    if (c.desc && c.desc !== l.desc) { if (!l.desc) l.desc = c.desc; else if (!String(l.body || '').includes(c.desc)) l.body = (l.body || '') + '\n• ' + c.desc; }
    l.fields = Object.assign({}, c.fields || {}, l.fields || {}); l.faces = Object.assign({}, c.faces || {}, l.faces || {});
    ['tags', 'alias'].forEach(k => { l[k] = [...new Set([...(l[k] || []), ...(c[k] || [])])]; });
    cvDel(c.id); V.save(); V.go('#/c/' + l.id); V.toast('Версии объединены');
  };
  /* кнопка Telegram: видна, пока Telegram настроен (или статус ещё неизвестен); если не настроен — спокойная серая строка */
  function renderTg() {
    const b = $('#tgbox'); if (!b) return;
    if (!V.BRIDGE) { b.innerHTML = ''; return; }
    b.innerHTML = V.LS.get('velma.tg', '?') === '0' ? '<p class="muted small">📨 Telegram: не настроен (по желанию)</p>' : '<button class="big" data-act="tgpull">📨 Забрать заметки из Telegram</button>';
  }
  /* заметки и фото-референсы из Telegram → только в «Пока в черновиках» (необязательная функция) */
  V.A.tgpull = () => V.needBridge(async br => {
    try {
      V.toast('Забираю заметки…'); const d = await gw(br, { action: 'drafts' });
      if (d.tg === false) { V.LS.set('velma.tg', '0'); renderTg(); return V.toast('Telegram не настроен — это по желанию'); }
      V.LS.set('velma.tg', '1'); renderTg();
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
    const note = $('#cloudnote'); if (!note || !V.BRIDGE) return; renderTg();
    const br = V.bridge(); if (!br) { note.innerHTML = '<p class="muted small">☁️ Облако подключено. Нажмите кнопку облака и введите ПИН — книга сверится с облаком.</p>'; return; }
    try {
      const meta = await gw(br, { action: 'meta' });
      V.LS.set('velma.tg', meta.tg ? '1' : '0'); renderTg();
      if (meta.rev && meta.rev > (V.DB.rev || 0)) note.innerHTML = '<div class="box">☁️ В облаке есть более свежая книга. <button class="btn pri" data-act="cloudpull">Загрузить</button></div>';
      else note.innerHTML = '<p class="muted small">☁️ Книга на этом устройстве не старше облачной.</p>';
    } catch (e) { note.innerHTML = '<p class="muted small warn">☁️ Облако не ответило: ' + esc(e.message) + '</p>'; }
  }

  /* ---------- выход ---------- */
  V.A.logout = () => { V.endSession(); sessionStorage.removeItem('velma.gomaster'); location.hash = '#/'; location.reload(); };
})(window.V);
