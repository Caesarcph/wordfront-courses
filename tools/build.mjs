// Builds everything a reader sees from data/: the website in docs/, the Markdown lessons in courses/
// and the Anki word lists. Needs Node 20 or later and nothing else.
//   node tools/build.mjs
import {mkdir, writeFile, readFile, readdir, rm, copyFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {UI, UI_NAMES, COURSES, POS, GENDER, T, METHOD} from './strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'tools/site.config.json'), 'utf8'));
const LEVELS = ['a1', 'a2', 'b1'];
const ORDER = ['fr', 'en', 'es', 'de'];
const out = (...p) => path.join(root, 'docs', ...p);

const data = {};
for (const c of ORDER) {
  data[c] = {};
  for (const v of LEVELS) data[c][v] = JSON.parse(await readFile(path.join(root, 'data', c, `${v}.json`), 'utf8')).lessons;
}

// ---------- small helpers ----------
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = l => String(l.position).padStart(2, '0') + '-' + l.id.replace(/_/g, '-');
const key = (c, v, l) => `${c}/${v}/${l.id}`;
// One span per explanation language; the stylesheet shows the reader's choice.
const ml = (o, fill) => UI.map(u => `<span data-l="${u}" lang="${u}">${esc(fill ? o[u].replace('%n', fill) : o[u])}</span>`).join('');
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
const play = (r, src, c, text) => src ? `<button class="play" type="button" aria-pressed="false" data-src="${r}${esc(src)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><span class="vh">${ml(T.play)}: <span lang="${c}">${esc(text)}</span></span></button>` : '';
const headword = w => (w.article ? w.article + (/[’']$/.test(w.article) ? '' : ' ') : '') + w.headword;

function shell({title, description, r, course, level, main, page}) {
  const options = UI.map(u => `<option value="${u}">${UI_NAMES[u]}</option>`).join('');
  return `<!doctype html>
<html lang="en" data-ui="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="${r}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${r}assets/site.css">
<script>(function(){var l=null;try{l=localStorage.getItem('wfc.ui')}catch(e){}var a=['en','zh-CN','fr','es','de'];if(a.indexOf(l)<0){var n=(navigator.language||'en').toLowerCase();l=n.indexOf('zh')===0?'zh-CN':a.filter(function(x){return n.indexOf(x)===0})[0]||'en'}document.documentElement.setAttribute('data-ui',l);document.documentElement.className='js'})()</script>
</head>
<body data-page="${page}"${course ? ` data-course="${course}"` : ''}${level ? ` data-level="${level}"` : ''} data-root="${r}">
<a class="skip" href="#main">${ml(T.skip)}</a>
<header class="top">
  <a class="brand" href="${r}index.html">${ml(T.site)}</a>
  <nav aria-label="Site">
    <a href="${r}index.html#courses">${ml(T.courses)}</a>
    <a href="${r}method.html">${ml(T.method)}</a>
    <a href="${esc(config.gameUrl)}">${ml(T.game)}</a>
  </nav>
  <label class="ui-pick">${ml(T.explainIn)} <select id="ui">${options}</select></label>
</header>
<main id="main">
${main}
</main>
<footer class="foot">
  <p>${ml(T.licence)} ${ml(T.voiceNote)}</p>
  <p><a href="${esc(config.repoUrl)}/issues/new">${ml(T.report)}</a> <a href="${esc(config.repoUrl)}">${ml(T.source)}</a> <a href="${esc(config.gameUrl)}">${ml(T.playGame)}</a></p>
</footer>
<script src="${r}assets/site.js" defer></script>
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
  return shell({title: 'Wordfront Courses: French, English, Spanish and German, A1 to B1', r: '', page: 'home', main,
    description: 'Free French, English, Spanish and German courses from A1 to B1: 90 lessons each, with a recording for every line and explanations in five languages.'});
}

function methodPage() {
  const body = METHOD.map(m => `<h2>${ml(m.h)}</h2>\n${m.p.map(p => `<p>${ml(p)}</p>`).join('\n')}`).join('\n');
  return shell({title: 'How to study with Wordfront Courses', r: '', page: 'method',
    description: 'A weekly plan and a review schedule for the Wordfront courses: one group of five lessons a week, and returns after 1, 3, 7, 14 and 30 days.',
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
    return `<section class="level" id="${v}"><h2>${v.toUpperCase()}</h2>\n${body}\n</section>`;
  }).join('\n');
  const main = `<section class="course-cover">
  <h1 lang="${c}">${COURSES[c].endonym}</h1>
  <p class="facts"><span>${ml(COURSES[c].name)}</span><span>${ml(T.lessons90)}</span><span>${ml(COURSES[c].variety)}</span></p>
  <p class="jump">${LEVELS.map(v => `<a href="#${v}">${v.toUpperCase()}</a>`).join('')}<a href="../downloads/anki/wordfront-${c}-en.tsv" class="anki" data-anki="${c}">${ml(T.anki)}</a></p>
</section>
<section class="today" id="today">
  <h2>${ml(T.today)}</h2>
  <p class="count"><b id="done-n">0</b> ${ml(T.doneCount)}</p>
  <div class="today-cols">
    <div><h3>${ml(T.todayNew)}</h3><ol class="row" id="next-new"></ol><p id="all-done" hidden>${ml(T.todayAll)}</p></div>
    <div><h3>${ml(T.todayDue)}</h3><ol class="row" id="due"></ol><p id="none-due">${ml(T.todayNone)}</p></div>
  </div>
  <p class="hint">${ml(T.todayHint)} <a href="../method.html">${ml(T.method)}</a></p>
</section>
${levels}`;
  return shell({title: `${COURSES[c].name.en} course, A1 to B1: 90 lessons with audio | Wordfront Courses`, r: '../', course: c, page: 'course', main,
    description: `A free ${COURSES[c].name.en} course from A1 to B1 in 90 lessons, planned over 18 weeks, with recordings and a review schedule.`});
}

let qn = 0;
function question(c, label, stemHtml, answers) {
  const id = `q${++qn}`;
  return `<form class="q" data-answers="${esc(JSON.stringify(answers))}">
  <p class="q-label" id="${id}">${ml(label)}</p>
  <p class="stem" id="${id}s">${stemHtml}</p>
  <div class="q-row"><label><span class="vh">${ml(T.yourAnswer)}</span><input name="a" aria-describedby="${id} ${id}s" lang="${c}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button type="submit">${ml(T.check)}</button></div>
  <p class="fb" role="status"><span class="ok">${ml(T.right)}</span><span class="no">${ml(T.wrong)} ${tl(c, answers[0])}</span></p>
  <details><summary>${ml(T.showAnswer)}</summary><p>${answers.map(a => tl(c, a)).join(' / ')}</p></details>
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
  <div class="passage">${play(r, p.audio, c, n ? 'Round 2' : 'Round 1')}<p class="q-label">${ml(T.listen)}</p><details><summary>${ml(T.showText)}</summary><p class="passage-text">${tl(c, p.text)}</p></details></div>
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
  <p><button type="button" id="mark" class="primary"><span data-when="new">${ml(T.markDone)}</span><span data-when="due">${ml(T.markReviewed)}</span></button> <button type="button" id="undo" class="quiet">${ml(T.undo)}</button></p>
</section>
<nav class="prevnext" aria-label="Lessons">${link(prev, T.prev, 'prev')}${link(next, T.next, 'next')}</nav>
</article>
<aside class="glance" aria-label="${esc(T.thisLevel.en)}">
  <p>${v.toUpperCase()}</p>
  <ol>${glance}</ol>
  <a href="../index.html#${v}">${ml(T.backToCourse)}</a>
</aside>
</div>`;
  return shell({title: `${l.title.en}: ${COURSES[c].name.en} ${v.toUpperCase()}, lesson ${l.position} | Wordfront Courses`, r, course: c, level: v, page: 'lesson', main,
    description: `${COURSES[c].name.en} ${v.toUpperCase()} lesson ${l.position}: ${l.title.en}. Key sentence “${l.sentence.text}”, ${l.words.length} words, one grammar point and practice, with audio.`});
}

// ---------- Markdown for reading on GitHub ----------
const cellMd = t => String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const either2 = x => typeof x === 'string' ? x : `${x.en} / ${x['zh-CN']}`;
function lessonMd(c, v, l) {
  const g = l.grammar;
  const site = `${config.siteUrl}/${c}/${v}/${slug(l)}.html`;
  const q = (stem, answers) => `- ${stem}\n  <details><summary>Answer / 答案</summary>${answers.join(' / ')}</details>`;
  return `# ${l.title.en} / ${l.title['zh-CN']}

${COURSES[c].name.en} ${v.toUpperCase()}, lesson ${l.position} of 30${l.isReview ? ' (review / 复习课)' : ''}. Unit: ${l.unit.title.en} / ${l.unit.title['zh-CN']}.

[Open this lesson on the site, with audio and answer checking](${site}). The site also explains it in French, Spanish and German.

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

九十课，十八周。每周四节新课加一节复习课。[在网站上学](${config.siteUrl}/${c}/)可以听每句话的录音并安排复习，也可以直接在这里读。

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
async function emit(file, text) {
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, text);
}
if (existsSync(out())) for (const name of await readdir(out())) if (name !== 'audio' && name !== 'CNAME') await rm(out(name), {recursive: true, force: true});
await rm(path.join(root, 'courses'), {recursive: true, force: true});

let pages = 0, missing = 0;
const urls = ['', 'method.html'];
await emit(out('index.html'), homePage());
await emit(out('method.html'), methodPage());
await emit(out('404.html'), shell({title: 'Page not found | Wordfront Courses', description: 'Page not found.', r: config.basePath, page: 'missing',
  main: `<section class="prose"><h1>${ml(T.notFound)}</h1><p><a href="${config.basePath}index.html">${ml(T.courses)}</a></p></section>`}));
await emit(out('.nojekyll'), '');
for (const f of ['site.css', 'site.js', 'icon.svg']) { await mkdir(out('assets'), {recursive: true}); await copyFile(path.join(root, 'site', f), out('assets', f)); }
for (const c of ORDER) {
  const all = LEVELS.flatMap(v => data[c][v].map(l => ({v, l})));
  await emit(out(c, 'index.html'), coursePage(c));
  urls.push(`${c}/`);
  await emit(path.join(root, 'courses', c, 'README.md'), courseMd(c));
  for (const [i, {v, l}] of all.entries()) {
    await emit(out(c, v, `${slug(l)}.html`), lessonPage(c, v, l, all, i));
    await emit(path.join(root, 'courses', c, v, `${slug(l)}.md`), lessonMd(c, v, l));
    urls.push(`${c}/${v}/${slug(l)}.html`);
    pages++;
    for (const a of [l.sentence.audio, ...l.words.map(w => w.audio), ...l.grammar.examples.map(e => e.audio), ...l.practice.map(p => p.audio)]) if (!a || !existsSync(out(a))) missing++;
  }
  for (const u of UI) await emit(out('downloads/anki', `wordfront-${c}-${u}.tsv`), ankiTsv(c, u));
}
await emit(out('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${config.siteUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await emit(out('robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
if (missing) throw new Error(`${missing} recordings are missing from docs/audio`);
console.log(`${pages} lesson pages, ${urls.length} URLs, every recording present`);
