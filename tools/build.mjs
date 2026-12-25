// Builds everything a reader sees from data/: the website, the Markdown lessons in courses/ and the Anki word
// lists. Needs Node 20 or later and nothing else. The website is written twice from the same pages:
//   docs/        the mirror on GitHub Pages, complete with its recordings;
//   dist/learn/  the site at wordfront.ca/learn, where addresses have no .html and the recordings are the game's own.
// Both name wordfront.ca/learn as the address of every page, so that a search engine counts them as one site.
//   node tools/build.mjs
import {mkdir, writeFile, readFile, readdir, rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {UI, UI_NAMES, COURSES, POS, GENDER, T, METHOD, META} from './strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'tools/site.config.json'), 'utf8'));
const LEVELS = ['a1', 'a2', 'b1'];
const ORDER = ['fr', 'en', 'es', 'de'];
const out = (...p) => path.join(root, 'docs', ...p);
const main = (...p) => path.join(root, 'dist/learn', ...p);
// A page's public address: no index.html, no .html.
const tidy = at => at.replace(/(^|\/)index\.html(?=$|[?#])/, '$1').replace(/\.html(?=$|[?#])/, '');
const forMain = html => html
  .replace(/ (href|data-href)="(?!https?:|mailto:|#)([^"]*)"/g, (_, name, href) => ` ${name}="${tidy(href).replace(/^(?=#|$)/, './')}"`)
  .replace(/ (data-src|data-audio)="[./]*audio\//g, ' $1="/assets/runtime/audio/speech/');

const data = {};
for (const c of ORDER) {
  data[c] = {};
  for (const v of LEVELS) data[c][v] = JSON.parse(await readFile(path.join(root, 'data', c, `${v}.json`), 'utf8')).lessons;
}

// ---------- small helpers ----------
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = l => String(l.position).padStart(2, '0') + '-' + l.id.replace(/_/g, '-');
const key = (c, v, l) => `${c}/${v}/${l.id}`;
// Every page is written once per explanation language, each at its own address, so that a search engine and a
// shared link see one language. English sits at the root; the others under from-zh/, from-fr/ and so on, because
// fr/, es/ and de/ are already the courses. `L` is the language being written.
const DIR = {en: '', 'zh-CN': 'from-zh/', fr: 'from-fr/', es: 'from-es/', de: 'from-de/'};
let L = 'en';
const ml = (o, fill) => esc(fill ? o[L].replace('%n', fill) : o[L]);
// `r` leads to the home page in this language; recordings, styles and downloads are shared, one level above it.
const shared = r => (DIR[L] ? '../' : '') + r;
const gameUrl = () => `${config.gameUrl}${{en: '/', 'zh-CN': '/zh'}[L] ?? `/${L}`}?utm_source=courses`;
// Straight into the game with this course, and this level, already chosen. The player can still change both there.
// The level test lives on the site itself, one page for each pair of languages.
const SUFFIX = {en: '', 'zh-CN': '-zh', fr: '-fr', es: '-es', de: '-de'};
const testFor = c => `${config.gameUrl}/test${SUFFIX[L]}-${{fr: 'french', en: 'english', es: 'spanish', de: 'german'}[c]}`;
const gameFor = (c, v) => `${config.gameUrl}/apps/web/expedition?${new URLSearchParams({lang: L, course: c, ...(v ? {level: v} : {}), utm_source: 'courses'})}`;
// French sets a space before ? ! : ; and inside guillemets. Keep it from breaking across lines.
const typo = (c, t) => c === 'fr' ? t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : t;
const tl = (c, t) => `<span class="tl" lang="${c}">${esc(typo(c, t))}</span>`;
const either = (c, x) => typeof x === 'string' ? tl(c, x) : ml(x);
function marked(c, text, focus) {
  const i = focus ? text.indexOf(focus) : -1;
  if (i < 0) return tl(c, text);
  return `<span class="tl" lang="${c}">${esc(typo(c, text.slice(0, i)))}<b>${esc(typo(c, focus))}</b>${esc(typo(c, text.slice(i + focus.length)))}</span>`;
}
// Each button is named by the line it plays, so thirty of them on a page can be told apart.
const play = (r, src, c, text) => src ? `<button class="play" type="button" aria-pressed="false" data-src="${shared(r)}${esc(src)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><span class="vh">${ml(T.play)}: <span lang="${c ?? L}">${esc(text)}</span></span></button>` : '';
// Checking accepts every listed answer (8 Uhr, 8:00, um 8…); showing three is enough to learn from.
const shown = answers => answers.slice(0, 3);
const headword = w => (w.article ? w.article + (/[’']$/.test(w.article) ? '' : ' ') : '') + w.headword;

// What a page is, for a search engine: data, never run. The packager of the game reads it as JSON and refuses anything else.
const maker = {'@type': 'Organization', name: 'Wordfront', url: config.gameUrl + '/'};
const ownUrl = at => `${config.siteUrl}/${DIR[L]}${tidy(at)}`;
function told({title, description, course, level, page, at}) {
  const name = title.split(' | ')[0], basics = {'@context': 'https://schema.org', name, description, url: ownUrl(at), inLanguage: L, isAccessibleForFree: true, provider: maker};
  const trail = (...steps) => ({'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: steps.map(([text, to], i) => ({'@type': 'ListItem', position: i + 1, name: text, item: ownUrl(to)}))});
  const plain = c => COURSES[c].name[L], home = [T.bar[1][L], 'index.html'];
  if (page === 'course') return [{...basics, '@type': 'Course', about: {'@type': 'Language', name: plain(course), alternateName: course}, educationalLevel: 'A1, A2, B1', offers: {'@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'USD'}}, trail(home, [plain(course), at])];
  if (page === 'home') return [{'@context': 'https://schema.org', '@type': 'ItemList', name, itemListElement: Object.keys(COURSES).filter(c => c !== L).map((c, i) => ({'@type': 'ListItem', position: i + 1, name: plain(c), url: ownUrl(`${c}/index.html`)}))}];
  if (page === 'lesson') return [{...basics, '@type': 'LearningResource', learningResourceType: 'Lesson', educationalLevel: level.toUpperCase(), teaches: name, isPartOf: {'@type': 'Course', name: plain(course), url: ownUrl(`${course}/index.html`)}, license: config.repoUrl + '/blob/main/LICENSE.md'}, trail(home, [plain(course), `${course}/index.html`], [name, at])];
  if (page === 'words' || page === 'grammar') return [{...basics, '@type': 'LearningResource', learningResourceType: page === 'words' ? 'Vocabulary list' : 'Reference'}, trail(home, [plain(course), `${course}/index.html`], [name, at])];
  return [];
}
function shell({title, description, r, course, level, main, page, at, listed = true, report}) {
  // `at` is the page's address inside a language; the page for a missing address has none.
  const s = shared(r), here = at ?? '';
  const languages = UI.map(u => `<a href="${s}${DIR[u]}${here || 'index.html'}" lang="${u}" hreflang="${u}"${u === L ? ' aria-current="true"' : ''}>${UI_NAMES[u]}</a>`).join('');
  const url = u => `${config.siteUrl}/${DIR[u]}${tidy(here)}`;
  const head = at === undefined || !listed ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url(L)}">
${UI.map(u => `<link rel="alternate" hreflang="${u}" href="${url(u)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${url('en')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${ml(T.site)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(L)}">
<meta property="og:image" content="${config.siteUrl}/assets/share/${course ?? 'home'}-${L}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">`;
  return `<!doctype html>
<html lang="${L}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${head}
<link rel="icon" href="${s}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${s}assets/site.css">
<script>document.documentElement.className='js'</script>
${at === undefined || !listed ? '' : told({title, description, course, level, page, at}).map(data => `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`).join('\n')}
</head>
<body data-page="${page}"${course ? ` data-course="${course}"` : ''}${level ? ` data-level="${level}"` : ''}>
<a class="skip" href="#main">${ml(T.skip)}</a>
<p class="offer" id="offer" hidden>${UI.filter(u => u !== L).map(u => `<a href="${s}${DIR[u]}${here || 'index.html'}" lang="${u}" hreflang="${u}" hidden>${esc(T.offer[u])}</a>`).join('')}</p>
<header class="top">
  <a class="brand" href="${r}index.html">${ml(T.site)}</a>
  <nav aria-label="${ml(T.siteNav)}">
    <a href="${esc(course ? gameFor(course, level) : gameUrl())}">${ml(T.bar[0])}</a>
    <a href="${r}index.html" aria-current="true">${ml(T.bar[1])}</a>
    <a href="${esc(course && course !== L ? testFor(course) : config.gameUrl + '/test' + SUFFIX[L])}">${ml(T.bar[2])}</a>
    <a href="${config.gameUrl}/daily${SUFFIX[L]}">${ml(T.bar[3])}</a>
    <a href="${config.gameUrl}/apps/web/legal/pricing?lang=${L}">${ml(T.bar[4])}</a>
  </nav>
  <details class="ui-pick"><summary>${ml(T.explainIn)} <b>${UI_NAMES[L]}</b></summary><nav class="langs" aria-label="${ml(T.explainIn)}">${languages}</nav></details>
</header>
<main id="main">
${main}
</main>
<footer class="foot">
  <p>${ml(T.licence)} ${ml(T.voiceNote)}</p>
  <p><a href="${r}method.html">${ml(T.method)}</a> <a href="${esc(config.repoUrl)}/issues/new${report ?? ''}">${ml(T.report)}</a> <a href="${esc(config.repoUrl)}">${ml(T.source)}</a> <a href="${esc(config.gameUrl)}/apps/web/legal/privacy?lang=${L}">${ml(T.privacy)}</a> <a href="${esc(gameUrl())}">${ml(T.playGame)}</a></p>
</footer>
<script src="${s}assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- pages ----------
function homePage() {
  const covers = ORDER.map(c => {
    const first = data[c].a1[0];
    return `<li class="cover" data-course="${c}">
      <h2><a href="${c}/index.html" lang="${c}">${COURSES[c].endonym}</a></h2>
      <p class="cover-sub">${ml(COURSES[c].name)}</p>
      <p class="cover-line">${play('', first.sentence.audio, c, first.sentence.text)}${tl(c, first.sentence.text)}</p>
      <p class="cover-meta">${ml(T.lessons90)}</p>
    </li>`;
  }).join('\n');
  const main = `<section class="hero">
  <h1>${ml(T.homeTitle)}</h1>
  <p class="lead">${ml(T.homeLead)}</p>
</section>
<ul class="shelf" id="courses">
${covers}
</ul>
<section class="prose">
  <h2>${ml(T.whatTitle)}</h2>
  <ul class="plain">
    <li>${ml(T.what1)}</li><li>${ml(T.what2)}</li><li>${ml(T.what3)}</li><li>${ml(T.what4)}</li>
  </ul>
  <p><a href="method.html">${ml(T.method)}</a></p>
  <h2>${ml(T.freeTitle)}</h2>
  <p>${ml(T.freeBody)}</p>
  <p><a href="${esc(config.repoUrl)}/issues/new">${ml(T.report)}</a></p>
</section>`;
  return shell({...META.home[L], r: '', at: 'index.html', page: 'home', main});
}

function methodPage() {
  const body = METHOD.map(m => `<h2>${ml(m.h)}</h2>\n${m.p.map(p => `<p>${ml(p)}</p>`).join('\n')}`).join('\n');
  return shell({...META.method[L], r: '', at: 'method.html', page: 'method',
    main: `<section class="prose method"><h1>${ml(T.method)}</h1>\n${body}\n</section>`});
}

function cell(c, v, l, r) {
  return `<li class="cell${l.isReview ? ' is-review' : ''}" data-id="${key(c, v, l)}"><a href="${r}${c}/${v}/${slug(l)}.html"><span class="n">${l.position}</span><span class="t">${ml(l.title)}</span>${l.isReview ? `<span class="tag">${ml(T.review)}</span>` : ''}<span class="state"><span class="s-done">${ml(T.stateDone)}</span><span class="s-due">${ml(T.stateDue)}</span></span></a></li>`;
}

function coursePage(c) {
  let week = 0;
  const levels = LEVELS.map(v => {
    const lessons = data[c][v];
    const units = [];
    for (const l of lessons) {
      const last = units.at(-1);
      if (last && last.id === l.unit.id) last.lessons.push(l); else units.push({id: l.unit.id, title: l.unit.title, lessons: [l]});
    }
    const body = units.map(u => {
      const weeks = [];
      for (let i = 0; i < u.lessons.length; i += 5) weeks.push(u.lessons.slice(i, i + 5));
      return `<div class="unit"><h3>${ml(u.title)}</h3>
${weeks.map(w => `<div class="week"><p class="week-n">${ml(T.week, String(++week))}</p><ol class="row">${w.map(l => cell(c, v, l, '../')).join('')}</ol></div>`).join('\n')}
</div>`;
    }).join('\n');
    return `<section class="level" id="${v}"><h2>${v.toUpperCase()}</h2>\n<p class="lists"><a href="words-${v}.html">${ml(T.wordList, v.toUpperCase())}</a></p>\n${body}\n</section>`;
  }).join('\n');
  const main = `<section class="course-cover">
  <h1 lang="${c}">${COURSES[c].endonym}</h1>
  <p class="facts"><span>${ml(COURSES[c].name)}</span><span>${ml(T.lessons90)}</span><span>${ml(COURSES[c].variety)}</span></p>
  <p class="jump">${LEVELS.map(v => `<a href="#${v}">${v.toUpperCase()}</a>`).join('')}<a href="${shared('../')}downloads/anki/wordfront-${c}-${L}.tsv" class="anki">${ml(T.anki)}</a></p>
  <p class="lists"><a href="grammar.html">${ml(T.grammarList)}</a>${c === L ? '' : ` <a href="${esc(testFor(c))}">${ml(T.levelTest)}</a>`}</p>
</section>
<section class="today" id="today">
  <h2>${ml(T.today)}</h2>
  <p class="count"><b id="done-n">0</b> ${ml(T.doneCount)}</p>
  <div class="today-cols">
    <div><h3>${ml(T.todayNew)}</h3><ol class="row" id="next-new"></ol><p id="all-done" hidden>${ml(T.todayAll)}</p></div>
    <div><h3>${ml(T.todayDue)}</h3><ol class="row" id="due"></ol><p id="none-due">${ml(T.todayNone)}</p><p id="start-review" hidden><a class="primary" href="review.html">${ml(T.quizStart)}</a></p></div>
  </div>
  <p class="hint">${ml(T.todayHint)} <a href="../method.html">${ml(T.method)}</a></p>
  <details class="backup"><summary>${ml(T.backupTitle)}</summary><p>${ml(T.backupBody)}</p>
  <p class="backup-row"><button type="button" id="backup-save" class="primary">${ml(T.backupSave)}</button> <label class="primary">${ml(T.backupLoad)}<input type="file" id="backup-load" class="vh" accept=".json,application/json"></label></p>
  <p role="status" id="backup-said"><span data-said="done" hidden>${ml(T.backupDone)}</span><span data-said="bad" hidden>${ml(T.backupBad)}</span></p></details>
</section>
${levels}
<section class="onward"><h2>${ml(T.onwardTitle)}</h2><p>${ml(T.onwardBody)}</p><p><a class="primary" href="${esc(gameFor(c))}">${ml(T.playGame)}</a></p></section>`;
  return shell({...META.course(COURSES[c].name)[L], r: '../', at: `${c}/index.html`, course: c, page: 'course', main});
}

let qn = 0;
function question(c, label, stemHtml, answers) {
  const id = `q${++qn}`;
  return `<form class="q" data-answers="${esc(JSON.stringify(answers))}">
  <p class="q-label" id="${id}">${ml(label)}</p>
  <p class="stem" id="${id}s">${stemHtml}</p>
  <div class="q-row"><label><span class="q-in">${ml(T.yourAnswer)} · ${ml(COURSES[c].name)}</span><input name="a" aria-describedby="${id} ${id}s" lang="${c}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button type="submit">${ml(T.check)}</button></div>
  <p class="fb" role="status"><span class="ok">${ml(T.right)}</span><span class="no">${ml(T.wrong)} ${tl(c, answers[0])}</span></p>
  <details><summary>${ml(T.showAnswer)}</summary><p>${shown(answers).map(a => tl(c, a)).join(' / ')}</p></details>
</form>`;
}

function lessonPage(c, v, l, all, i) {
  qn = 0;
  const r = '../../';
  const weekNo = LEVELS.indexOf(v) * 6 + Math.ceil(l.position / 5);
  const g = l.grammar;
  const words = l.words.map(w => `<li>
    ${play(r, w.audio, c, headword(w))}
    <div class="w-main"><span class="hw tl" lang="${c}">${esc(headword(w))}</span>${w.plural ? `<span class="pl"><span class="pl-label">${ml(T.plural)}</span> <span class="tl" lang="${c}">${esc(w.plural)}</span></span>` : ''} <span class="ipa">${esc(w.ipa)}</span></div>
    <div class="w-gloss">${ml(w.gloss)} <span class="pos">${ml(POS[w.partOfSpeech])}${w.gender ? ', ' + ml(GENDER[w.gender]) : ''}</span></div>
    <div class="w-ex">${marked(c, w.example.text, w.example.focus)}<span class="tr">${ml(w.example.meaning)}</span></div>
  </li>`).join('\n');
  const table = g.table ? `<div class="scroll"><table><thead><tr>${g.table.columns.map(h => `<th scope="col">${either(c, h)}</th>`).join('')}</tr></thead><tbody>${g.table.rows.map(row => `<tr>${row.map(x => `<td>${either(c, x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const rounds = l.practice.map((p, n) => `<div class="round">
  <h3>${ml(n ? T.round2 : T.round1)}</h3>
  <div class="passage">${play(r, p.audio, null, (n ? T.round2 : T.round1)[L])}<p class="q-label">${ml(T.listen)}</p><details><summary>${ml(T.showText)}</summary><p class="passage-text">${tl(c, p.text)}</p></details></div>
  ${question(c, p.question, '', p.answers).replace(/ q\d+s"/, '"').replace(/  <p class="stem" id="q\d+s"><\/p>\n/, '')}
  ${question(c, T.gap, tl(c, p.grammar.stem), p.grammar.answers)}
  ${question(c, T.missing, tl(c, p.vocabulary.stem), p.vocabulary.answers)}
  <div class="q write"><p class="q-label">${ml(T.write)}</p><p class="stem">${ml(p.writing.cue)}</p>
  <label><span class="vh">${ml(T.yourAnswer)}</span><textarea rows="2" lang="${c}" spellcheck="false"></textarea></label>
  <details><summary>${ml(T.model)}</summary><ul class="plain">${p.writing.examples.map(e => `<li>${tl(c, e)}</li>`).join('')}</ul></details></div>
</div>`).join('\n');
  const prev = all[i - 1], next = all[i + 1];
  const link = (x, label, cls) => x ? `<a class="${cls}" href="${r}${c}/${x.v}/${slug(x.l)}.html"><span class="dir">${ml(label)}</span><span>${ml(x.l.title)}</span></a>` : '<span></span>';
  const glance = data[c][v].map(x => `<li class="${x.isReview ? 'is-review' : ''}${x === l ? ' here' : ''}" data-id="${key(c, v, x)}"><a href="${slug(x)}.html"${x === l ? ' aria-current="page"' : ''}>${x.position}<span class="vh"> ${ml(x.title)} <span class="s-done">${ml(T.stateDone)}</span><span class="s-due">${ml(T.stateDue)}</span></span></a></li>`).join('');
  const main = `<div class="lesson-wrap">
<article class="lesson" data-lesson="${key(c, v, l)}">
<header class="lesson-head">
  <p class="crumbs"><a href="../index.html" lang="${c}">${COURSES[c].endonym}</a> <a href="../index.html#${v}">${v.toUpperCase()}</a> <span>${ml(T.week, String(weekNo))}</span></p>
  <h1>${ml(l.title)}</h1>
  <p class="meta">${ml(T.lessonN, String(l.position))}, ${ml(l.unit.title)}</p>
  ${l.isReview ? `<p class="review-note">${ml(T.reviewNote)}</p>` : ''}
</header>
<section class="sentence">
  <h2>${ml(T.sentence)}</h2>
  <p class="big">${play(r, l.sentence.audio, c, l.sentence.text)}${tl(c, l.sentence.text)}</p>
  <p class="tr">${ml(l.sentence.meaning)}</p>
  <dl class="chunks">${l.sentence.chunks.map(k => `<div><dt>${tl(c, k.text)}</dt><dd>${ml(k.meaning)}</dd></div>`).join('')}</dl>
</section>
<section>
  <h2>${ml(T.words)}</h2>
  <ol class="words">
${words}
  </ol>
</section>
<section class="grammar">
  <h2>${ml(T.grammar)}</h2>
  <p>${ml(g.rule)}</p>
  <p class="pattern"><span class="pattern-label">${ml(T.pattern)}</span>${g.pattern.map(x => `<span class="slot">${either(c, x)}</span>`).join('<span class="plus" aria-hidden="true">+</span>')}</p>
  ${table}
  ${g.caution ? `<p class="caution"><b>${ml(T.caution)}</b> ${ml(g.caution)}</p>` : ''}
  <ul class="examples">${g.examples.map(e => `<li>${play(r, e.audio, c, e.text)}<span>${marked(c, e.text, e.focus)}<span class="tr">${ml(e.meaning)}</span></span></li>`).join('')}</ul>
</section>
<section class="practice">
  <h2>${ml(T.practice)}</h2>
${rounds}
</section>
<section class="finish" id="finish">
  <p class="status" id="status" role="status" tabindex="-1">
    <span data-when="done">${ml(T.isDone)} <time id="next-date"></time></span>
    <span data-when="due">${ml(T.isDue)}</span>
    <span data-when="learned">${ml(T.isLearned)}</span>
  </p>
  <p class="not-saved" id="not-saved" hidden>${ml(T.notSaved)}</p>
  <p><button type="button" id="mark" class="primary">${ml(T.markDone)}</button> <a class="primary" id="take-quiz" href="../review.html?lesson=${v}/${l.id}">${ml(T.quizLesson)}</a> <button type="button" id="undo" class="quiet">${ml(T.undo)}</button></p>
</section>
<section class="fight"><h2>${ml(T.fightTitle)}</h2><p>${ml(T.fightBody)}</p><p><a class="primary" href="${esc(gameFor(c, v))}">${ml(T.fightGo, v.toUpperCase())}</a></p></section>
<nav class="prevnext" aria-label="${ml(T.lessonsNav)}">${link(prev, T.prev, 'prev')}${link(next, T.next, 'next')}</nav>
</article>
<aside class="glance" aria-label="${ml(T.thisLevel)}">
  <p>${v.toUpperCase()}</p>
  <ol>${glance}</ol>
  <a href="../index.html#${v}">${ml(T.backToCourse)}</a>
</aside>
</div>`;
  return shell({...META.lesson(COURSES[c].name, v.toUpperCase(), l)[L], r, at: `${c}/${v}/${slug(l)}.html`, course: c, level: v, page: 'lesson', main,
    report: esc('?' + new URLSearchParams({title: `${COURSES[c].name.en} ${v.toUpperCase()}, lesson ${l.position}: `,
      body: `Lesson: ${config.siteUrl}/${DIR[L]}${c}/${v}/${slug(l)}\nWhich line, or which recording:\nWhat is wrong with it:\nWhat it should be, and how you know:\n`}))});
}

// The questions themselves, one small file per lesson; site.js picks ten of them. Shared by all five languages.
function quizData(c, v, l) {
  const gap = w => { const i = w.example.text.indexOf(w.example.focus); return w.example.text.slice(0, i) + '___' + w.example.text.slice(i + w.example.focus.length); };
  return {id: key(c, v, l), page: `${v}/${slug(l)}`, title: l.title,
    words: l.words.map(w => ({audio: w.audio.replace(/^audio\//, ''), answers: [...new Set([headword(w), w.headword])], gloss: w.gloss, gap: gap(w), focus: w.example.focus, meaning: w.example.meaning})),
    fill: l.practice.flatMap(p => [p.grammar, p.vocabulary]).map(q => ({stem: q.stem, answers: q.answers}))};
}
function reviewPage(c) {
  const main = `<section class="prose quiz" id="quiz" data-questions="${shared('../')}quiz/${c}/" data-audio="${shared('../')}audio/" data-lang="${c}">
  <p class="crumbs"><a href="index.html" lang="${c}">${COURSES[c].endonym}</a></p>
  <h1>${ml(T.quizTitle)}</h1>
  <p>${ml(T.quizLead)}</p>
  <p id="quiz-none" hidden>${ml(T.todayNone)} <a href="index.html">${ml(T.backToCourse)}</a></p>
  <div id="quiz-broken" role="alert" hidden><p>${ml(T.quizBroken)}</p><p><button type="button" class="primary" id="quiz-retry">${ml(T.quizStart)}</button></p></div>
  <div id="quiz-run" hidden>
    <h2 id="quiz-lesson" tabindex="-1"></h2>
    <p class="meta" id="quiz-count"></p>
    <form class="q" id="quiz-form" data-answers="[]">
      <p class="q-label" id="qz"><span data-kind="listen">${ml(T.quizListen)}</span><span data-kind="gap">${ml(T.quizGap)}</span><span data-kind="fill">${ml(T.gap)}</span></p>
      <p class="tr" id="quiz-hint"></p>
      <div class="stem" id="quiz-stem">${play('', 'audio/', null, T.quizListen[L]).replace(/ data-src="[^"]*"/, '')}<span class="tl" lang="${c}"></span></div>
      <div class="q-row"><label><span class="q-in">${ml(T.yourAnswer)} · ${ml(COURSES[c].name)}</span><input name="a" aria-describedby="qz quiz-hint quiz-stem" lang="${c}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button type="submit">${ml(T.check)}</button></div>
      <p class="fb" role="status"><span class="ok">${ml(T.right)}</span><span class="no">${ml(T.wrong)} <span class="tl" lang="${c}" id="quiz-answer"></span></span></p>
      <p><button type="button" id="quiz-next" hidden>${ml(T.quizNext)}</button></p>
    </form>
  </div>
  <div id="quiz-end" role="status" tabindex="-1" hidden>
    <p class="big" id="quiz-score"></p>
    <p><span data-end="pass">${ml(T.quizPass)} <time id="quiz-date"></time></span><span data-end="last">${ml(T.quizLast)}</span><span data-end="early">${ml(T.quizEarly)}</span><span data-end="fail">${ml(T.quizFail)}</span></p>
    <p><a class="primary" id="quiz-again" href="index.html">${ml(T.quizAgain)}</a> <button type="button" class="primary" id="quiz-more">${ml(T.quizMore)}</button> <a href="index.html">${ml(T.backToCourse)}</a></p>
  </div>
</section>`;
  return shell({title: `${T.quizTitle[L]}: ${COURSES[c].name[L]} | ${T.site[L]}`, description: T.quizLead[L], r: '../', at: `${c}/review.html`, listed: false, course: c, page: 'review', main});
}

// Everything on one page, for looking something up and for whoever searches for exactly that.
function wordsPage(c, v) {
  const lessons = data[c][v].filter(l => !l.isReview), count = lessons.reduce((n, l) => n + l.words.length, 0), m = META.words(COURSES[c].name, v.toUpperCase(), count)[L];
  const rows = lessons.map(l => `<section><h2><a href="${v}/${slug(l)}.html">${l.position}. ${ml(l.title)}</a></h2>
<ol class="words">${l.words.map(w => `<li>${play('../', w.audio, c, headword(w))}<div class="w-main"><span class="hw tl" lang="${c}">${esc(headword(w))}</span>${w.plural ? `<span class="pl"><span class="pl-label">${ml(T.plural)}</span> <span class="tl" lang="${c}">${esc(w.plural)}</span></span>` : ''} <span class="ipa">${esc(w.ipa)}</span></div><div class="w-gloss">${ml(w.gloss)} <span class="pos">${ml(POS[w.partOfSpeech])}</span></div></li>`).join('\n')}</ol></section>`).join('\n');
  const others = LEVELS.filter(x => x !== v).map(x => `<a href="words-${x}.html">${ml(T.wordList, x.toUpperCase())}</a>`).join(' ');
  return shell({...m, r: '../', at: `${c}/words-${v}.html`, course: c, level: v, page: 'words',
    main: `<div class="prose lists-page"><p class="crumbs"><a href="index.html" lang="${c}">${COURSES[c].endonym}</a> <a href="index.html#${v}">${v.toUpperCase()}</a></p>
<h1>${esc(m.title.split(' | ')[0])}</h1><p>${esc(m.description)}</p><p class="lists">${others} <a href="grammar.html">${ml(T.grammarList)}</a></p>
${rows}</div>`});
}
function grammarPage(c) {
  const m = META.grammar(COURSES[c].name)[L];
  const body = LEVELS.map(v => `<section id="${v}"><h2>${v.toUpperCase()}</h2>${data[c][v].filter(l => !l.isReview).map(l => `<article class="point"><h3><a href="${v}/${slug(l)}.html">${ml(l.title)}</a></h3>
<p>${ml(l.grammar.rule)}</p>
<p class="pattern">${l.grammar.pattern.map(x => `<span class="slot">${either(c, x)}</span>`).join('<span class="plus" aria-hidden="true">+</span>')}</p>
<p>${tl(c, l.grammar.examples[0].text)} <span class="tr">${ml(l.grammar.examples[0].meaning)}</span></p></article>`).join('\n')}</section>`).join('\n');
  return shell({...m, r: '../', at: `${c}/grammar.html`, course: c, page: 'grammar',
    main: `<div class="prose lists-page"><p class="crumbs"><a href="index.html" lang="${c}">${COURSES[c].endonym}</a></p>
<h1>${esc(m.title.split(' | ')[0])}</h1><p>${esc(m.description)}</p><p class="lists">${LEVELS.map(v => `<a href="#${v}">${v.toUpperCase()}</a>`).join(' ')} ${LEVELS.map(v => `<a href="words-${v}.html">${ml(T.wordList, v.toUpperCase())}</a>`).join(' ')}</p>
${body}</div>`});
}

// ---------- Markdown for reading on GitHub ----------
const cellMd = t => String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const either2 = x => typeof x === 'string' ? x : `${x.en} / ${x['zh-CN']}`;
function lessonMd(c, v, l) {
  const g = l.grammar;
  const site = u => `${config.siteUrl}/${DIR[u]}${c}/${v}/${slug(l)}`;
  const q = (stem, answers) => `- ${stem}\n  <details><summary>Answer / 答案</summary>${shown(answers).join(' / ')}</details>`;
  return `# ${l.title.en} / ${l.title['zh-CN']}

${COURSES[c].name.en} ${v.toUpperCase()}, lesson ${l.position} of 30${l.isReview ? ' (review / 复习课)' : ''}. Unit: ${l.unit.title.en} / ${l.unit.title['zh-CN']}.

With audio and answer checking on the site: [English](${site('en')}), [中文](${site('zh-CN')}), [Français](${site('fr')}), [Español](${site('es')}), [Deutsch](${site('de')}).

## Key sentence / 关键句

> **${l.sentence.text}**
>
> ${l.sentence.meaning.en}
> ${l.sentence.meaning['zh-CN']}

| Part | English | 中文 |
|---|---|---|
${l.sentence.chunks.map(k => `| ${cellMd(k.text)} | ${cellMd(k.meaning.en)} | ${cellMd(k.meaning['zh-CN'])} |`).join('\n')}

## Words / 词汇

| Word | IPA | English | 中文 | Example |
|---|---|---|---|---|
${l.words.map(w => `| **${cellMd(headword(w))}**${w.plural ? ` (pl. ${cellMd(w.plural)})` : ''} | ${cellMd(w.ipa)} | ${cellMd(w.gloss.en)} | ${cellMd(w.gloss['zh-CN'])} | ${cellMd(w.example.text)}<br>${cellMd(w.example.meaning.en)}<br>${cellMd(w.example.meaning['zh-CN'])} |`).join('\n')}

## Grammar / 语法

${g.rule.en}

${g.rule['zh-CN']}

**Pattern / 句型:** ${g.pattern.map(x => `\`${either2(x)}\``).join(' + ')}
${g.table ? `\n| ${g.table.columns.map(h => cellMd(either2(h))).join(' | ')} |\n|${g.table.columns.map(() => '---').join('|')}|\n${g.table.rows.map(row => `| ${row.map(x => cellMd(either2(x))).join(' | ')} |`).join('\n')}\n` : ''}${g.caution ? `\n**Watch out / 注意:** ${g.caution.en}\n\n${g.caution['zh-CN']}\n` : ''}
${g.examples.map(e => `- **${e.text}**\n  ${e.meaning.en} / ${e.meaning['zh-CN']}`).join('\n')}

## Practice / 练习

${l.practice.map((p, n) => `### ${n ? 'Second round, in a new situation / 第二轮：换一个情境' : 'First round / 第一轮'}

> ${p.text}

${q(`${p.question.en} / ${p.question['zh-CN']}`, p.answers)}
${q(`Fill the gap / 填空: ${p.grammar.stem}`, p.grammar.answers)}
${q(`Find the missing word / 补上缺的词: ${p.vocabulary.stem}`, p.vocabulary.answers)}
${q(`Say it, then write it / 先说再写: ${p.writing.cue.en} / ${p.writing.cue['zh-CN']}`, p.writing.examples)}`).join('\n\n')}
`;
}
function courseMd(c) {
  let week = 0;
  const body = LEVELS.map(v => {
    const rows = [];
    for (let i = 0; i < 30; i += 5) {
      week++;
      for (const l of data[c][v].slice(i, i + 5)) rows.push(`| ${week} | ${l.position} | [${cellMd(l.title.en)}](${v}/${slug(l)}.md)${l.isReview ? ' (review)' : ''} | ${cellMd(l.title['zh-CN'])} | ${cellMd(l.sentence.text)} |`);
    }
    return `## ${v.toUpperCase()}\n\n| Week | Lesson | Goal | 目标 | Key sentence |\n|---|---|---|---|---|\n${rows.join('\n')}`;
  }).join('\n\n');
  return `# ${COURSES[c].endonym}: ${COURSES[c].name.en} course, A1 to B1 / ${COURSES[c].name['zh-CN']}课程

Ninety lessons over eighteen weeks. Each week is four new lessons and one review lesson. [Study on the site](${config.siteUrl}/${c}/) to hear every line and keep a review schedule, or read the lessons here.

九十课，十八周。每周四节新课加一节复习课。[在网站上学](${config.siteUrl}/${DIR['zh-CN']}${c}/)可以听每句话的录音并安排复习，也可以直接在这里读。

${body}
`;
}

// ---------- Anki ----------
function ankiTsv(c, u) {
  const clean = t => esc(t).replace(/[\t\r\n]+/g, ' ');
  const rows = [];
  for (const v of LEVELS) for (const l of data[c][v]) {
    if (l.isReview) continue;
    for (const w of l.words) {
      const back = `${clean(w.gloss[u])}<br><small>${clean(w.ipa)}</small><br><br>${clean(w.example.text)}<br><small>${clean(w.example.meaning[u])}</small>`;
      rows.push([clean(headword(w)), back, `wordfront ${c} ${v} ${v}-${String(l.position).padStart(2, '0')}`].join('\t'));
    }
  }
  return `#separator:tab\n#html:true\n#notetype:Basic\n#deck:Wordfront ${COURSES[c].name.en}\n#tags column:3\n${rows.join('\n')}\n`;
}

// ---------- write everything ----------
// A file is touched only when its text changes, and files no page asks for any more are removed at the end.
const kept = new Set(), jobs = [];
async function put(file, text) {
  kept.add(path.resolve(file));
  const bytes = Buffer.isBuffer(text) ? text : Buffer.from(text);
  if (existsSync(file) && (await readFile(file)).equals(bytes)) return;
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, bytes);
}
async function emit(file, text) {
  jobs.push(put(file, text));
  if (jobs.length >= 64) await Promise.all(jobs.splice(0));
}
async function sweep(dir, skip = []) {
  if (!existsSync(dir)) return;
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (skip.includes(entry.name)) continue;
    if (!entry.isDirectory()) { if (!kept.has(path.resolve(full))) await rm(full); continue; }
    await sweep(full);
    if (!(await readdir(full)).length) await rm(full, {recursive: true});
  }
}

const missing = new Set(), urls = [];
for (L of UI) {
  const page = async (at, html, listed = true) => { if (listed) urls.push(DIR[L] + tidy(at)); await emit(out(DIR[L] + at), html); await emit(main(DIR[L] + at), forMain(html)); };
  await page('index.html', homePage());
  await page('method.html', methodPage());
  for (const c of ORDER) {
    const all = LEVELS.flatMap(v => data[c][v].map(l => ({v, l})));
    await page(`${c}/index.html`, coursePage(c));
    await page(`${c}/grammar.html`, grammarPage(c));
    for (const v of LEVELS) await page(`${c}/words-${v}.html`, wordsPage(c, v));
    await page(`${c}/review.html`, reviewPage(c), false);
    for (const [i, {v, l}] of all.entries()) await page(`${c}/${v}/${slug(l)}.html`, lessonPage(c, v, l, all, i));
    for (const to of [out, main]) await emit(to('downloads/anki', `wordfront-${c}-${L}.tsv`), ankiTsv(c, L));
  }
}
L = 'en';
const lost = base => shell({title: 'Page not found | Wordfront Courses', description: 'Page not found.', r: base, page: 'missing',
  main: `<section class="prose"><h1>${ml(T.notFound)}</h1><p><a href="${base}index.html">${ml(T.courses)}</a></p></section>`});
await emit(out('404.html'), lost(config.mirrorBase));
await emit(main('404.html'), forMain(lost('/learn/')));
await emit(out('.nojekyll'), '');
for (const to of [out, main]) for (const f of ['site.css', 'site.js', 'icon.svg']) await emit(to('assets', f), await readFile(path.join(root, 'site', f)));
for (const to of [out, main]) for (const c of ['home', ...ORDER]) for (const u of UI) await emit(to('assets/share', `${c}-${u}.png`), await readFile(path.join(root, 'site/share', `${c}-${u}.png`)));
for (const c of ORDER) {
  await emit(path.join(root, 'courses', c, 'README.md'), courseMd(c));
  for (const v of LEVELS) for (const l of data[c][v]) {
    await emit(path.join(root, 'courses', c, v, `${slug(l)}.md`), lessonMd(c, v, l));
    for (const to of [out, main]) await emit(to('quiz', c, v, `${l.id}.json`), JSON.stringify(quizData(c, v, l)));
    for (const a of [l.sentence.audio, ...l.words.map(w => w.audio), ...l.grammar.examples.map(e => e.audio), ...l.practice.map(p => p.audio)]) if (!a || !existsSync(out(a))) missing.add(a);
  }
}
await emit(main('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${config.siteUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await Promise.all(jobs);
if (missing.size) throw new Error(`${missing.size} recordings are missing from docs/audio`);
await sweep(out(), ['audio', 'CNAME']);
await sweep(main());
await sweep(path.join(root, 'courses'));
console.log(`${urls.length} pages in ${UI.length} languages, every recording present`);
