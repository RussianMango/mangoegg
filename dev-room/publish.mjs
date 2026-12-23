// Publishes a build to the Dev room as encrypted files. Nothing readable goes into this public repository.
//   DEV_ROOM_PASSWORD='…' node dev-room/publish.mjs <build folder>
// The build folder holds index.html, css/, js/ and img/. Only files that changed are written again.
// Never write the password in this repository, its commits or its pull requests.
import { webcrypto as crypto } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ITERATIONS = 2_000_000;   // makes every password guess slow
const PARTS = /^(index\.html|(css|js|img)\/.+\.(css|js|png|jpg|webp|mp3|json))$/;
const room = dirname(fileURLToPath(import.meta.url)), files = join(room, 'files'), lockPath = join(room, 'lock.json');
const build = process.argv[2], password = process.env.DEV_ROOM_PASSWORD;
if (!build || !password) { console.error("Usage: DEV_ROOM_PASSWORD='…' node dev-room/publish.mjs <build folder>"); process.exit(1); }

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
let salt = old && Buffer.from(old.salt, 'base64'), iterations = old?.iterations, keys = old && await keysFor(salt, iterations);
if (old) {
  const list = Buffer.from(old.list, 'base64');
  try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: list.subarray(0, 12) }, keys.seal, list.subarray(12)); }
  catch {
    if (!process.argv.includes('--new-password')) { console.error('This is not the current password. To change it, add --new-password.'); process.exit(1); }
    keys = null;
  }
}
if (!keys) { salt = crypto.getRandomValues(new Uint8Array(16)); iterations = ITERATIONS; keys = await keysFor(salt, iterations); }

const paths = (await readdir(build, { recursive: true })).map(p => p.replaceAll('\\', '/')).filter(p => PARTS.test(p)).sort();
if (!paths.includes('index.html')) { console.error('No index.html in the build folder.'); process.exit(1); }
await mkdir(files, { recursive: true });
const list = {}, used = new Set();
let written = 0;
for (const path of paths) {
  const bytes = await readFile(join(build, path));
  const name = Buffer.from(await crypto.subtle.sign('HMAC', keys.name, bytes)).toString('hex').slice(0, 32) + '.bin';
  list[path] = name; used.add(name);
  if (!existsSync(join(files, name))) { await writeFile(join(files, name), await seal(keys.seal, bytes)); written++; }
}
for (const name of await readdir(files)) if (!used.has(name)) await rm(join(files, name));
await writeFile(lockPath, JSON.stringify({ salt: b64(salt), iterations, list: b64(await seal(keys.seal, Buffer.from(JSON.stringify(list)))) }) + '\n');
console.log(`${paths.length} files, ${written} new or changed.`);
