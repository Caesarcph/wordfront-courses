// The daily look at wordfront.ca: do the courses, the game and its account service answer? Everything it asks is
// public. Run by .github/workflows/site-health.yml, where a failure sends the maintainer an email.
//   node tools/site-health.mjs
const SITE = 'https://wordfront.ca';
const failures = [];

async function check(name, address, {expect = 200, contains, type, ...options} = {}) {
  if (failures.length >= 5) return; // enough to raise the alarm; the rest would only run into the time limit
  let why;
  for (let attempt = 1; attempt <= 3; attempt++) { // one lost packet should not wake anybody
    try {
      const reply = await fetch(address, {signal: AbortSignal.timeout(20000), ...options});
      const body = await reply.text();
      why = reply.status !== expect ? `answered ${reply.status}, expected ${expect}`
        : type && !(reply.headers.get('content-type') ?? '').includes(type) ? `sent ${reply.headers.get('content-type')}, expected ${type}`
          : contains && !body.includes(contains) ? `does not contain "${contains}"` : null;
    } catch (error) { why = error.message; }
    if (!why) return console.log('ok   ' + name);
    if (attempt < 3) await new Promise(wait => setTimeout(wait, 5000));
  }
  failures.push(name);
  console.log(`FAIL ${name}: ${why}`);
}

for (const path of ['/', '/zh', '/fr', '/es', '/de']) await check('home ' + path, SITE + path, {contains: 'id="quest"'});
for (const path of ['/duel', '/duel-zh', '/duel-fr', '/duel-es', '/duel-de']) await check('duel ' + path, SITE + path, {contains: 'id="duel"'});
for (const path of ['/daily', '/daily-zh', '/daily-fr', '/daily-es', '/daily-de']) await check('letter ' + path, SITE + path, {contains: 'id="letter"'});
for (const path of ['/test', '/test-zh', '/test-french', '/test-zh-french', '/test-fr-english', '/test-es-german', '/test-de-spanish']) await check('level test ' + path, SITE + path, {contains: 'post-page test-page'});
for (const path of ['/play-french', '/play-spanish', '/play-german', '/play-zh-french', '/play-zh-english', '/play-zh-spanish', '/play-zh-german']) await check('page of the game ' + path, SITE + path, {contains: 'class="play-page"'});
await check('calendar reminder', SITE + '/api/remind?day=20270105&time=1900&lang=en&course=fr', {type: 'text/calendar', contains: 'DTSTART:20270105T190000'});
await check('courses', SITE + '/learn/', {contains: 'class="shelf"'});
await check('a lesson', SITE + '/learn/from-zh/fr/a1/01-greet-goodbye', {contains: 'data-lesson="fr/a1/greet_goodbye"'});
await check('a recording', SITE + '/assets/runtime/audio/speech/fr/a1.fr.greet_goodbye.sentence.mp3', {type: 'audio'});
await check('the mirror', 'https://caesarcph.github.io/wordfront-courses/', {contains: 'class="shelf"'});
await check('unknown address', SITE + '/no-such-page', {expect: 404});
await check('game', SITE + '/apps/web/expedition', {contains: 'expedition'});
await check('speech checks', SITE + '/api/speech', {contains: '"enabled":true'});
// The browser's own public settings say where accounts live. Asking for keys without signing in must be refused, and
// the refusal comes from the database itself, so it shows that the database is up.
const settings = await fetch(SITE + '/apps/web/src/expedition-shop-config.js').then(r => r.text()).catch(() => '');
const service = settings.match(/supabaseUrl: '([^']+)'/)?.[1], apikey = settings.match(/publishableKey: '([^']+)'/)?.[1];
await check('sign-in service', service + '/auth/v1/health', {headers: {apikey}});
for (let n = 1; n <= 5; n++) {
  await check(`accounts ${n} of 5`, service + '/rest/v1/rpc/my_keys', {expect: 401, contains: '42501', method: 'POST', headers: {apikey, 'Content-Type': 'application/json'}, body: '{}'});
}
if (process.env.DRILL === 'true') await check('drill, meant to fail', SITE + '/', {expect: 599});

if (failures.length) { console.log(`\n${failures.length} failed: ${failures.join(', ')}`); process.exitCode = 1; }
else console.log('\nEverything answered.');
