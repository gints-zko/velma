/* Вельма v1.1.0 — ИИ-Хранитель: память, архив бесед, наставник по экрану; ИИ-Помощник редактора; палитра эмодзи; «Например: …»; */
(function (V) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const LSs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const P = () => V.D.prompts || { keeper: { rules: {}, quick: [], screens: {} }, editor: { modes: [] } };
  const KAI = () => V.KAI;

  /* ---------- контекст текущего экрана ---------- */
  V.screenCtx = function () {
    const h = location.hash || '#/', S = (P().keeper || {}).screens || {};
    let key = 'other', extra = '';
    const id = (h.split('/')[2] || '').split('?')[0], n = id && V.node ? V.node(id) : null;
    if (h === '#/' || h === '') key = 'home';
    else if (/^#\/f\//.test(h)) { key = 'folder'; if (n) extra = '«' + n.title + '», вложено: ' + V.kids(id).length; }
    else if (/^#\/c\//.test(h) || /^#\/e\//.test(h)) {
      key = /^#\/e\//.test(h) ? 'edit' : 'card';
      if (n) {
        const f = n.fields || {}, tpl = V.TPL[n.tpl] || { fields: [] }, empty = [], full = [];
        const chk = (name, ok) => (ok ? full : empty).push(name);
        chk('краткое описание', !!(n.desc && n.desc.trim())); chk('текст статьи', !!(n.body && n.body.trim())); chk('теги и связи', !!(n.tags && n.tags.length)); chk('мини-термин', !!n.term);
        tpl.fields.forEach(fd => { if (fd[2] === 'text' || fd[2] === 'area') chk(fd[1], !!(f[fd[0]] && String(f[fd[0]]).trim())); });
        extra = 'карточка «' + n.title + '» (' + (tpl.name || '') + (n.draft ? ', черновик' : '') + '). Заполнено: ' + (full.join(', ') || 'ничего') + '. Пусто: ' + (empty.join(', ') || 'всё заполнено');
      }
    } else if (/^#\/newrec/.test(h)) key = 'newrec';
    else if (/^#\/master/.test(h)) key = 'master';
    else if (/^#\/map/.test(h)) key = 'map';
    else if (/^#\/dict/.test(h)) key = 'dict';
    const label = ((S[key] || S.other || {}).label) || 'Экран';
    const btns = []; $$('#view button, #view .btn, #tabs button, #tabs a').forEach(b => { if (b.closest('.velma-help-btn') || b.classList.contains('velma-help-btn') || !b.offsetParent) return; const t = (b.textContent || '').replace(/\s+/g, ' ').replace(/\?$/, '').trim(); if (t && t.length < 40 && !btns.includes(t)) btns.push(t); });
    const text = ('Экран: ' + label + (extra ? ' — ' + extra : '') + '. Кнопки на экране: ' + btns.slice(0, 16).join(' | ')).slice(0, 1200);
    return { key, label, extra, text };
  };
  V.kaiPersona = function () {
    const k = P().keeper || {}, sc = V.screenCtx();
    return [k.persona || '', (k.rules || {})[KAI().mode] || '', (k.mentor || '').replace('{screen}', sc.label + (sc.extra ? ' — ' + sc.extra : ''))].filter(Boolean).join('\n').slice(0, 3400);
  };

  /* ---------- сохранение беседы и архив ---------- */
  const KS = 'velma.kai', KA = 'velma.kai.arch', KP = 'velma.kai.pend';
  V.kaiSave = function () { const K = KAI(); if (!K) return; LSs(KS, { hist: K.hist.slice(-80), mode: K.mode, at: K.hist.length ? Date.now() : 0 }); };
  function loadChat() {
    const s = LSg(KS, null), K = KAI(); if (!s || !K || K.hist.length) return;
    K.hist = s.hist || []; K.mode = s.mode || 'strict'; K._at = s.at || 0;
  }
  const meaningful = () => KAI().hist.some(h => h.role === 'me' && h.text);
  function snapshotChat() {
    const K = KAI(), hist = K.hist.filter(h => h.text || h.cards).slice(-80).map(h => h.cards ? { role: 'ai', text: '[подборка карточек: ' + h.cards.map(c => c.title).join(', ') + ']' } : { role: h.role, text: String(h.text).slice(0, 1800) });
    const me = hist.find(h => h.role === 'me'), ai = hist.slice().reverse().find(h => h.role === 'ai');
    const theme = me ? me.text.replace(/\s+/g, ' ').slice(0, 60) : 'Беседа';
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: new Date().toISOString(), theme, summary: ((me ? 'Вопрос: ' + me.text.slice(0, 160) : '') + (ai ? ' · Итог: ' + ai.text.replace(/\s+/g, ' ').slice(0, 260) : '')).slice(0, 560), hist };
  }
  function archiveNow() {
    if (!meaningful()) return false;
    const c = snapshotChat(), a = LSg(KA, []); a.unshift(c); LSs(KA, a.slice(0, 40));
    const p = LSg(KP, []); p.push(c.id); LSs(KP, p);
    KAI().hist = []; V.kaiSave(); flush(); return c;
  }
  let flushing = false;
  async function flush() {
    if (flushing) return; const p = LSg(KP, []); if (!p.length) return; const br = V.bridge && V.bridge(); if (!br) return;
    flushing = true;
    try {
      for (const id of p.slice()) {
        const c = LSg(KA, []).find(x => x.id === id); if (!c) { LSs(KP, LSg(KP, []).filter(x => x !== id)); continue; }
        await sleep(2600);
        const r = await fetch(br.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ master: br.key, action: 'chatArchivePut', chat: c }) });
        const d = await r.json();
        if (d && d.ok) LSs(KP, LSg(KP, []).filter(x => x !== id)); else { if (d && d.error === 'need_auth') V.toast('Для архива бесед шлюзу нужно разрешить доступ к Google Диску (кнопка в ИИ-Хранителе)'); break; }
      }
    } catch (e) { /* нет связи — повторим позже */ } finally { flushing = false; }
  }
  window.addEventListener('online', () => setTimeout(flush, 1500));
  function idleCheck() {
    const K = KAI(), days = ((P().keeper || {}).idle_days) || 7;
    if (K && K.hist.length && K._at && Date.now() - K._at > days * 864e5 && meaningful()) { archiveNow(); V.toast('Старая беседа убрана в архив (больше ' + days + ' дней тишины)'); }
    else if (K && K.hist.length && !meaningful()) { K.hist = []; V.kaiSave(); }
  }
  V.A.kaiarch = () => {
    if (!meaningful()) return V.toast('Беседа пуста — архивировать нечего');
    V.sheet('<h3>📦 Убрать беседу</h3><p class="muted small">В архив — беседа сохранится (в памяти телефона и в Google Диске, папка «Архивы_бесед_Вельмы»), Хранитель сможет вспомнить договорённости. «Стереть» — удаляется без следа.</p><button class="btn pri" data-act="kaiarch1">📦 В архив и начать новую</button><button class="btn" data-act="kaiarch2">🗑️ Стереть полностью</button><button class="btn ghost" data-act="kaiback">Отмена</button>', 'small');
  };
  V.A.kaiarch1 = () => { archiveNow(); V.toast('Беседа в архиве'); V.A.keeper(); };
  V.A.kaiarch2 = () => { KAI().hist = []; V.kaiSave(); V.toast('Беседа стёрта'); V.A.keeper(); };
  V.A.kaiback = () => V.A.keeper();
  V.A.kaihist = async () => {
    const loc = LSg(KA, []), br = V.bridge && V.bridge();
    V.sheet('<h3>📜 Архив бесед</h3><div id="kalist"><p class="muted small">Загружаю…</p></div><button class="btn ghost" data-act="kaiback">← К Хранителю</button>');
    let all = loc.slice();
    if (br) { try { await sleep(1200); const r = await fetch(br.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ master: br.key, action: 'chatArchiveList' }) }); const d = await r.json(); if (d && d.ok) d.list.forEach(x => { if (!all.some(y => y.id === x.id)) all.push(x); }); } catch (e) { } }
    all.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const box = $('#kalist'); if (!box) return;
    box.innerHTML = all.length ? all.map(c => '<div class="mrow"><a class="mt" href="#" data-act="kaiview" data-id="' + esc(c.id) + '">📅 ' + esc(String(c.at).slice(0, 10)) + ' · ' + esc(c.theme) + '</a><small class="muted">' + esc(c.summary || '') + '</small></div>').join('') : '<p class="muted small">Пока пусто. «📦 В архив» внизу чата сохраняет беседу сюда.</p>';
  };
  V.A.kaiview = async el => {
    const id = el.dataset.id; let c = LSg(KA, []).find(x => x.id === id), br = V.bridge && V.bridge();
    if (!c && br) { try { const r = await fetch(br.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ master: br.key, action: 'chatArchiveGet', id }) }); const d = await r.json(); if (d && d.ok) c = d.chat; } catch (e) { } }
    if (!c) return V.toast('Беседа не найдена');
    V._viewChat = c;
    V.sheet('<h3>📜 ' + esc(String(c.at).slice(0, 10)) + ' · ' + esc(c.theme) + '</h3><div class="kfeed">' + c.hist.map(h => '<div class="km ' + (h.role === 'me' ? 'me' : 'ai') + '">' + esc(h.text) + '</div>').join('') + '</div><button class="btn pri" data-act="kairesume">↩️ Продолжить эту беседу</button><button class="btn ghost" data-act="kaihist">← К списку</button>');
  };
  V.A.kairesume = () => { const c = V._viewChat; if (!c) return; if (meaningful()) archiveNow(); KAI().hist = c.hist.slice(); V.kaiSave(); V.A.keeper(); };

  /* ---------- окно Хранителя: плашка экрана, быстрые кнопки, архив ---------- */
  const _keeper = V.A.keeper;
  V.A.keeper = function () {
    if (!V.isMasterMode()) return;
    idleCheck(); const sc = V.screenCtx(), k = P().keeper || {}, S = (k.screens || {})[sc.key] || (k.screens || {}).other || { quick: [] };
    _keeper.apply(this, arguments);
    const kai = $('.kai'); if (!kai) return;
    const h3 = $('h3', kai);
    h3.insertAdjacentHTML('afterend', '<div class="kscr" id="kscr">📍 ' + esc(sc.label) + (sc.extra ? ' · ' + esc(sc.extra.split('. ')[0].slice(0, 80)) : '') + '</div><div class="chips" id="kquick">' + (S.quick || []).slice(0, 3).map((q, i) => '<button type="button" class="chip" data-act="kaiq" data-s="' + esc(sc.key) + '" data-i="' + i + '">' + esc(q[0]) + '</button>').join('') + '</div>');
    const bar = $$('.kbar', kai).pop(); if (bar) bar.innerHTML = '<button class="btn s" data-act="kaiarch">📦 В архив</button><button class="btn s" data-act="kaihist">📜 Архив бесед</button>' + V.renderHelpBtn('h_kai_archive');
    const f = $('#kfeed'); if (f && !KAI().hist.length) V.kfeed();
    if (V.helpify) V.helpify(); setTimeout(flush, 800);
  };
  V.A.kaiq = el => {
    const S = ((P().keeper || {}).screens || {})[el.dataset.s] || {}, q = (S.quick || [])[+el.dataset.i]; if (!q) return;
    $('#kq').value = q[1]; if (/[:]\s*$/.test(q[1])) $('#kq').focus(); else V.A.kaisend();
  };

  /* ---------- плавающая кнопка «Назад к ИИ-Хранителю» ---------- */
  const _kd = V.A.kaidraft;
  V.A.kaidraft = function (el) { try { sessionStorage.setItem('velma.kback', '1'); } catch (e) { } _kd.apply(this, arguments); setTimeout(kback, 150); };
  function kback() {
    let f = '0'; try { f = sessionStorage.getItem('velma.kback') || '0'; } catch (e) { }
    let b = $('#kbackBtn'); const onForm = /^#\/(e|newrec)/.test(location.hash || '');
    if (f === '1' && onForm && V.isMasterMode()) { if (!b) { b = document.createElement('button'); b.id = 'kbackBtn'; b.className = 'kbackbtn'; b.dataset.act = 'kaigoback'; b.textContent = '🪶 Назад к ИИ-Хранителю'; document.body.appendChild(b); } }
    else { if (b) b.remove(); if (f === '1' && !onForm) { try { sessionStorage.removeItem('velma.kback'); } catch (e) { } } }
  }
  V.A.kaigoback = () => { try { sessionStorage.removeItem('velma.kback'); } catch (e) { } const b = $('#kbackBtn'); if (b) b.remove(); V.A.keeper(); };
  window.addEventListener('hashchange', () => setTimeout(kback, 200));

  /* ---------- ИИ-Помощник редактора ---------- */
  function glossary() {
    const out = []; Object.values((V.DB && V.DB.nodes) || {}).forEach(n => { if (n.kind === 'card' || n.kind === 'folder') { out.push(n.title); (n.alias || []).forEach(a => out.push(a)); if (n.term) out.push(String(n.term).split(/[—-]/)[0].trim()); } });
    return Array.from(new Set(out.filter(Boolean))).join(', ').slice(0, 4800);
  }
  async function aiCall(br, payload, only) {
    await sleep(2600);
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), only === 'main' ? 30000 : 90000);
    try {
      const r = await fetch(br.url, { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ master: br.key, only }, payload)) });
      const d = await r.json(); if (d && d.error === 'need_auth') return { fail: true, needAuth: true, url: d.auth_url || br.url, debug: d.debug_error || '' };
      return d && d.ok && d.text ? d : { fail: true, debug: (d && (d.debug_error || d.error)) || '' };
    } catch (e) { return { fail: true, debug: e && e.name === 'AbortError' ? 'нет ответа за ' + (only === 'main' ? 30 : 90) + ' сек' : 'нет связи со Шлюзом' }; } finally { clearTimeout(tm); }
  }
  let AH = null;
  V.A.aihelp = el => {
    if (!V.isMasterMode()) return;
    const tid = el.dataset.t, f = tid ? $('#' + tid) : null, modes = ((P().editor || {}).modes) || [];
    AH = { tid, orig: f ? f.value : '', mode: tid === 'e_desc' ? 'short' : 'check', res: '' };
    if (!f && el.dataset.t === '') AH.orig = '';
    V.sheet('<div class="aih"><h3>✨ ИИ-Помощник редактора' + V.renderHelpBtn('h_aihelper') + '</h3><p class="muted small">Выдуманные слова Вельмы я не правлю. Ничего не заменится без вашего согласия.</p><div class="chips" id="ah_modes">' + modes.map(m => '<button type="button" class="chip' + (m[0] === AH.mode ? ' on' : '') + '" data-act="aimode" data-m="' + m[0] + '" title="' + esc(m[2]) + '">' + esc(m[1]) + '</button>').join('') + '</div><input id="ah_req" placeholder="Например: сделай текст более таинственным" style="display:none"><label>Было</label><textarea id="ah_old" rows="4"' + (tid ? ' readonly' : '') + '>' + esc(AH.orig) + '</textarea><button class="btn pri" data-act="airun">▶ Запустить</button><div id="ah_st" class="muted small"></div><label>Стало (можно править)</label><textarea id="ah_new" rows="5" placeholder="Здесь появится результат"></textarea><div class="tools"><button class="btn pri" data-act="aiaccept">✅ Принять и сохранить</button><button class="btn" data-act="aikeep">✏️ Оставить свой вариант</button><button class="btn" data-act="airun" data-again="1">🔄 Переписать иначе</button></div></div>');
    if (V.helpify) V.helpify();
  };
  V.A.aimode = el => { AH.mode = el.dataset.m; $$('#ah_modes .chip').forEach(c => c.classList.toggle('on', c.dataset.m === AH.mode)); const r = $('#ah_req'); r.style.display = AH.mode === 'free' ? '' : 'none'; };
  V.A.airun = el => {
    if (!AH) return; const old = $('#ah_old'); AH.orig = old.value; if (!AH.orig.trim() && AH.mode !== 'free') return V.toast('Нет текста для работы');
    V.needBridge(async br => {
      const st = $('#ah_st'); if (st) st.textContent = 'Думаю…';
      const again = el && el.dataset && el.dataset.again, req = ($('#ah_req') || {}).value || '';
      const base = { action: 'editorAI', emode: AH.mode, text: AH.orig || req, request: (again ? 'Перепиши иначе, другими словами, чем прошлый вариант. ' : '') + req, glossary: glossary(), persona: ((P().editor || {}).persona) || '' };
      let d = await aiCall(br, base, 'main');
      if (d.fail && !d.needAuth) d = await aiCall(br, base, 'backup');
      const st2 = $('#ah_st'); if (!st2) return;
      if (d.needAuth) { st2.innerHTML = 'Шлюзу нужно разрешение Google: <a href="' + esc(d.url) + '" target="_blank" rel="noopener">🔓 Разрешить доступ</a>, затем снова «Запустить».'; return; }
      if (d.fail) { st2.textContent = 'ИИ сейчас не ответил.' + (d.debug ? ' Диагностика: ' + d.debug : ''); return; }
      $('#ah_new').value = d.text; st2.textContent = d.note || 'Готово. Сравните «Было» и «Стало».';
    });
  };
  V.A.aikeep = () => { V.sheetClose(); V.toast('Оставлен ваш вариант'); };
  V.A.aiaccept = () => {
    const nv = ($('#ah_new') || {}).value; if (!nv || !nv.trim()) return V.toast('Сначала получите результат');
    if (V.snapshot) V.snapshot('перед заменой текста ИИ-Помощником');
    V.sheetClose();
    const tid = AH.tid;
    if (!tid) { V.newDraftFromText(nv); return; }
    const f = $('#' + tid); if (!f) return;
    f.value = nv;
    if (/^#\/e\//.test(location.hash) && V.A.esave) { V.A.esave(); V.toast('Принято и сохранено'); } else V.toast('Текст подставлен — не забудьте сохранить запись');
  };

  /* ---------- палитра эмодзи ---------- */
  function emojiize(root) {
    ['e_icon', 'ff_i'].forEach(id => { const i = $('#' + id, root); if (!i || i.dataset.emo) return; i.dataset.emo = '1'; i.removeAttribute('maxlength'); i.insertAdjacentHTML('afterend', '<button type="button" class="emobtn" data-act="emopick" data-t="' + id + '" aria-label="Палитра значков">🎨</button>' + V.renderHelpBtn('h_emoji')); });
  }
  V.A.emopick = el => {
    const old = $('#emopanel'); if (old) { old.remove(); return; }
    const gs = (V.D.emojis || {}).groups || [], inp = $('#' + el.dataset.t); if (!inp) return;
    const pn = document.createElement('div'); pn.id = 'emopanel'; pn.dataset.t = el.dataset.t;
    pn.innerHTML = '<div class="eg">' + gs.map((g, i) => '<button type="button" class="chip' + (i ? '' : ' on') + '" data-act="emogrp" data-i="' + i + '">' + esc(g.name) + '</button>').join('') + '</div><div class="ei" id="emoitems"></div><small class="muted">Можно вписать любой свой эмодзи вручную.</small>';
    (el.closest('.row') || el.parentNode).insertAdjacentElement('afterend', pn); fillEmo(0);
  };
  function fillEmo(i) { const g = (((V.D.emojis || {}).groups) || [])[i]; const b = $('#emoitems'); if (b && g) b.innerHTML = g.items.map(e => '<button type="button" data-act="emoset" data-e="' + e + '">' + e + '</button>').join(''); }
  V.A.emogrp = el => { $$('#emopanel .eg .chip').forEach(c => c.classList.toggle('on', c === el)); fillEmo(+el.dataset.i); };
  V.A.emoset = el => { const pn = $('#emopanel'), inp = pn && $('#' + pn.dataset.t); if (inp) { inp.value = el.dataset.e; inp.dispatchEvent(new Event('input', { bubbles: true })); } if (pn) pn.remove(); };

  /* ---------- «Например: …» ---------- */
  let PH = {};
  const PMAP = { e_title: 'title', e_desc: 'desc', e_alias: 'alias', e_tags: 'tags', e_term: 'term', e_body: 'body', e_tabu: 'tabu', e_fl: 'face_l', e_fd: 'face_d', e_fn: 'face_n', ff_t: 'folder', ff_d: 'desc', r_title: 'rec_title', r_body: 'body', r_tags: 'tags' };
  function phApply(root) {
    const set = (el, key, id) => { if (!el || el.value || !key) return; const k = id || key; if (!PH[k]) PH[k] = V.exs(key); if (PH[k]) el.placeholder = 'Например: ' + PH[k]; };
    Object.keys(PMAP).forEach(id => { const el = $('#' + id, root); set(el, PMAP[id], id); });
    $$('[id^="e_f_"]', root).forEach(el => { const k = el.id.slice(4); set(el, k, el.id); });
    $$('.exrow', root).forEach((r, i) => { set($('.ek', r), 'extra_k', 'ek' + i); set($('.ev', r), 'extra_v', 'ev' + i); });
  }
  V.phReset = () => { PH = {}; };

  /* ---------- наблюдатель: эмодзи + «Например» после каждой перерисовки ---------- */
  let tm = null;
  function tick() { tm = null; emojiize(document); phApply(document); kback(); }
  new MutationObserver(() => { if (!tm) tm = setTimeout(tick, 60); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => { V.phReset(); setTimeout(tick, 120); });
  { const _sh = V.sheet; V.sheet = function () { V.phReset(); const r = _sh.apply(this, arguments); setTimeout(tick, 30); return r; }; }

  /* ---------- кнопки «✨ ИИ-Помощник» в редакторе, новой записи и Мастерской ---------- */
  function aibtns() {
    if (!V.isMasterMode()) return;
    [['e_body', 'e_body'], ['e_desc', 'e_desc'], ['r_body', 'r_body']].forEach(p => { const t = $('#' + p[0]); if (t && !t.dataset.ai) { t.dataset.ai = '1'; t.insertAdjacentHTML('afterend', '<button type="button" class="btn s aibtn" data-act="aihelp" data-t="' + p[1] + '">✨ ИИ-Помощник</button>'); } });
    if (/^#\/master/.test(location.hash) && !$('#aiMasterBtn')) { const v = $('#view'); if (v) v.insertAdjacentHTML('afterbegin', '<div class="tools"><button id="aiMasterBtn" class="btn" data-act="aihelp" data-t="">✨ ИИ-Помощник редактора</button></div>'); }
  }
  new MutationObserver(() => setTimeout(aibtns, 80)).observe(document.body, { childList: true, subtree: true });

  loadChat(); setTimeout(() => { if (V.isMasterMode && V.isMasterMode()) { idleCheck(); } flush(); }, 1500);
})(window.V);
