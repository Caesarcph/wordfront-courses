// Draws the pictures a shared link shows (1200 by 630), one per course and explanation language, into site/share/.
// Run it only when the design or a title changes; tools/build.mjs copies the finished files.
//   node tools/share-images.mjs        needs Chrome or Edge; set CHROME to its path if it is not found
import {mkdir, mkdtemp, writeFile, readFile, rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {UI, COURSES, T} from './strings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!chrome) throw new Error('No Chrome or Edge found: set CHROME to its path');
const ORDER = ['fr', 'en', 'es', 'de'];
const COLOUR = {fr: ['#2b3fa8', '#fff'], en: ['#a8243a', '#fff'], es: ['#e8b321', '#1b1f1c'], de: ['#17695a', '#fff']};
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const first = {};
for (const c of ORDER) first[c] = JSON.parse(await readFile(path.join(root, 'data', c, 'a1.json'), 'utf8')).lessons[0].sentence.text;

const base = `*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#fafaf7;color:#1b1f1c;font-family:"Segoe UI","Microsoft YaHei",system-ui,sans-serif}
.serif{font-family:"Sitka Text",Cambria,Georgia,serif}`;
const home = u => `<style>${base}
.top{height:330px;padding:58px 64px 0}.brand{font-size:30px;font-weight:600}h1{font-size:${u === 'zh-CN' ? 72 : 58}px;line-height:1.15;letter-spacing:-.02em;margin-top:26px;max-width:1040px;text-wrap:balance}
.shelf{display:flex;height:300px}.shelf div{flex:1;padding:34px 32px}.shelf b{font-size:50px;font-weight:400;display:block}.shelf span{font-size:25px}</style>
<div class="top"><p class="brand">${esc(T.site[u])}</p><h1>${esc(T.homeTitle[u])}</h1></div>
<div class="shelf">${ORDER.map(c => `<div style="background:${COLOUR[c][0]};color:${COLOUR[c][1]}"><b class="serif">${COURSES[c].endonym}</b><span>${esc(COURSES[c].name[u])}</span></div>`).join('')}</div>`;
const course = (c, u) => `<style>${base}body{background:${COLOUR[c][0]};color:${COLOUR[c][1]};padding:58px 64px;display:flex;flex-direction:column}
.brand{font-size:30px;font-weight:600}h1{font-size:150px;font-weight:400;line-height:1.05;letter-spacing:-.02em;margin-top:20px}.name{font-size:38px;margin-top:6px}
.line{margin-top:auto;font-size:44px;line-height:1.3}.meta{border-top:2px solid;margin-top:28px;padding-top:20px;font-size:30px;font-weight:600}</style>
<p class="brand">${esc(T.site[u])}</p><h1 class="serif">${COURSES[c].endonym}</h1>${u === c ? '' : `<p class="name">${esc(COURSES[c].name[u])}</p>`}
<p class="line serif">${esc(first[c])}</p><p class="meta">${esc(T.lessons90[u])}</p>`;

const work = await mkdtemp(path.join(os.tmpdir(), 'share-'));
const to = path.join(root, 'site/share');
await mkdir(to, {recursive: true});
try {
  for (const u of UI) for (const c of ['home', ...ORDER]) {
    const page = path.join(work, 'page.html'), png = path.join(to, `${c}-${u}.png`);
    await writeFile(page, `<!doctype html><html lang="${u}"><meta charset="utf-8">${c === 'home' ? home(u) : course(c, u)}</html>`);
    await promisify(execFile)(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630',
      `--user-data-dir=${path.join(work, 'profile')}`, `--screenshot=${png}`, pathToFileURL(page).href]);
    if (!existsSync(png)) throw new Error('No picture for ' + png);
  }
} finally { await rm(work, {recursive: true, force: true, maxRetries: 5, retryDelay: 300}); }
console.log(`${UI.length * (ORDER.length + 1)} pictures in site/share`);
