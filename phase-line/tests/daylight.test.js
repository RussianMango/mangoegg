import test from 'node:test'; import assert from 'node:assert/strict';
import { WHEN, MOONS, moonOf, daylight, darkness, yours, theirs, later, face, tidyClock, loss } from '../js/daylight.js';
import { Sim } from '../js/sim.js'; import { mapOf } from '../js/map.js'; import { think } from '../js/ai.js'; import { UNITS } from '../js/data.js';
import { begin, setup, rest, revive, glance, choose, strike, hourOf } from '../js/campaign.js';
const night = { h: 22, moon: 0, day: 2 }, battle = (clock, seed = 4) => new Sim({ map: mapOf('stonebridge'), seed, setup: clock && { clock } });
const run = (s, n) => { for (let i = 0; i < n; i++) { think(s, 0); think(s, 1); s.step(); s.events.length = 0; } return s; };

test('the sun rises and sets, and the moon takes four weeks to go round', () => {
  assert.equal(daylight(12), 1); assert.equal(daylight(23), 0); assert.equal(daylight(2), 0); assert.ok(daylight(5.8) > .3 && daylight(5.8) < .7);
  for (let h = 0; h < 24; h += .05) assert.ok(Math.abs(daylight(h) - daylight(h + .05)) < .06, 'no jump at ' + h);
  assert.deepEqual([1, 2, 3, 4, 5].map(w => moonOf(w).light), [1, .5, 0, .5, 1]); assert.equal(darkness(null), 0); assert.equal(darkness({ h: 12, moon: 0 }), 0); assert.equal(darkness({ h: 0, moon: 0 }), 1); assert.ok(darkness({ h: 0, moon: 1 }) < .65);
  assert.equal(face(later({ h: 22, moon: 0, day: 6 }, 3.5)), 'Mon 01:30'); assert.equal(face({ h: 5, moon: 1, day: 2 }), 'Wed 05:00');
});
test('a battle clock runs one minute of the day for each second, and not while setting up', () => {
  const s = battle(night); assert.equal(face(s.hour), 'Wed 22:00'); run(s, 1800); assert.equal(face(s.hour), 'Thu 01:00'); assert.equal(battle().hour, null);
  const c = begin({ nation: 'ukraine', enemy: 'russia', seed: 7 }); c.held.stonebridge = 0; c.threat = { from: 'halyn', to: 'stonebridge', eta: 0 }; const d = new Sim({ map: mapOf('stonebridge'), seed: 3, setup: setup(c, 'stonebridge') }); assert.ok(d.prep != null); const h = face(d.hour); run(d, 100); assert.equal(face(d.hour), h);
});
test('night shortens sight, less for thermal sights and a full moon, and a shot gives its owner away', () => {
  const s = battle(night), foot = s.units.find(u => u.team && UNITS[u.type].move === 'foot'), tank = s.units.find(u => u.team && UNITS[u.type].role === 'tank'); s.step(); assert.equal(s.dark, 1);
  const cut = (u, t) => s.sight(u, t) / UNITS[u.type].vision; assert.ok(cut(foot) > .5 && cut(foot) < .72); assert.ok(cut(tank) > cut(foot) + .1); assert.ok(cut(foot, { fired: s.tick }) > cut(foot, { fired: -99 }) + .15);
  const f = battle({ ...night, moon: 1 }); f.step(); assert.ok(f.dark < s.dark); const day = battle({ ...night, h: 12 }); day.step(); assert.equal(day.sight(foot), UNITS[foot.type].vision);
  const out = [new Uint8Array(6400), new Uint8Array(6400)]; s.fog(1, out[0]); day.fog(1, out[1]); const lit = a => a.reduce((n, v) => n + (v > 100), 0), r = lit(out[0]) / lit(out[1]); assert.ok(r < .9, 'share of the map still seen ' + r);
  for (const k in UNITS) assert.ok(loss(k) > 0 && loss(k) < .5, k);
});
test('a flare lights a circle: whoever is in it is seen as by day, by both sides, until it burns out', () => {
  const s = battle(night); s.units = []; s.index(); s.step(); const at = { x: -14, z: 160 }, far = { x: -14, z: 285 }, a = s.spawn('rifle', 1, at.x, at.z), w = s.spawn('rifle', 0, far.x, far.z), V = UNITS[w.type].vision; for (const u of [a, w]) { u.fired = -99; u.moving = true; }
  const dim = s.sight(w, a); assert.ok(dim < V * .8); assert.ok(s.strike(0, 'flare', at.x, at.z)); const before = s.fog(0, new Uint8Array(6400)).reduce((n, v) => n + (v > 100), 0); for (let i = 0; i < 45; i++) { s.step(); s.events.length = 0; } assert.equal(s.flares.length, 1);
  a.x = at.x; a.z = at.z; a.fired = -99; assert.equal(Math.round(s.sight(w, a)), V); assert.equal(Math.round(s.sight(a, { x: at.x + 8, z: at.z, fired: -99 })), V); assert.ok(Math.abs(s.sight(w, { x: at.x + 90, z: at.z, fired: -99 }) - dim) < 1, 'dark outside the circle');
  w.x = far.x; w.z = far.z; assert.ok(s.fog(0, new Uint8Array(6400)).reduce((n, v) => n + (v > 100), 0) > before, 'the lit ground shows on the map'); for (let i = 0; i < 400; i++) s.step(); assert.equal(s.flares.length, 0);
});
test('a battle saved with a flare in the air resumes exactly, and an older save without flares still loads', () => { const a = run(battle(night), 300); a.teams[0].points = 999; a.teams[0].strikeCd = {}; assert.ok(a.strike(0, 'flare', 0, 60)); run(a, 60); assert.ok(a.flares.length); const J = () => JSON.parse(JSON.stringify(a)), b = new Sim({ saved: J() }), old = J(); delete old.flares; assert.deepEqual(new Sim({ saved: old }).flares, []); run(a, 500); run(b, 500); assert.equal(JSON.stringify(a), JSON.stringify(b)); });
test('flares are for the dark only, and the enemy uses them too', () => {
  for (const c of [null, { ...night, h: 12 }]) assert.equal(battle(c).strike(0, 'flare', 0, 0), false); let n = 0; for (const seed of [1, 2, 3]) { const s = battle(night, seed); for (let i = 0; i < 2400 && s.winner == null; i++) { think(s, 0); think(s, 1); s.step(); n += s.events.filter(e => e.t === 'flare').length; s.events.length = 0; } } assert.ok(n > 0, 'flares fired ' + n);
});
test('daylight changes nothing: a midday battle matches one without a clock', () => { const a = run(battle(), 900), b = run(battle({ h: 7, moon: 0, day: 0 }), 900), k = s => JSON.stringify(s.units.map(u => [u.id, u.x, u.z, u.hp])); assert.equal(k(a), k(b)); });
test('a night battle saved and resumed goes on exactly as it would have', () => { const a = run(battle({ h: 18.5, moon: .5, day: 4 }), 700), b = new Sim({ saved: JSON.parse(JSON.stringify(a.toJSON ? a.toJSON() : a)) }); assert.equal(face(a.hour), face(b.hour)); run(a, 400); run(b, 400); assert.equal(JSON.stringify(a), JSON.stringify(b)); });
test('you choose the hour of your attack, and the enemy announces theirs', () => {
  const c = begin({ nation: 'poland', enemy: 'russia', seed: 7 }); assert.equal(setup(c, 'stonebridge').clock.h, WHEN.day.h); assert.ok(choose(c, 'night')); assert.ok(!choose(c, 'constructor')); assert.deepEqual(setup(c, 'stonebridge').clock, { h: 22, moon: 1, day: 2 }); assert.equal(yours('dusk', 3).moon, 0);
  let seen = 0; for (let i = 0; i < 60 && !c.over; i++) { const t = c.threat; if (t) { const at = strike(c), say = hourOf(at); if (!t.eta) { assert.equal(setup(c, t.to).clock.h, at.h); assert.ok(c.news.length); seen++; } else { const q = strike(c); rest(c); if (c.threat?.to === t.to && !c.threat.eta) { assert.deepEqual(strike(c), q, 'the hour does not change once announced'); assert.ok(c.news.some(n => n.includes(say)), say); } continue; } } rest(c); }
  assert.ok(seen); const all = new Set(); for (let w = 1; w < 40; w++) all.add(theirs(9, w).when); assert.equal(all.size, 4); assert.ok(MOONS.length === 4);
});
test('older campaigns and what a friend sees keep a sensible hour', () => {
  const c = JSON.parse(JSON.stringify(begin({ nation: 'usa', enemy: 'russia', seed: 7 }))); delete c.when; assert.equal((revive(c) || c).when, 'day'); const w = begin({ nation: 'usa', enemy: 'russia', seed: 7 }); w.when = 'dusk'; w.seed = 77; const g = glance({ ...w }); assert.equal(g.when, 'dusk'); assert.deepEqual(strike({ ...g, threat: null }), strike({ ...w, threat: null })); assert.equal(glance({ ...w, when: 'toString' }).when, 'day');
  assert.deepEqual(tidyClock([22, .5, 3]), { h: 22, moon: .5, day: 3 }); for (const bad of [null, 5, [1], [25, 0, 0], [1, 2, 0], [1, 0, 9], ['1', 0, 0], [NaN, 0, 0], [1, 0, 1.5]]) assert.equal(tidyClock(bad), null);
});
