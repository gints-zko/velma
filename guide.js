/* Вельма v1.1.0 — «Путеводитель читателя» (уровень 1) и «Руководство автора» (внутри Мастерской). */
(function (V) {
  'use strict';
  const GH = k => ((V.D.help || {}).guide || {})[k] || '<h3>Справка</h3><p>Тексты справки временно недоступны (data/help_texts.json не загрузился).</p>';
  V.A.help = () => V.sheet(GH('reader'));
  V.A.preview = () => { V.preview = true; V.go('#/'); const b = document.getElementById('pvbar'); b.className = 'on'; b.innerHTML = '👁 Режим «глазами читателя» — черновиков не видно <button data-act="pvoff">Выйти</button>'; };
  V.A.pvoff = () => { V.preview = false; document.getElementById('pvbar').className = ''; V.go('#/master'); };
  V.A.authorguide = () => V.sheet(GH('author'));
})(window.V);
