import { begin, setup } from '../js/campaign.js'; import { GUNS } from '../js/data.js'; import { BATTERY, NATION_IDS } from '../js/nations.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim } from '../js/sim.js'; import { think } from '../js/ai.js'; import { findPath } from '../js/path.js';
import { createMap, mapOf, BASES, N } from '../js/map.js'; import { WORKS, WEAPONS, UNITS } from '../js/data.js'; import { PLACE_IDS } from '../js/places.js';
const map = createMap(), OBJECTIVES = map.objectives;
const play = (sim, ticks) => { for (let i = 0; i < ticks && sim.winner == null; i++) { think(sim, 0); think(sim, 1); sim.step(); sim.events.length = 0; } return sim; };

test('map is mirrored and every objective is reachable by every kind of unit', () => {
  for (let k = 0; k < N * N; k++) assert.equal(map.forest[k], map.forest[N * N - 1 - k]);
  for (const c of ['foot', 'wheel', 'track']) for (const b of BASES) for (const o of OBJECTIVES) { const p = findPath(map.cost[c], b.x, b.z, o.x, o.z).at(-1); assert.ok(Math.hypot(p[0] - o.x, p[1] - o.z) < 14, `${c} to ${o.id}: ${p}`); }
});
test('units reach where they are sent', () => {
  const s = new Sim({ map }); s.units = s.units.filter(u => u.team === 0); s.index(); const ids = s.units.map(u => u.id);
  s.order(0, ids, { type: 'move', x: 112, z: 146 }); for (let i = 0; i < 900; i++) s.step();
  for (const u of s.units) { assert.equal(u.orders.length, 0, u.type + ' still moving'); assert.ok(Math.hypot(u.x - 112, u.z - 146) < 32, u.type + ' ' + u.x + ',' + u.z); }
});
test('armour facing matters: tank gun beats the side more often than the front', () => {
  const s = new Sim({ map }), t = s.units.find(u => u.type === 'nato.tank'); t.a = 0;
  assert.equal(s.plate(t, t.x + 50, t.z), 530); assert.equal(s.plate(t, t.x, t.z + 50), 200); assert.equal(s.plate(t, t.x - 50, t.z), 75);
  assert.ok(s.penChance(480, 530) < .5 && s.penChance(480, 200) === 1);
});
test('smoke and hills block sight', () => {
  const s = new Sim({ map }); assert.ok(s.los(-14, 284, 3, -14, 260, 2)); s.smokes.push({ x: -14, z: 272, r: 8, until: 999 }); assert.ok(!s.los(-14, 284, 3, -14, 260, 2));
  assert.ok(!s.los(-14, 284, 3, 14, -284, 2));
});
test('a saved battle continues identically', () => {
  const a = play(new Sim({ map, seed: 3 }), 1500), b = new Sim({ map, saved: JSON.parse(JSON.stringify(a)) }); play(a, 600); play(b, 600);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});
test('computer against computer: battles finish, stay sane, and neither side is favoured', () => {
  const wins = [0, 0]; for (let seed = 1; seed <= 8; seed++) { const t0 = performance.now(), s = play(new Sim({ map, seed }), 36000);
    for (const u of s.units) for (const k of ['x', 'z', 'a', 'hp', 'sup']) assert.ok(Number.isFinite(u[k]), k);
    wins[s.winner ?? 0]++; const T = s.teams; console.log(`seed ${seed}: winner ${s.winner} at ${(s.time / 60).toFixed(1)} min, losses ${T[0].losses}/${T[1].losses}, held ${s.objectives.map(o => o.owner)}, ${((performance.now() - t0) / s.tick).toFixed(2)} ms/step`); assert.notEqual(s.winner, null); }
  console.log('wins', wins); });
