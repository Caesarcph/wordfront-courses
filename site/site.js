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

  // ----- counting -----
  // At wordfront.ca only: one is added to a daily total for this page's language and the kind of site the reader came
  // from. Nothing is stored here, nothing identifies anybody, and a browser that asks not to be tracked is not counted.
  if (location.hostname === 'wordfront.ca' && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl
    && !navigator.webdriver) (function () { // nor are browsers driven by a program, our own checks among them
    var known = ['google', 'bing', 'youtube', 'tiktok', 'xiaohongshu', 'bilibili', 'reddit', 'instagram', 'facebook', 'discord'];
    var from = 'direct';
    try {
      var host = document.referrer ? new URL(document.referrer).hostname : '';
      if (host === 'wordfront.ca') from = 'direct';
      else if (host === 'mp.weixin.qq.com') from = 'wechat';
      else if (host) from = known.filter(function (k) { return new RegExp('(^|\\.)' + k + '\\.[a-z.]{2,6}$').test(host); })[0] || 'other';
    } catch (e) { from = 'other'; }
    function count(event) {
      fetch('/api/metrics', {method: 'POST', keepalive: true, credentials: 'omit', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({event: event, source: from, cohort: new Date().toISOString().slice(0, 10)})}).catch(function () { /* counting never matters to the reader */ });
    }
    count('learn-' + html.lang);
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[href]');
      if (link && /utm_source=courses/.test(link.href)) count('learngame');
    });
  })();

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
  // Nor should another way of writing the same thing: 8:15, 8h15 or 8.15; 5\u20ac or \u20ac5; ss for the German sharp s.
  function plain(text, lang) {
    var t = text.normalize('NFC').toLowerCase().replace(/[’‘`´\u02bc]/g, "'").replace(/[\u2010-\u2015]/g, '-')
      .replace(/(\d)\s*[:.h]\s*(\d{2})(?!\d)/g, '$1 $2').replace(/([\u20ac$\u00a3])\s*(\d+(?:[.,:]\d+)?)/g, '$2 $1').replace(/(\d)(?=[a-z\u20ac$\u00a3])/g, '$1 ')
      .replace(/[,;]/g, ' ').replace(/[\s\u00a0]+/g, ' ').replace(/^[\s¿¡«"']+|[\s.!?;:,»"']+$/g, '').trim();
    return lang === 'de' ? t.replace(/\u00df/g, 'ss') : t;
  }
  document.addEventListener('submit', function (event) {
    var form = event.target.closest('form.q');
    if (!form) return;
    event.preventDefault();
    var given = plain(form.elements.a.value, form.elements.a.lang);
    if (!given) { form.elements.a.focus(); return; }
    // A gap is answered by the missing words or by the whole sentence. The hint in brackets after it is not part of it.
    var line = form.querySelector('.stem .tl'), stem = line ? line.textContent.replace(/\s*\([^()_]*\)\s*$/, '') : '';
    var right = JSON.parse(form.getAttribute('data-answers')).some(function (a) {
      return [a].concat(stem.indexOf('___') < 0 ? [] : [stem.replace('___', function () { return a; })]).some(function (said) { return plain(said, form.elements.a.lang) === given; });
    });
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
  function onDate(due) { return day(due).toLocaleDateString(ui, {weekday: 'long', day: 'numeric', month: 'long'}); }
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
    time.textContent = due ? onDate(due) : '';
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
    document.getElementById('start-review').hidden = !due.length;
    document.getElementById('done-n').textContent = cells.filter(function (c) { return c.classList.contains('done'); }).length;
  }

  var mark = document.getElementById('mark'), undo = document.getElementById('undo');
  if (article && mark) {
    var id = article.getAttribute('data-lesson');
    mark.addEventListener('click', function () {
      var progress = load(), today = iso(new Date()), entry = progress[id];
      if (!entry) progress[id] = {d: today, r: []};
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

  // ----- reviewing with questions -----
  // A lesson that is due counts as reviewed only after a pass: reading it again is easy to mistake for knowing it.
  var quiz = document.getElementById('quiz');
  if (quiz) (function () {
    var get = function (name) { return document.getElementById('quiz-' + name); };
    var form = get('form'), box = form.elements.a, course = quiz.getAttribute('data-lang');
    var waiting, current, questions, at, right;
    var ending = /\.html$/.test(get('again').getAttribute('href')) ? '.html' : '';   // addresses at wordfront.ca have none
    function mix(list) { for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } return list; }
    function dueNow() {
      var progress = load(), today = iso(new Date());
      return Object.keys(progress).filter(function (id) { return id.indexOf(course + '/') === 0 && stateOf(progress[id], today) === 'due'; })
        .sort(function (a, b) { return nextDue(progress[a]) < nextDue(progress[b]) ? -1 : 1; });
    }
    function show(part) { ['none', 'broken', 'run', 'end'].forEach(function (n) { get(n).hidden = n !== part; }); }
    function open() {
      var id = waiting.shift();
      if (!id) { show('none'); return; }
      fetch(quiz.getAttribute('data-questions') + id.slice(3) + '.json').then(function (r) { if (r.status === 404) return null; if (!r.ok) throw r; return r.json(); }).then(function (lesson) {
        // A loaded file, or an old one, may name a lesson that does not exist: leave it out and go on.
        if (!lesson || !lesson.words || !lesson.words.length || !/^[ab][12]\/[a-z0-9-]+$/.test(lesson.page)) { open(); return; }
        try { begin(lesson); } catch (e) { open(); }   // a damaged lesson must not hold up the others
      }).catch(function () { waiting.unshift(id); show('broken'); get('retry').focus(); });
    }
    function begin(lesson) {
      current = lesson; at = 0; right = 0;
      // Each word is asked once, by ear or in its sentence; the lesson's own gaps make up the rest.
      var words = mix(lesson.words.slice()).map(function (w, i) {
        return i % 2 ? {ask: 'gap', stem: w.gap, hint: w.meaning[ui], answers: [w.focus]} : {ask: 'listen', audio: w.audio, hint: w.gloss[ui], answers: w.answers};
      });
      var fill = mix(lesson.fill.map(function (q) { return {ask: 'fill', stem: q.stem, hint: '', answers: q.answers}; }));
      questions = mix(words.slice(0, 7).concat(fill).slice(0, 10));
      get('lesson').textContent = lesson.title[ui];
      get('again').setAttribute('href', lesson.page + ending);
      show('run'); put(); get('lesson').focus();
    }
    function put() {
      var q = questions[at];
      form.setAttribute('data-ask', q.ask); form.setAttribute('data-answers', JSON.stringify(q.answers));
      form.classList.remove('answered', 'is-right');
      get('count').textContent = (at + 1) + ' / ' + questions.length;
      get('hint').textContent = q.hint; get('stem').lastElementChild.textContent = q.stem || '';
      get('answer').textContent = q.answers[0];
      var button = form.querySelector('.play');
      if (q.audio) button.setAttribute('data-src', quiz.getAttribute('data-audio') + q.audio); else button.removeAttribute('data-src');
      box.value = ''; box.readOnly = false; get('next').hidden = true;
    }
    // The shared answer check above has already marked the form by the time this runs.
    form.addEventListener('submit', function (event) {
      if (box.readOnly) { event.preventDefault(); event.stopPropagation(); get('next').click(); return; }
      setTimeout(function () {
        if (!form.classList.contains('answered') || box.readOnly) return;
        if (form.classList.contains('is-right')) right++;
        box.readOnly = true; get('next').hidden = false;   // the focus stays, so that a screen reader finishes the verdict; Enter goes on
      });
    });
    get('next').addEventListener('click', function () {
      if (++at < questions.length) { put(); box.focus(); return; }
      var progress = load(), today = iso(new Date()), entry = progress[current.id], got = 'fail';
      if (right >= Math.ceil(questions.length * 0.8)) {
        got = 'early';
        if (stateOf(entry, today) === 'due') {
          entry.r.push(today); save(progress);
          var due = nextDue(entry); got = due ? 'pass' : 'last';
          if (due) { get('date').textContent = onDate(due); get('date').setAttribute('datetime', due); }
        }
      }
      get('score').textContent = right + ' / ' + questions.length;
      get('end').setAttribute('data-got', got); get('more').hidden = !waiting.length;
      show('end'); get('end').focus();
    });
    get('more').addEventListener('click', open);
    get('retry').addEventListener('click', open);
    var asked = new URLSearchParams(location.search).get('lesson');
    waiting = dueNow();
    if (asked && /^[ab][12]\/[a-z_0-9]+$/.test(asked)) { asked = course + '/' + asked; waiting = [asked].concat(waiting.filter(function (id) { return id !== asked; })); }
    open();
  })();

  // ----- a copy of the progress -----
  var keep = document.getElementById('backup-save');
  if (keep) {
    keep.addEventListener('click', function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({site: 'wordfront-courses', version: 1, progress: load()}, null, 1)], {type: 'application/json'}));
      a.download = 'wordfront-courses-' + iso(new Date()) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    });
    document.getElementById('backup-load').addEventListener('change', function () {
      var input = this, file = input.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var copy = JSON.parse(text), mine = load(), real = /^\d{4}-\d\d-\d\d$/, ok = false;
        if (copy && copy.site === 'wordfront-courses' && copy.progress && typeof copy.progress === 'object') {
          ok = true;
          Object.keys(copy.progress).forEach(function (id) {
            var e = copy.progress[id];
            if (!/^(fr|en|es|de)\/(a1|a2|b1)\/[a-z_0-9]+$/.test(id) || !e || !real.test(e.d) || !Array.isArray(e.r) || e.r.length > GAPS.length || !e.r.every(function (x) { return real.test(x); })) return;
            if (!mine[id] || e.r.length > mine[id].r.length) mine[id] = {d: e.d, r: e.r.slice()};
          });
          save(mine); paint();
        }
        return ok;
      }).catch(function () { return false; }).then(function (ok) {
        document.querySelectorAll('[data-said]').forEach(function (s) { s.hidden = s.getAttribute('data-said') !== (ok ? 'done' : 'bad'); });
        input.value = '';
      });
    });
  }
})();
