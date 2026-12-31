// Turns the plain text lists beside this file into ../questions.js, ../current.js and ../nearest.js.
// Run "node build.mjs" after editing a list. It stops if a line is malformed.
import fs from 'node:fs';
const here = n => new URL(n, import.meta.url), read = n => fs.readFileSync(here(n), 'utf8').split('\n').filter(Boolean);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
const seen = new Set();
const item = (topic, line, n) => {
  const [level, q, ...rest] = line.split('|'), options = rest.slice(0, 4);
  if (!/^[123]$/.test(level) || rest.length !== n || new Set(options).size !== 4 || !/[?”]$/.test(q)) throw new Error('Bad line: ' + line);
  const id = topic + '-' + hash(q).toString(36); if (seen.has(id)) throw new Error('Repeated: ' + q); seen.add(id);
  const right = options[0]; let h = hash(q + right);             // a fixed shuffle, so rebuilding changes nothing
  for (let i = 3; i > 0; i--) { h = hash(h + 'x'); const j = h % (i + 1); [options[i], options[j]] = [options[j], options[i]]; }
  return { id, topic, level: +level, q, options, answer: options.indexOf(right), ...(n === 5 && { source: rest[4] }) };
};
const rows = l => '[\n' + l.map(x => JSON.stringify(x)).join(',\n') + '\n]';
let topic; const bank = [];
for (const l of read('bank.txt')) l[0] === '#' ? topic = l.slice(2).trim() : bank.push(item(topic, l, 4));
fs.writeFileSync(here('../questions.js'), `// General quiz questions, free of anything that dates. Made by tools/build.mjs from tools/bank.txt.\n// Works from a script tag or an import. level: 1 easy, 2 medium, 3 hard. answer: position in options.\nglobalThis.QUIZ_QUESTIONS = ${rows(bank)};\n`);
const cur = read('current.txt'), checked = cur[0].match(/\d{4}-\d\d-\d\d/)[0], news = cur.slice(1).map(l => item('current', l, 5));
fs.writeFileSync(here('../current.js'), `// Current events, each with the page it was checked against. Made by tools/build.mjs from tools/current.txt.\nglobalThis.QUIZ_CURRENT = { checked: '${checked}', questions: ${rows(news)} };\n`);
const near = read('nearest.txt').slice(1).map(l => { const [q, a, lo, hi, unit] = l.split('|'); if (!unit || !(+lo <= +a && +a <= +hi)) throw new Error('Bad line: ' + l); return { id: 'near-' + hash(q).toString(36), q, answer: +a, min: +lo, max: +hi, unit }; });
fs.writeFileSync(here('../nearest.js'), `// "Nearest wins" questions. Made by tools/build.mjs from tools/nearest.txt.\nexport const NEAREST = ${rows(near)};\n`);
const spread = [0, 0, 0, 0]; bank.forEach(b => spread[b.answer]++);
console.log(bank.length, 'questions,', news.length, 'current,', near.length, 'nearest; answers sit at', spread.join('/'));
const shots = (list, dir, exts) => read(list).slice(1).flatMap(l => {
  const [name, ...rest] = l.split('|'), file = exts.map(e => name + e).find(f => fs.existsSync(here(`../${dir}/${f}`)));
  if (!file) { console.warn('No file yet for', dir + '/' + name); return []; }
  const { id, topic, ...q } = item(dir + '-' + name, rest.join('|'), 4); return [{ id, file, ...q }];
});
const pics = shots('pictures.txt', 'pics', ['.webp']), clips = shots('sounds.txt', 'clips', ['.mp3']);
fs.writeFileSync(here('../rounds.js'), `// The picture and sound rounds. Made by tools/build.mjs from tools/pictures.txt and tools/sounds.txt.\nexport const PICTURES = ${rows(pics)};\nexport const SOUNDS = ${rows(clips)};\n`);
console.log(pics.length, 'pictures,', clips.length, 'sounds');