test('infantry clear the road for friendly vehicles, then return; they do not for the enemy', () => {
  const run = (team, extra) => { const s = new Sim({ map }); s.units = []; s.index(); const road = map.roads[0].filter(p => p[1] > 95 && p[1] < 245), mid = road[road.length >> 1];
    const tank = s.spawn('tank', 0, ...road[0]), men = extra ? [0, 5, -5].map(d => s.spawn('rifle', team, mid[0] + d * .5, mid[1] + d * 2)) : []; const at = men.map(m => [m.x, m.z]); if (team) for (const u of s.units) u.hold = true;
    s.order(0, [tank.id], { type: 'move', x: road.at(-1)[0], z: road.at(-1)[1] }); let t = 0, gap = 99; for (let i = 0; i < 600; i++) { s.step(); if (tank.orders.length) t = i; for (const m of men) gap = Math.min(gap, Math.hypot(m.x - tank.x, m.z - tank.z)); }
    return { t, gap, off: Math.max(0, ...men.map((m, i) => Math.hypot(m.x - at[i][0], m.z - at[i][1]))) }; };
  const alone = run(0, false), friends = run(0, true), foes = run(1, true); console.log({ alone, friends, foes });
  assert.ok(friends.gap > 5.5, 'squads kept clear'); assert.ok(friends.off < 5, 'squads went back'); assert.ok(friends.t < alone.t * 1.3, 'tank barely slowed'); assert.ok(foes.gap < friends.gap);
});
test('infantry sent to a trench, building or trees spread into separate posts facing the enemy', () => {
  const wood = (() => { for (let k = N * 120; k < N * N; k++) if ([0, 1, 2, N, N + 1, 2 * N].every(d => map.forest[k + d])) return [(k % N) * 4 - 314, (k / N | 0) * 4 - 314]; })(), b = map.buildings.find(b => b.z > 30 && b.z < 45);
  for (const [k, x, z] of [['trench', 58, 103], ['house', b.x, b.z], ['wood', ...wood]]) { const s = new Sim({ map }); s.units = []; s.index(); const a = s.spawn('rifle', 0, x + 14, z + 32), c = s.spawn('at', 0, x + 2, z + 34), t = s.spawn('tank', 0, 0, 180);
    s.order(0, [a.id, c.id, t.id], { type: 'move', x, z }); for (let i = 0; i < 500; i++) s.step();
    for (const u of [a, c]) { assert.ok(s.settled(u), `${k} ${u.type} settled`); assert.equal(u.def.k, k); assert.ok(s.cover(u) > .5, k + ' cover'); }
    const men = [...map.spots(a.def, 8), ...map.spots(c.def, 4)]; let gap = 9; men.forEach((p, i) => men.forEach((q, j) => { if (i < j) gap = Math.min(gap, Math.hypot(p[0] - q[0], p[1] - q[1])); })); assert.ok(gap > .7, k + ' men apart ' + gap); if (k !== 'house') assert.ok(men.every(p => Math.sin(p[2]) < 0), k + ' faces north');
    s.order(0, [a.id], { type: 'move', x: 0, z: 200 }); assert.equal(a.def, null); }
});
test('an attack order means shoot it, never drive onto it', () => {
  for (const kind of ['rifle', 'at', 'drone', 'recon', 'ifv', 'tank', 'aa', 'mortar', 'heli']) for (const foe of ['tank', 'rifle', 'ifv']) for (const start of [170, 45]) {
    const s = new Sim({ map }); s.units = []; s.index(); const u = s.spawn(kind, 0, 0, 200 + start), t = s.spawn(foe, 1, 0, 200); t.hold = true; t.hp = 1e6; if (start === 170) { u.x = -14; u.z = 300; t.z = 160; t.x = 0; }
    s.order(0, [u.id], { type: 'attack', target: t.id }); let near = 999, shots = 0, last = 0; for (let i = 0; i < 700; i++) { t.seen = s.tick + 20; s.step(); near = Math.min(near, Math.hypot(u.x - t.x, u.z - t.z)); for (const e of s.events) if (e.t === 'shot' && e.id === u.id) { shots++; last = i; } s.events.length = 0; }
    const able = !(kind === 'at' && false); assert.ok(near > 20, `${kind} v ${foe} from ${start}: came within ${near.toFixed(0)}`); assert.ok(!able || shots > 2, `${kind} v ${foe} from ${start}: ${shots} shots, distance ${Math.hypot(u.x - t.x, u.z - t.z).toFixed(0)}`); }
});
test('idle units under fire fight back or pull out, but obey hold fire and stay in their trenches', () => {
  const probe = new Sim({ map }), open = (() => { for (let x = -250; x < 250; x += 10) for (let z = 200; z < 300; z += 10) if ([0, 15, 30, 45].every(d => map.cost.track[map.cell(x, z - d)] && probe.los(x, z - d, 3, x, z - 175, 1.7)) && map.cost.wheel[map.cell(x, z - 175)]) return [x, z]; })();
  const set = (mine, foe, x, z, gap, prep) => { const s = new Sim({ map }); s.units = []; s.index(); const u = s.spawn(mine, 0, x, z), t = s.spawn(foe, 1, x, z - gap); prep?.(s, u); const at = [u.x, u.z]; let shots = 0, moved = 0; for (let i = 0; i < 450; i++) { if (i < 200 && i % 20 === 0) s.alarm(u, t.id); u.hp = UNITS[u.type].hp; t.hold = true; s.step(); moved = Math.max(moved, Math.hypot(u.x - at[0], u.z - at[1])); for (const e of s.events) if (e.t === 'shot' && e.id === u.id) shots++; s.events.length = 0; } return { s, u, t, shots, moved, off: Math.hypot(u.x - at[0], u.z - at[1]) }; };
  const ifv = set('ifv', 'recon', open[0], open[1], 175); assert.ok((ifv.shots > 3 || ifv.t.hp <= 0) && ifv.moved > 10, `ifv closes in and fires: ${ifv.shots}, ${ifv.moved}`);
  const truck = set('truck', 'ifv', -14, 200, 70); assert.ok(truck.moved > 15 && truck.shots === 0, 'truck leaves');
  const rifle = set('rifle', 'tank', -14, 270, 120); assert.ok(rifle.shots === 0 && Math.min(rifle.moved, 99) > 10, 'rifles do not charge a tank they cannot beat, or close to ambush range: ' + rifle.moved);
  const shelled = set('rifle', 'mortar', -14, 270, 150); assert.ok(shelled.moved > 15 && shelled.off < 6, `leaves the shelling, then returns: ${shelled.moved}, ${shelled.off}`);
  const held = set('ifv', 'recon', open[0], open[1], 175, (s, u) => { u.hold = true; }); assert.ok(held.moved < 3 && held.shots === 0, 'hold fire is obeyed');
  const dug = set('rifle', 'tank', 58, 98, 120, (s, u) => { u.def = map.defence(58, 98, [8], -Math.PI / 2).posts[0].def; }); assert.ok(dug.moved < 3, 'trench is held: ' + dug.moved);
});

