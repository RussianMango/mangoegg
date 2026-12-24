// Publishes a game to the Dev room as encrypted files. Nothing readable goes into this public repository.
//   DEV_ROOM_PASSWORD='…' node dev-room/publish.mjs <game id> <build folder> [--title 'Name'] [--cover cover.png]
// The build folder holds index.html, css/, js/ and img/. Only files that changed are written again.
// A new id adds a game to the library's shelf and needs a title and a 3:4 cover. An update keeps the ones it has.
// Never write the password in this repository, its commits or its pull requests.
import { webcrypto as crypto } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ITERATIONS = 2_000_000;   // makes every password guess slow
const PARTS = /^(index\.html|(css|js|img)\/.+\.(css|js|png|jpg|webp|mp3|json))$/;
const room = dirname(fileURLToPath(import.meta.url)), files = join(room, 'files'), lockPath = join(room, 'lock.json');
const { values: options, positionals: [id, build] } = parseArgs({ allowPositionals: true, options: { title: { type: 'string' }, cover: { type: 'string' }, 'new-password': { type: 'boolean' } } });
const password = process.env.DEV_ROOM_PASSWORD, fail = text => { console.error(text); process.exit(1); };
if (!/^[a-z0-9-]+$/.test(id ?? '') || !build || !password) fail("Usage: DEV_ROOM_PASSWORD='…' node dev-room/publish.mjs <game id> <build folder> [--title 'Name'] [--cover cover.png]");

const old = existsSync(lockPath) ? JSON.parse(await readFile(lockPath, 'utf8')) : null;
const b64 = bytes => Buffer.from(bytes).toString('base64');

async function keysFor(salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256);
  const naming = await crypto.subtle.digest('SHA-256', Buffer.concat([Buffer.from('names'), Buffer.from(raw)]));
  return {
    seal: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']),
    name: await crypto.subtle.importKey('raw', naming, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  };
}
async function seal(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return Buffer.concat([iv, Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))]);
}

// Same password as last time: keep the salt, so unchanged files keep their names. Otherwise start over.
let games = [], salt = old && Buffer.from(old.salt, 'base64'), iterations = old?.iterations, keys = old && await keysFor(salt, iterations);
if (old) {
  const list = Buffer.from(old.list, 'base64');
  try { games = JSON.parse(Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: list.subarray(0, 12) }, keys.seal, list.subarray(12)))).games; }
  catch {
    if (!options['new-password']) fail('This is not the current password. To change it, add --new-password, then publish every other game again too.');
    keys = null;
  }
}
if (!keys) { salt = crypto.getRandomValues(new Uint8Array(16)); iterations = ITERATIONS; keys = await keysFor(salt, iterations); }

const paths = (await readdir(build, { recursive: true })).map(p => p.replaceAll('\\', '/')).filter(p => PARTS.test(p)).sort();
if (!paths.includes('index.html')) fail('No index.html in the build folder.');
let game = games.find(g => g.id === id);
if (!game) { if (!options.title || !options.cover) fail(`${id} is new here, so give it a --title and a --cover.`); games.push(game = { id }); }
await mkdir(files, { recursive: true });
let written = 0;
async function store(path) {
  const bytes = await readFile(path), name = Buffer.from(await crypto.subtle.sign('HMAC', keys.name, bytes)).toString('hex').slice(0, 32) + '.bin';
  if (!existsSync(join(files, name))) { await writeFile(join(files, name), await seal(keys.seal, bytes)); written++; }
  return name;
}
if (options.title) game.title = options.title;
if (options.cover) game.cover = { file: await store(options.cover), type: extname(options.cover).slice(1) };
game.files = {};
for (const path of paths) game.files[path] = await store(join(build, path));
const used = new Set(games.flatMap(g => [g.cover.file, ...Object.values(g.files)]));
for (const name of await readdir(files)) if (!used.has(name)) await rm(join(files, name));
await writeFile(lockPath, JSON.stringify({ salt: b64(salt), iterations, list: b64(await seal(keys.seal, Buffer.from(JSON.stringify({ games })))) }) + '\n');
console.log(`${game.title}: ${paths.length} files, ${written} new or changed.`);
