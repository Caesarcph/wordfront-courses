// Makes Anki decks with recordings from data/: one .apkg per course and explanation language, in dist/anki/.
//   node tools/anki.mjs            all twenty
//   node tools/anki.mjs fr zh-CN   one of them
// An .apkg is a zip that holds a SQLite collection (Anki's schema 11, which every version reads) and the media under
// numbered names. Needs Node 24 for its built-in SQLite, and nothing else. Every note keeps the same id from one
// build to the next, so importing a newer deck corrects the old cards and leaves the learner's history alone.
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {UI, COURSES, T} from './strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['a1', 'a2', 'b1'], ORDER = ['fr', 'en', 'es', 'de'];
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const number = text => parseInt(createHash('sha1').update(text).digest('hex').slice(0, 11), 16); // 44 bits: a safe integer
const headword = w => (w.article ? w.article + (/[’']$/.test(w.article) ? '' : ' ') : '') + w.headword;
const STAMP = 1798070000; // a fixed time, so the same data gives the same deck; raise it when the text changes, or Anki keeps the old cards

function zip(entries) {
  const parts = [], index = []; let at = 0;
  for (const [name, data] of entries) {
    const label = Buffer.from(name), head = Buffer.alloc(30), row = Buffer.alloc(46), crc = crc32(data);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(0x21, 12);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(label.length, 26);
    row.writeUInt32LE(0x02014b50, 0); row.writeUInt16LE(20, 4); head.copy(row, 6, 4, 30); row.writeUInt32LE(at, 42);
    parts.push(head, label, data); index.push(row, label); at += 30 + label.length + data.length;
  }
  const size = index.reduce((n, b) => n + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...index, end]);
}

const CSS = `.card { font-family: system-ui, sans-serif; font-size: 20px; text-align: center; line-height: 1.5; }
.word { font-family: Georgia, serif; font-size: 34px; } .ipa, .tr, .where { color: #6b726c; font-size: 16px; } .ex { font-family: Georgia, serif; font-size: 22px; margin-top: 18px; }`;
const FIELDS = ['Word', 'Sound', 'IPA', 'Meaning', 'Example', 'ExampleMeaning', 'Lesson'];
const BACK = '<div class="tr">{{Meaning}}</div><div class="ex">{{Example}}</div><div class="tr">{{ExampleMeaning}}</div><p class="where">{{Lesson}}</p>';

async function deck(c, u) {
  const file = path.join(root, 'dist/anki', `wordfront-${c}-${u}.apkg`), temp = file + '.db';
  await mkdir(path.dirname(file), {recursive: true});
  await rm(temp, {force: true});
  const db = new DatabaseSync(temp), model = number('model ' + c), top = `Wordfront ${COURSES[c].name[u]}`;
  db.exec(`create table col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
    create table notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
    create table cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
    create table revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
    create table graves (usn integer not null, oid integer not null, type integer not null);
    create index ix_notes_usn on notes (usn); create index ix_cards_usn on cards (usn); create index ix_revlog_usn on revlog (usn); create index ix_cards_nid on cards (nid); create index ix_cards_sched on cards (did, queue, due); create index ix_revlog_cid on revlog (cid); create index ix_notes_csum on notes (csum);`);
  const deckRow = (id, name) => ({id, name, mod: STAMP, usn: -1, collapsed: false, browserCollapsed: false, desc: id === 1 ? '' : 'https://wordfront.ca/learn/ · CC BY-NC-SA 4.0', dyn: 0, conf: 1, extendNew: 0, extendRev: 0, newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0]});
  const decks = {1: deckRow(1, 'Default')}, levelDeck = {};
  for (const v of LEVELS) { levelDeck[v] = number(`deck ${c} ${u} ${v}`); decks[levelDeck[v]] = deckRow(levelDeck[v], `${top}::${v.toUpperCase()}`); }
  const template = (name, ord, qfmt, afmt) => ({name, ord, qfmt, afmt, bqfmt: '', bafmt: '', did: null});
  const models = {[model]: {id: model, name: `Wordfront ${COURSES[c].name.en}`, type: 0, mod: STAMP, usn: -1, sortf: 0, did: levelDeck.a1, vers: [], tags: [],
    flds: FIELDS.map((name, ord) => ({name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: []})), css: CSS, latexPre: '', latexPost: '', latexsvg: false, req: [[0, 'any', [0]], [1, 'any', [3]]],
    tmpls: [template('Recognise', 0, '<div class="word">{{Word}}</div>{{Sound}}', '<div class="word">{{Word}}</div>{{Sound}}<div class="ipa">{{IPA}}</div><hr id="answer">' + BACK),
      template('Recall', 1, '<div>{{Meaning}}</div>', '{{FrontSide}}<hr id="answer"><div class="word">{{Word}}</div>{{Sound}}<div class="ipa">{{IPA}}</div>' + BACK.replace('<div class="tr">{{Meaning}}</div>', ''))]}};
  const dconf = {1: {id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
    new: {bury: true, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: 20}, rev: {bury: true, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2}, lapse: {delays: [10], leechAction: 1, leechFails: 8, minInt: 1, mult: 0}}};
  db.prepare('insert into col values (1,?,?,?,11,0,0,0,?,?,?,?,?)').run(STAMP, STAMP * 1000, STAMP * 1000,
    JSON.stringify({nextPos: 1, estTimes: true, activeDecks: [1], sortType: 'noteFld', timeLim: 0, sortBackwards: false, addToCur: true, curDeck: 1, newSpread: 0, dueCounts: true, curModel: String(model), collapseTime: 1200}),
    JSON.stringify(models), JSON.stringify(decks), JSON.stringify(dconf), '{}');
  const note = db.prepare('insert into notes values (?,?,?,?,-1,?,?,?,?,0,?)'), card = db.prepare('insert into cards values (?,?,?,?,?,-1,0,0,?,0,0,0,0,0,0,0,0,?)');
  const media = new Map(); let due = 0;
  db.exec('begin');
  for (const v of LEVELS) for (const l of JSON.parse(await readFile(path.join(root, 'data', c, `${v}.json`), 'utf8')).lessons) {
    if (l.isReview) continue;
    for (const w of l.words) {
      const id = number(`note ${c} ${u} ${v} ${l.id} ${w.id}`), clip = path.posix.basename(w.audio);
      media.set(clip, w.audio);
      const lesson = `${v.toUpperCase()}, ${T.lessonN[u].replace('%n', l.position)}: ${l.title[u]}`;
      const fields = [headword(w), `[sound:${clip}]`, w.ipa, w.gloss[u], w.example.text, w.example.meaning[u], lesson].map((f, i) => i === 1 ? f : esc(f));
      due++;
      note.run(id, `wf-${id.toString(36)}`, model, STAMP, ` wordfront ${c} ${v} ${v}-${String(l.position).padStart(2, '0')} `, fields.join('\x1f'), fields[0], parseInt(createHash('sha1').update(fields[0]).digest('hex').slice(0, 8), 16), '');
      for (const ord of [0, 1]) card.run(number(`card ${id} ${ord}`), id, levelDeck[v], ord, STAMP, due, '');
    }
  }
  db.exec('commit; vacuum');
  db.close();
  const clips = [...media];
  const entries = [['collection.anki2', await readFile(temp)], ['media', Buffer.from(JSON.stringify(Object.fromEntries(clips.map(([name], i) => [i, name]))))]];
  for (const [i, [, audio]] of clips.entries()) entries.push([String(i), await readFile(path.join(root, 'docs', audio))]);
  await writeFile(file, zip(entries));
  await rm(temp);
  return `${path.basename(file)}: ${due} words, ${clips.length} recordings`;
}
const [course, language] = process.argv.slice(2);
for (const c of ORDER) for (const u of UI) if ((!course || course === c) && (!language || language === u)) console.log(await deck(c, u));