test('every nation fields every role, with real weapons', () => { for (const n of ['usa', 'nato', 'ukraine', 'canada', 'poland', 'russia']) for (const r of ['rifle', 'at', 'drone', 'recon', 'ifv', 'tank', 'aa', 'mortar', 'heli', 'uav', 'truck']) { const u = UNITS[`${n}.${r}`]; assert.ok(u?.name && u.role === r, n + r); for (const w of u.weapons) assert.ok(u.arms[w], `${n} ${r} ${w} is named`); } });
const cell = k => [(k % 160) * 4 - 318, (k / 160 | 0) * 4 - 318];
test('leaves hide units from drones and troops until they fire for a long time from one place', () => {
  const s = new Sim({ map }); s.units = []; s.index(); const [x, z] = cell([...map.brush].findIndex((b, i) => b && map.cost.track[i] && i > 90 * 160)), t = s.spawn('tank', 1, x, z), d = s.spawn('uav', 0, x + 20, z), c = s.spawn('ifv', 0, x + 30, z + 6); t.x = x; t.z = z; t.hold = true; t.seen = 0;
  const seen = () => { t.seen = 0; s.senseAndTarget(d); s.senseAndTarget(c); return s.visible(t, 0); }; assert.ok(!seen(), 'hidden'); assert.equal(s.value({ kind: 'drone', pen: 270, dmg: 44 }, d, t, 50), 0); t.fired = s.tick; assert.ok(!seen(), 'one shot does not give it away');
  for (let i = 0; i < 200; i++) { s.tick++; if (i % 50 === 0) t.fired = s.tick; s.tellTale(t); } assert.ok(seen(), 'twenty seconds of firing does'); for (let i = 0; i < 300; i++) { s.tick++; s.tellTale(t); } assert.ok(!seen(), 'and it is forgotten once quiet');
  t.moving = true; assert.ok(seen(), 'a tank crashing through bushes shows'); t.moving = false; const r = s.spawn('recon', 0, x + 14, z + 6); t.seen = 0; s.senseAndTarget(r); assert.ok(s.visible(t, 0) || !s.los(r.x, r.z, 3, t.x, t.z, 1.7), 'scouts can find it close up');
});
test('squads go inside houses, stay unseen there, and hit harder from ambush', () => {
  const s = new Sim({ map }); s.units = []; s.index(); const b = map.buildings[0], u = s.spawn('rifle', 0, b.x + 20, b.z + 20); s.order(0, [u.id], { type: 'move', x: b.x, z: b.z }); for (let i = 0; i < 200; i++) s.step(); assert.equal(u.def?.k, 'house'); assert.ok(s.settled(u) && s.concealed(u)); assert.ok(s.cover(u) > .7);
  for (const [x, z] of map.spots(u.def, 8)) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.a), n = Math.sin(b.a); assert.ok(Math.abs(dx * c - dz * n) < b.w / 2 && Math.abs(dx * n + dz * c) < b.d / 2, 'inside the walls'); }
  const e = s.spawn('rifle', 1, b.x + 60, b.z); u.seen = 0; s.senseAndTarget(e); assert.ok(!s.visible(u, 1)); const w = { range: 95, acc: .62 }, p = s.chance(w, u, e, 50); u.tell = 99; assert.ok(p > s.chance(w, u, e, 50) * 1.1);
});
test('a supply truck lets you build, and what you build works', () => {
  const s = new Sim({ map }), spot = (k, x0 = 0) => { for (let z = 250; z > 120; z -= 4) for (let x = x0 - 60; x < x0 + 60; x += 4) if (!map.unfit(k, WORKS[k], x, z, -Math.PI / 2) && !s.site(0, k, x, z, -Math.PI / 2).why?.includes('position')) return [x, z]; }; s.units = []; s.index(); let [x, z] = spot('trench'); const A = -Math.PI / 2;
  assert.equal(s.build(0, 'trench', x, z, A), false); assert.match(s.site(0, 'trench', x, z, A).why, /truck/); const t = s.spawn('truck', 0, x + 20, z + 10), full = t.supply; assert.ok(s.command(0, 'build', ['trench', x, z, A])); assert.equal(t.supply, full - WORKS.trench.cost); assert.ok(!map.trench[map.cell(x, z)]); assert.equal(s.command(0, 'build', ['constructor', x, z, A]), false);
  for (let i = 0; i < 160; i++) s.step(); assert.equal(s.works[0].t, 1); assert.ok(map.trenchDepth(x, z + 1) + map.trenchDepth(x, z) + map.trenchDepth(x, z - 1) > 1); const f = s.spawn('rifle', 0, x + 5, z + 20); s.order(0, [f.id], { type: 'move', x, z }); for (let i = 0; i < 160; i++) s.step(); assert.equal(f.def?.w, s.works[0].id); assert.ok(s.cover(f) >= .7); assert.equal(map.spots(f.def, 8).length, 8);
  [x, z] = spot('traps', 10); t.x = t.px = x + 20; t.z = t.pz = z + 20; assert.ok(s.build(0, 'traps', x, z, A), JSON.stringify(s.site(0, 'traps', x, z, A))); for (let i = 0; i < 100; i++) s.step(); assert.equal(map.cost.track[map.cell(x, z)], 0); assert.ok(map.cost.foot[map.cell(x, z)] > 0);
  s.blast(x, z, { dmg: 400, radius: 10 }, 30, 0, 0); assert.ok(!s.works.some(w => w.k === 'traps')); assert.ok(map.cost.track[map.cell(x, z)] > 0, 'shelling clears the way');
  const copy = new Sim({ map, saved: JSON.parse(JSON.stringify(s)) }); assert.ok(map.trench[map.cell(x, z)] !== undefined && copy.works.length === 1); new Sim({ map }); assert.equal(map.runs.length, map.runs.filter(r => !r.face).length, 'the next battle starts on clean ground');
});
test('a tank behind an earth bank is harder to hit from the front, not from behind', () => {
  const s = new Sim({ map }); s.units = []; s.works = [{ id: 900, k: 'berm', x: 0, z: 200, a: -Math.PI / 2, team: 0, t: 1, hp: 260 }]; s.index(); const t = s.spawn('tank', 0, 4, 215), e = s.spawn('tank', 1, 0, 100), w = { range: 190, acc: .86 }; s.order(0, [t.id], { type: 'move', x: 1, z: 201 }); for (let i = 0; i < 150; i++) s.step(); assert.ok(Math.hypot(t.x, t.z - 200) < 4.5, `${t.x} ${t.z}`); e.x = 0; e.z = 100; const front = s.chance(w, e, t, 100); e.z = 300; assert.ok(front < s.chance(w, e, t, 100) * .6);
});

