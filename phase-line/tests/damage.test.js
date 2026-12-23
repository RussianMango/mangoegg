import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Sim } from '../js/sim.js'; import { createMap } from '../js/map.js'; import { UNITS, COOK, VENTS, FAULTS } from '../js/data.js';
const map = createMap(), field = (...types) => { const s = new Sim({ map }), o = s.objectives[2]; s.units = []; s.teams.forEach(t => { t.points = 0; }); const u = types.map((t, i) => s.spawn(t, 0, o.x + i * 9, o.z)); s.index(); s.events.length = 0; return [s, ...u]; };
const always = (s, f) => { const r = s.rand; s.rand = () => 0; f(); s.rand = r; };

test('every vehicle named in the damage tables is one that armies use', () => { const looks = new Set(Object.values(UNITS).map(u => u.look)); for (const k of [...Object.keys(COOK), ...VENTS]) assert.ok(looks.has(k), k); for (const p of Object.values(COOK)) assert.ok(p > 0 && p <= 1); });
test('tanks with ammunition under the crew lose their turrets; ones that vent the blast rarely do', () => {
  const lost = type => { const [s, u] = field(type); let n = 0; for (let i = 0; i < 1500; i++) if (s.ending(u, 60) === 1) n++; return n / 1500; };
  assert.ok(lost('russia.tank') > .4, 'T-90M'); assert.ok(lost('usa.tank') < .12, 'Abrams'); assert.equal(lost('usa.truck'), 0);
  const [s, u] = field('russia.tank'); assert.equal(s.ending(s.spawn('usa.rifle', 0, u.x, u.z), 60), 0);
});
test('a tank without its track cannot move until the crew has put it back, and then carries on', () => {
  const [s, u] = field('usa.tank'); always(s, () => s.cripple(u, 1, u.x, u.z + 9, true)); assert.equal(u.fault, 1); assert.ok(u.lost === 1 || u.lost === -1); assert.ok(s.events.some(e => e.t === 'fault' && e.id === u.id));
  const x = u.x, z = u.z; s.order(0, [u.id], { type: 'move', x: x - 30, z }); for (let i = 0; i < 60; i++) s.step(); assert.ok(Math.hypot(u.x - x, u.z - z) < 1, 'stays put'); assert.ok(u.orders.length, 'keeps its orders'); assert.ok(u.fix > 0, 'crew is working');
  for (let i = 0; i < 500; i++) s.step(); assert.equal(u.fault, 0); assert.ok(Math.hypot(u.x - x, u.z - z) > 10, 'drives on');
});
test('repairs wait while the crew is under fire and go faster with help', () => {
  const time = aid => { const [s, u] = field('usa.tank'); u.fault = 2; let n = 0; while (u.fault && n < 900) { if (aid) u.aid = s.tick + 9; s.mend(u); n++; } return n; }; assert.ok(time(true) * 2.5 < time(false));
  const [s, u] = field('usa.tank'); u.fault = 2; u.sup = 80; for (let i = 0; i < 100; i++) s.mend(u); assert.ok(!u.fix);
});
test('soldiers and aircraft never throw a track', () => { const [s, a, b] = field('usa.rifle', 'usa.heli'); for (let i = 0; i < 200; i++) { s.cripple(a, 1, 0, 0, true); s.cripple(b, 1, 0, 0, true); } assert.ok(!a.fault && !b.fault); });
test('each fault has its own flag, name and repair time', () => { assert.deepEqual(FAULTS.map(f => f.bit), [1, 2, 4]); for (const f of FAULTS) assert.ok(f.name && f.time > 0); });
test('wrecks remember how they ended', () => { const [s, u] = field('russia.tank'); s.ending = () => 1; s.hurt(u, 999, 0); assert.equal(s.wrecks.at(-1).k, 1); assert.equal(s.events.find(e => e.t === 'death').k, 1); });
