// Reads the published lessons out of the Wordfront game source and writes them as plain JSON under data/.
// Only the maintainers can run this (the game source is private). Everything else in this repository is
// built from data/ by tools/build.mjs, which needs nothing but Node.
//   node tools/export-from-game.mjs --game <path to the game checkout>
import {mkdir, writeFile, copyFile, readFile, rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gameArg = process.argv.indexOf('--game');
if (gameArg < 0 || !process.argv[gameArg + 1]) throw new Error('Pass --game <path to the game checkout>');
const game = path.resolve(process.argv[gameArg + 1]);
const load = file => import(pathToFileURL(path.join(game, file)).href);

const LEVELS = ['a1', 'a2', 'b1'];
const COURSES = ['fr', 'en', 'es', 'de'];
const {COURSE_LEVELS} = await load('packages/expedition/course-levels.js');
for (const level of LEVELS) if (!COURSE_LEVELS.includes(level)) throw new Error(`${level} is not open in the game`);

const manifest = JSON.parse(await readFile(path.join(game, 'assets/manifests/audio.json'), 'utf8'));
const recordings = new Map(manifest.assets.filter(a => a.kind === 'speech' && a.delivery).map(a => [a.id, a]));
const voices = {};
const used = [];

function audio(id, text) {
  const asset = recordings.get(id);
  if (!asset) return null;
  if (asset.transcript !== text) throw new Error(`Recording ${id} says "${asset.transcript}", lesson says "${text}"`);
  used.push(asset);
  const p = asset.provenance;
  voices[asset.lang] ??= {engine: p.engine, model: p.model, modelLicense: p.modelLicense, voice: p.voice, source: p.permission};
  return `audio/${asset.lang}/${id}.mp3`;
}

await rm(path.join(root, 'data'), {recursive: true, force: true});
await rm(path.join(root, 'docs/audio'), {recursive: true, force: true});
const counts = {};
for (const level of LEVELS) {
  const mod = await load(`packages/expedition/${level}-material.js`);
  const {[`${level}Roadmap`]: roadmap} = await load(`packages/expedition/${level}-roadmap.js`);
  const material = mod[`${level}Material`];
  const has = mod[`has${level.toUpperCase()}Goal`];
  const pronounce = mod[`${level}WordPronunciation`] ?? mod.wordPronunciation;
  for (const course of COURSES) {
    const lessons = [];
    for (const row of roadmap) {
      if (!has(course, row.intentId)) throw new Error(`${course} ${level} ${row.intentId} is not published`);
      const m = material(course, row.intentId);
      const base = `${level}.${course}.${row.intentId}`;
      // The game decides which recording a word uses: a review lesson reuses the one from the lesson that taught it.
      const words = m.words.map((w, i) => {
        const said = pronounce(course, row.intentId, i);
        return {id: w.id, headword: w.headword, article: w.article ?? null, plural: w.plural ?? null,
          partOfSpeech: w.partOfSpeech, gender: w.gender ?? null, ipa: w.phonetic, gloss: w.gloss,
          example: w.example, audio: audio(said.utteranceId, said.text)};
      });
      const practice = ['primary', 'transfer'].map(ctx => {
        const a = m.assessment[ctx];
        return {text: a.text, audio: audio(`${base}.check.${ctx}`, a.text), question: a.question, answers: a.answers,
          grammar: a.grammar, vocabulary: a.vocabulary, writing: a.writing};
      });
      lessons.push({
        id: row.intentId, position: row.position, title: row.title, isReview: row.isReview,
        unit: {id: row.phaseId, title: row.phaseTitle},
        canDo: row.canDo ?? null, focus: row.focus ?? null,
        sentence: {...m.sentence, audio: audio(`${base}.sentence`, m.sentence.text)},
        words,
        grammar: {...m.grammar, table: m.grammar.table ?? null, caution: m.grammar.caution ?? null,
          examples: m.grammar.examples.map((e, i) => ({...e, audio: audio(`${base}.grammar.${i + 1}`, e.text)}))},
        practice,
      });
    }
    await mkdir(path.join(root, 'data', course), {recursive: true});
    await writeFile(path.join(root, 'data', course, `${level}.json`), JSON.stringify({course, level, lessons}, null, 1) + '\n');
    counts[`${course}.${level}`] = lessons.length;
  }
}

let bytes = 0;
for (const asset of new Set(used)) {
  const to = path.join(root, 'docs/audio', asset.lang, `${asset.id}.mp3`);
  await mkdir(path.dirname(to), {recursive: true});
  const from = path.join(game, asset.delivery.path);
  if (!existsSync(from)) throw new Error(`Missing recording file ${asset.delivery.path}`);
  await copyFile(from, to);
  bytes += asset.delivery.bytes;
}
await writeFile(path.join(root, 'data/voices.json'), JSON.stringify(voices, null, 1) + '\n');
console.log(counts, `${new Set(used).size} recordings, ${(bytes / 1048576).toFixed(1)} MB`);