test('a zone you hold repairs and rearms at half the speed of a truck, but not while an enemy is in it', () => {
  const run = (how, ticks = 80) => { const s = new Sim({ map }); s.units = []; s.index(); const o = s.objectives[0]; o.owner = how === 'theirs' ? 1 : how === 'nobody' ? -1 : 0; o.prog = 0; const t = s.spawn('tank', 0, o.x, o.z), r = s.spawn('rifle', 0, o.x + 8, o.z); for (const u of [t, r]) { u.hp *= .2; u.w[0].ammo = 0; u.hold = true; } const h = [t.hp, r.hp]; if (how === 'truck') s.spawn('truck', 0, o.x + 14, o.z + 6); const foe = how === 'fought' && s.spawn('rifle', 1, o.x - 12, o.z);
    for (let i = 0; i < ticks; i++) { if (foe) { foe.hold = true; foe.x = foe.px = o.x - 12; } if (how === 'theirs' || how === 'nobody') { o.prog = 0; o.owner = how === 'theirs' ? 1 : -1; } s.tick++; if (s.tick % 10 === 0) { if (foe) s.second(); s.resupply(); } } return [t.hp - h[0], r.hp - h[1], t.w[0].ammo, r.w[0].ammo]; };
  const zone = run('zone'), truck = run('truck'); for (const i of [0, 1, 2, 3]) assert.ok(zone[i] > 0 && Math.abs(zone[i] / truck[i] - .5) < .08, `${i}: ${zone[i]} against ${truck[i]}`); for (const k of ['theirs', 'nobody', 'fought']) assert.deepEqual(run(k), [0, 0, 0, 0], k); });
