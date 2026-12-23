import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { UNITS } from '../js/data.js';
const code = readFileSync(new URL('../js/vehicles.js', import.meta.url), 'utf8'), made = new Set([...code.matchAll(/^ {2}(\w+)\((?:col[^)]*)?\) \{/gm)].map(m => m[1]));
test('every vehicle an army fields has its own model', () => { for (const [id, u] of Object.entries(UNITS)) if (u.nation && u.move !== 'foot') assert.ok(made.has(u.look), `${id} looks like "${u.look}", which is not built`); });
test('aeroplanes keep circling and every army has an attack drone to throw', () => {
  const fixed = [...code.match(/FIXED = new Set\(\[(.+?)\]\)/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]); for (const [id, u] of Object.entries(UNITS)) if (u.nation && u.role === 'uav') assert.ok(fixed.includes(u.look) || u.look === 'quad', id);
  const thrown = [...readFileSync(new URL('../js/nations.js', import.meta.url), 'utf8').match(/striker = nation => .+/)[0].matchAll(/'(\w+)'/g)].map(m => m[1]); assert.ok(thrown.length >= 4); for (const look of [...fixed, ...thrown]) assert.ok(made.has(look), look);
});
