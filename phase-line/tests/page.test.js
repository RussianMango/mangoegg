// The page and the scripts have to agree on names, in both the computer and the phone layout.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const root = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8'), html = read('index.html');
test('every element the scripts look up by a fixed name is on the page, once', () => {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), made = new Set(['state', 'mh', 'ms', 'sup']); assert.equal(new Set(ids).size, ids.length, 'an id is used twice');
  for (const f of ['main', 'hud', 'theatre', 'phone']) for (const [, id] of read(`js/${f}.js`).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.includes(id) || made.has(id), `${f}.js looks for ${id}`); });
test('the phone layout never touches the computer layout', () => {
  const css = read('css/phone.css').replace(/\/\*[^]*?\*\//g, '').replace(/\{[^{}]*\}/g, '\n').replace(/@media[^{]*\{/g, '\n').replace(/\}/g, ''), own = /^#(rounds|bar|hint|aimbar|aimsay|sheet|shut|drop|whom|camptabs)|^\.(groups|squads)/;
  for (const line of css.split('\n')) for (const s of line.split(/,(?![^(]*\))/)) if (s.trim()) assert.ok(/^(body)?\.phone/.test(s.trim()) || own.test(s.trim()), `not scoped: ${s.trim()}`); });