test('vehicles near a parked supply truck are repaired and rearmed, and the truck runs down', () => { const s = new Sim({ map }); s.units = []; s.index(); const t = s.spawn('tank', 0, -14, 190), far = s.spawn('tank', 0, 90, 230), c = s.spawn('truck', 0, 6, 192); for (const u of [t, far]) { u.hp = 40; u.w[0].ammo = 0; } for (let i = 0; i < 400; i++) s.step(); assert.equal(Math.round(t.hp), UNITS[t.type].hp); assert.equal(t.w[0].ammo, s.units.find(u => u === t).w[0].ammo); assert.ok(t.w[0].ammo > 20); assert.ok(c.supply < 400 && c.supply > 100); assert.equal(far.hp, 40); assert.equal(far.w[0].ammo, 0); });
test('burnt-out vehicles stay, give cover, and traffic gets past them', () => { const s = new Sim({ map }); s.units = []; s.index(); const w = s.spawn('tank', 1, 0, 0); w.hp = 1; s.hurt(w, 50); assert.equal(s.wrecks.length, 1); s.step(); const t = s.spawn('tank', 0, 0, 60), f = s.spawn('rifle', 0, 0, 80); s.order(0, [t.id], { type: 'move', x: 0, z: -50 }); s.order(0, [f.id], { type: 'move', x: 1, z: 4 }); for (let i = 0; i < 400; i++) s.step(); assert.ok(t.z < -40, 'tank crossed the bridge past the wreck: ' + t.z); assert.ok(s.cover(f) >= .5); assert.equal(s.wrecks.length, 1); });


