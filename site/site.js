// Wordfront Courses: explanation language, recordings, answer checking and the review schedule.
// Progress lives in this browser's localStorage and nowhere else.
(function () {
  'use strict';
  var html = document.documentElement;
  // If the browser refuses storage, keep going in memory for this page and say so.
  var memory = {}, saved = true;
  var store = {
    get: function (k) { if (k in memory) return memory[k]; try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); delete memory[k]; } catch (e) { memory[k] = v; saved = false; } },
  };

  // ----- explanation language -----
  // Each language is its own page. Choosing one remembers it; a page in another language only offers the way
  // there, and never sends a reader (or a search engine) away on its own.
  var ui = html.lang;
  document.querySelectorAll('.langs a, .offer a').forEach(function (a) {
    a.addEventListener('click', function () { store.set('wfc.ui', a.lang); });
  });
  var want = store.get('wfc.ui');
  if (!want) {
    var spoken = (navigator.language || 'en').toLowerCase();
    want = spoken.indexOf('zh') === 0 ? 'zh-CN' : spoken.slice(0, 2);
  }
  var offer = Array.prototype.filter.call(document.querySelectorAll('.offer a'), function (a) { return a.lang === want; })[0];
  if (offer) { offer.hidden = false; offer.parentNode.hidden = false; }

  // ----- recordings: one player for the whole page -----
  var player = new Audio(), playing = null;
  function stop() { if (playing) { playing.classList.remove('on'); playing.setAttribute('aria-pressed', 'false'); } playing = null; }
  player.addEventListener('ended', stop);
  player.addEventListener('error', stop);
  document.addEventListener('click', function (event) {
    var button = event.target.closest('.play');
    if (!button) return;
    if (playing === button && !player.paused) { player.pause(); stop(); return; }
    stop();
    player.src = button.getAttribute('data-src');
    playing = button;
    button.classList.add('on');
    button.setAttribute('aria-pressed', 'true');
    player.play().catch(stop);
  });

  // ----- answer checking -----
  // Case, curly quotes, commas and end punctuation should not make a right answer wrong. Accents still count.
  function plain(text) {
    return text.normalize('NFC').toLowerCase().replace(/[’‘`´\u02bc]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/[,;]/g, ' ').replace(/[\s\u00a0]+/g, ' ')
      .replace(/^[\s¿¡«"']+|[\s.!?;:,»"']+$/g, '').trim();
  }
  document.addEventListener('submit', function (event) {
    var form = event.target.closest('form.q');
    if (!form) return;
    event.preventDefault();
    var given = plain(form.elements.a.value);
    if (!given) { form.elements.a.focus(); return; }
    var right = JSON.parse(form.getAttribute('data-answers')).some(function (a) { return plain(a) === given; });
    form.classList.toggle('is-right', right);
    form.classList.add('answered');
  });
  document.addEventListener('input', function (event) {
    var form = event.target.closest('form.q');
    if (form) form.classList.remove('answered', 'is-right');
  });

  // ----- the review schedule -----
  var GAPS = [1, 3, 7, 14, 30];
  var KEY = 'wfc.progress.v1';
  function load() {
    var p; try { p = JSON.parse(store.get(KEY)); } catch (e) { p = null; }
    if (!p || typeof p !== 'object') return {};
    Object.keys(p).forEach(function (id) { if (!p[id] || typeof p[id].d !== 'string' || !Array.isArray(p[id].r)) delete p[id]; });
    return p;
  }
  function save(p) { store.set(KEY, JSON.stringify(p)); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function day(text) { var p = text.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function nextDue(entry) {
    if (!entry || entry.r.length >= GAPS.length) return null;
    // The gaps count from the day the lesson was done. A late review never makes the next one due the same day.
    var due = day(entry.d);
    due.setDate(due.getDate() + GAPS[entry.r.length]);
    if (entry.r.length) {
      var after = day(entry.r[entry.r.length - 1]);
      after.setDate(after.getDate() + 1);
      if (after > due) due = after;
    }
    return iso(due);
  }
  function stateOf(entry, today) {
    if (!entry) return 'new';
    var due = nextDue(entry);
    return !due ? 'learned' : due <= today ? 'due' : 'done';
  }

  var article = document.querySelector('article[data-lesson]');
  function paintDate() {
    var time = document.getElementById('next-date');
    if (!time || !article) return;
    var due = nextDue(load()[article.getAttribute('data-lesson')]);
    time.textContent = due ? day(due).toLocaleDateString(ui, {weekday: 'long', day: 'numeric', month: 'long'}) : '';
    if (due) time.setAttribute('datetime', due);
  }
  function paint() {
    var progress = load(), today = iso(new Date());
    document.querySelectorAll('[data-id]').forEach(function (el) {
      var st = stateOf(progress[el.getAttribute('data-id')], today);
      el.classList.toggle('done', st !== 'new');
      el.classList.toggle('due', st === 'due');
    });
    if (article) { article.setAttribute('data-state', stateOf(progress[article.getAttribute('data-lesson')], today)); paintDate(); }
    var panel = document.getElementById('today');
    if (!panel) return;
    var cells = Array.prototype.slice.call(document.querySelectorAll('.level .cell'));
    var fresh = cells.filter(function (c) { return !c.classList.contains('done'); })[0];
    var due = cells.filter(function (c) { return c.classList.contains('due'); });
    function fill(list, items) { list.textContent = ''; items.forEach(function (c) { list.appendChild(c.cloneNode(true)); }); }
    fill(document.getElementById('next-new'), fresh ? [fresh] : []);
    fill(document.getElementById('due'), due);
    document.getElementById('all-done').hidden = Boolean(fresh);
    document.getElementById('none-due').hidden = due.length > 0;
    document.getElementById('done-n').textContent = cells.filter(function (c) { return c.classList.contains('done'); }).length;
  }

  var mark = document.getElementById('mark'), undo = document.getElementById('undo');
  if (article && mark) {
    var id = article.getAttribute('data-lesson');
    mark.addEventListener('click', function () {
      var progress = load(), today = iso(new Date()), entry = progress[id];
      if (!entry) progress[id] = {d: today, r: []};
      else if (stateOf(entry, today) === 'due') entry.r.push(today);
      save(progress); paint();
      document.getElementById('not-saved').hidden = saved;
      document.getElementById('status').focus();
    });
    undo.addEventListener('click', function () {
      var progress = load(), entry = progress[id];
      if (!entry) return;
      if (entry.r.length) entry.r.pop(); else delete progress[id];
      save(progress); paint();
    });
  }
  paint();
})();