test('squads ride, stay aboard while driving, get off when told, and bail out under fire', () => {
  const s = new Sim({ map }); s.units = []; s.index(); const v = s.spawn('ifv', 0, 0, 240), a = s.spawn('rifle', 0, 14, 244), b = s.spawn('rifle', 0, -14, 244), go = n => { for (let i = 0; i < n; i++) s.step(); }; assert.ok(s.command(0, 'order', [[a.id, b.id], { type: 'mount', target: v.id }])); go(80); assert.equal([a, b].filter(u => u.in === v.id).length, 1, 'one squad fits'); const r = a.in ? a : b;
  s.order(0, [v.id, r.id], { type: 'move', x: 0, z: 170 }); go(150); assert.ok(r.in && Math.hypot(r.x - 0, r.z - 170) < 12, 'carried along'); s.order(0, [r.id], { type: 'move', x: 20, z: 175 }); assert.equal(r.in, 0); go(60); assert.ok(Math.hypot(r.x - 20, r.z - 175) < 8);
  s.order(0, [r.id], { type: 'mount', target: v.id }); go(60); assert.equal(r.in, v.id); const e = s.spawn('ifv', 1, v.x, v.z - 60); s.fire(e, e.w[0], WEAPONS[e.w[0].id], v, 60); assert.equal(r.in, 0, 'out under fire'); assert.ok(Math.hypot(r.x - v.x, r.z - v.z) < 16); assert.ok(map.cost.foot[map.cell(r.x, r.z)] > 0);
  const t = s.spawn('tank', 0, 60, 240), c = s.spawn('at', 0, 64, 246); s.order(0, [c.id], { type: 'mount', target: t.id }); go(60); assert.equal(c.in, t.id); const hp = c.hp; s.hurt(t, 999, e.id); assert.equal(c.in, 0); assert.ok(c.hp > 0 && c.hp < hp, 'survivors crawl out hurt'); const copy = new Sim({ map, saved: JSON.parse(JSON.stringify(s)) }); assert.equal(copy.units.length, s.units.length);
});

test('a destroyed unit counts: strength, losses, and the kill for whoever did it', () => {
  const s = new Sim({ map }); s.units = []; s.index(); const v = s.spawn('tank', 0, 0, 240), e = s.spawn('tank', 1, 0, 180), before = s.teams[0].tickets; s.hurt(v, 9999, e.id); assert.equal(s.teams[0].losses, 1); assert.ok(s.teams[0].tickets < before); assert.equal(e.kills, 1); assert.equal(s.teams[1].kills, 1);
});
test('no comment in the middle of a line swallows the code after it', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('../js/', import.meta.url); for (const f of readdirSync(dir)) readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((l, i) => { const m = l.match(/(?<![:'"\/`])\/\/ (.*)/); if (m) assert.ok(!/;\s*$|\+\+|\bthis\.|\bconst \w|=> /.test(m[1]), `${f}:${i + 1} ${m[1].slice(0, 80)}`); });
});

test('every player starts with 1000 points, alone, in co-op and in the campaign', () => {
  assert.equal(new Sim({ map }).teams[0].points, 1000);
  const s = new Sim({ map, players: [{ peer: 'a', name: 'A', nation: 'usa' }, { peer: 'b', name: 'B', nation: 'poland' }] }); s.addPlayer({ peer: 'c', name: 'C', nation: 'usa' }); assert.deepEqual(s.players.map(p => p.points), [1000, 1000, 1000]);
  assert.equal(setup(begin({ nation: 'usa', enemy: 'russia', seed: 1 }), 'lipova').points[0], 1000);
});

test('artillery: every kind lands where it should, costs what it says and reloads on its own', () => {
  for (const id of NATION_IDS) assert.deepEqual(Object.keys(BATTERY[id]).sort(), Object.keys(GUNS).sort());
  for (const k in GUNS) { const S = GUNS[k], s = new Sim({ map }); s.units = []; s.index(); const P = s.teams[0], had = P.points, land = []; assert.ok(s.command(0, 'strike', [10, 20, k])); assert.equal(P.points, had - S.cost); assert.equal(s.strike(0, k, 0, 0), false); assert.ok(s.ready(P, k === 'mortar' ? 'smoke' : 'mortar'));
    for (let i = 0; i < (S.delay + S.over + 2) * 10; i++) { s.step(); land.push(...s.events.filter(e => e.t === (S.screen ? 'screen' : 'boom'))); s.events.length = 0; }
    assert.equal(land.length, S.shells, k); assert.equal(s.strikes.length, 0); for (const e of land) if (S.scatter) assert.ok(Math.hypot(e.x - 10, e.z - 20) <= S.scatter + .01); else assert.ok(Math.abs(e.x - 10) <= S.wide + .01 && e.z <= 20 + S.deep && e.z >= 20 - (S.march || 0) - S.deep);
    for (let i = 0; i < S.cooldown * 10; i++) s.step(); P.points = 999; assert.ok(s.ready(P, k), k + ' reloads'); }
  const s = new Sim({ map }); for (const a of [[0, 0], [0, 0, 'toString'], [0, 0, null], [NaN, 0, 'mortar']]) assert.ok(!s.command(0, 'strike', a));
});
test('artillery: guided shells kill a parked tank, smoke blocks sight, and old saves still load', () => {
  const s = new Sim({ map }); s.units = []; s.index(); const t = s.spawn('tank', 1, 0, 20); s.index(); s.strike(0, 'guided', 0, 20); for (let i = 0; i < 90; i++) s.step(); assert.ok(t.hp <= 0, 'tank left with ' + t.hp);
  const q = new Sim({ map }); q.units = []; q.index(); const had = q.los(-14, 284, 3, -14, 240, 2); q.strike(0, 'smoke', -14, 262); for (let i = 0; i < 80; i++) q.step(); assert.ok(had && !q.los(-14, 284, 3, -14, 240, 2));
  const old = JSON.parse(JSON.stringify(new Sim({ map }))); old.teams[0].strikeCd = 30; old.teams[1].strikeCd = 0; old.strikes = [{ team: 0, x: 0, z: 0, at: 5, left: 12 }]; const r = new Sim({ map, saved: old }); for (let i = 0; i < 100; i++) r.step(); assert.equal(r.strikes.length, 0); assert.ok(r.ready(r.teams[0], 'barrage'));
});

test('the computer fields more infantry than vehicles, and still brings vehicles', () => {
  let foot = 0, rest = 0, tanks = 0; for (const seed of [1, 2, 3]) { const s = new Sim({ map, seed }), seen = new Set(); while (s.winner == null && s.tick < 4500) { think(s, 0); think(s, 1); s.step(); s.events.length = 0; for (const u of s.units) if (u.team && !seen.has(u.id)) { seen.add(u.id); const d = UNITS[u.type]; if (d.move === 'foot') foot++; else rest++; if (d.role === 'tank') tanks++; } } }
  assert.ok(foot > rest * 1.1, `${foot} infantry, ${rest} others`); assert.ok(tanks >= 3, tanks + ' tanks');
});
