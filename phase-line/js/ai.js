// Computer commander. Plays by the player's rules: same orders, same fog, same shop.
import { UNITS, WEAPONS, GUNS, RULES } from './data.js';
import { BASES } from './map.js'; import { HQ } from './base.js'; import { goalOf } from './lead.js'; import { remember, raid, flank, giveGround, stalled, huntDrones } from './tactics.js';
// How many of each the commander likes to have, compared with the others. Infantry carry the line and vehicles back them up.
const MIX = { rifle: 19, tank: 3.4, ifv: 3, at: 4, recon: 1.1, mortar: 1.4, truck: 1, heli: 1.1, aa: .8, drone: 2.6, uav: .8 };
const R = u => UNITS[u.type].role;
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// What the force is shortest of, leaning towards answers to what has been seen.
function choose(sim, force, foes) { const have = {}; for (const u of force) have[R(u)] = (have[R(u)] || 0) + 1; const mix = { ...MIX }; if (foes.some(f => R(f) === 'heli')) mix.aa += 2.5;
  if (foes.filter(f => R(f) === 'tank').length > 1) { mix.at += 2; mix.tank += 1; } if (foes.filter(f => UNITS[f.type].move === 'foot').length > 2) { mix.ifv += 1; mix.mortar += 1; }
  return Object.keys(mix).map(k => [k, ((have[k] || 0) + .6 + sim.rand() * .5) / mix[k]]).sort((a, b) => a[1] - b[1])[0][0]; }

// help: set when it only looks after the units of players who are fighting in first person (aide.js). It then leaves artillery and field works to them.
export function think(sim, team, help) {
  if (sim.tick % 20 !== team * 10 || sim.winner != null || sim.prep != null) return;
  sim.hold(); const T = sim.teams[team], A = T.ai ??= { job: {}, want: null, target: null }, mine = sim.units.filter(u => u.team === team && !UNITS[u.type].fixed && (!help || help.takes(u))), foes = sim.units.filter(u => u.team !== team && u.seen > sim.tick), base = BASES[team];
  const known = remember(sim, team, A, mine, foes);
  // Shop.
  if (!help) { A.want ??= choose(sim, [...mine, ...T.queue], foes); if (sim.buy(team, A.want)) A.want = null; }
  else for (const o of help.owners) { const W = A.wants ??= {}, his = q => (q.team ?? team) === team && q.owner === o && !UNITS[q.type].fixed; W[o] ??= choose(sim, [...sim.units, ...T.queue].filter(his), foes); if (sim.buy(team, W[o], o)) W[o] = null; }
  // Artillery: rockets for a crowd, howitzers for a group, a guided shell for a parked tank, mortars for a few men.
  const gun = (k, spare = 1.3) => !help && sim.ready(T, k) && T.points > GUNS[k].cost * spare, clear = (p, r) => !mine.some(u => D(u, p) < r), still = foes.filter(f => !f.moving && !UNITS[f.type].alt);
  const crowd = still.map(f => ({ f, n: still.filter(g => D(f, g) < 24).length, wide: still.filter(g => D(f, g) < 44).length })).sort((a, b) => b.n - a.n)[0];
  if (crowd) { const { f, n, wide } = crowd, tank = still.find(u => R(u) === 'tank' && u.hp > UNITS[u.type].hp * .4 && clear(u, 16));
    if (wide >= 6 && gun('rockets') && clear(f, 66)) sim.strike(team, 'rockets', f.x, f.z); else if (n >= 3 && gun('barrage') && clear(f, 42)) sim.strike(team, 'barrage', f.x, f.z);
    else if (tank && gun('guided', 1.8)) sim.strike(team, 'guided', tank.x, tank.z); else if (n >= 2 && UNITS[f.type].move === 'foot' && gun('mortar', 3) && clear(f, 28)) sim.strike(team, 'mortar', f.x, f.z); }

  // Flares: in the dark, light up known enemies that several of ours could see and shoot by it, but never our own men.
  if (sim.dark > .5 && gun('flare', 3)) { const armed = mine.filter(u => u.w.length && !u.in), at = known.filter(k => !k.air && !sim.glow(k.x, k.z) && clear(k, 46)).map(k => ({ k, n: armed.filter(u => D(u, k) < 150).length })).sort((a, b) => b.n - a.n)[0]; if (at && at.n >= 3 && sim.rand() < .25) sim.strike(team, 'flare', at.k.x, at.k.z); }
  huntDrones(sim, team, A, mine, gun);
  // Fire from someone nobody can see: after a few hits, shell the trees or houses it seems to come from.
  if (gun('barrage', 1)) { const n = {}; for (const u of mine) if (u.hit && !u.hit.remote && sim.tick - u.hit.at < 80) { const b = sim.byId.get(u.hit.by); if (b && !sim.visible(b, team)) (n[b.id] ??= { x: b.x, z: b.z, n: 0 }).n++; } const s = Object.values(n).sort((a, b) => b.n - a.n)[0]; if (s && s.n >= 2 && sim.rand() < .12 && !mine.some(u => D(u, s) < 38)) sim.strike(team, 'barrage', s.x + (sim.rand() - .5) * 24, s.z + (sim.rand() - .5) * 24); }

  const fighters = [], rides = A.rides ??= {}, rest = A.rest ??= {};
  // Worn units recover in the nearest quiet zone they hold, or at base if that is closer.
  const quiet = o => o.owner === team && !o.contested && !foes.some(f => D(f, o) < 80), refuge = u => UNITS[u.type].alt ? null : sim.objectives.filter(o => quiet(o) && D(o, u) < D(u, base)).sort((a, b) => D(a, u) - D(b, u))[0];
  for (const u of mine) { const d = UNITS[u.type], low = u.hp < d.hp * .38 || R(u) !== 'uav' && u.w.some((s, i) => i === 0 && s.ammo < WEAPONS[s.id].ammo * .08);
    if (u.broken || u.in || u.orders[0]?.type === 'mount') continue;
    const lost = A.job[u.id] === 'home' && rest[u.id] && !quiet(sim.objectives.find(o => o.id === rest[u.id]));
    if ((low || lost) && D(u, base) > RULES.baseRadius) { if (A.job[u.id] !== 'home' || lost) { const o = refuge(u), a = u.id * 2.4, to = o ? { x: o.x + Math.cos(a) * o.r * .5, z: o.z + Math.sin(a) * o.r * .5 } : base; A.job[u.id] = 'home'; rest[u.id] = o?.id || 0; if (sim.tick - u.fired < 50) sim.popSmoke(team, [u.id]); sim.order(team, [u.id], { type: 'move', x: to.x, z: to.z }); } continue; }
    if (A.job[u.id] === 'home') { if (u.hp < d.hp * .85) continue; delete A.job[u.id]; delete rest[u.id]; }
    if (R(u) === 'truck') { if (u.supply < 40) sim.order(team, [u.id], { type: 'move', x: base.x, z: base.z }); else if (!u.orders.length) { const need = (help ? sim.units.filter(m => m.team === team && !UNITS[m.type].fixed) : mine).filter(m => m.w.length && !m.moving && D(m, base) > 90).sort((a, b) => a.hp / UNITS[a.type].hp - b.hp / UNITS[b.type].hp)[0]; dig(u); if (need && D(need, u) > 34 && !foes.some(f => D(f, need) < 90)) sim.order(team, [u.id], { type: 'move', x: need.x + (base.x - need.x) * .08, z: need.z + (base.z - need.z) * .08 }); } continue; }
    fighters.push(u); }
  // Garrisons: one unit stays on each held objective, infantry preferred.
  const threat = o => foes.filter(f => D(f, o) < 95).reduce((s, f) => s + UNITS[f.type].cost, 0), taken = new Set();
  const near = (o, list) => list.filter(u => !taken.has(u.id)).sort((a, b) => D(a, o) + UNITS[a.type].cost * .5 - D(b, o) - UNITS[b.type].cost * .5);
  // The base comes first: whatever is closest turns back when it is attacked.
  const home = { id: 'home', x: base.x, z: base.z, r: HQ.r }, peril = threat(home) + (sim.bases[team].hot ? 200 : 0); if (peril > 60) for (const u of near(home, fighters.filter(u => !['uav', 'mortar'].includes(R(u)))).slice(0, 2 + Math.ceil(peril / 110))) { taken.add(u.id); send(u, home, sim.bases[team].hot ? 'hq' : 'ghq'); }
  // Ground that has just been lost is worth taking back at once, before the enemy digs in.
  A.gone ??= {}; A.had ??= {}; for (const o of sim.objectives) { if (A.had[o.id] && o.owner !== team) A.gone[o.id] = sim.tick; A.had[o.id] = o.owner === team; }
  for (const o of sim.objectives) if (o.owner === team && !(help && threat(o) <= 150 && sim.units.some(u => u.team === team && !u.lead && !u.in && !UNITS[u.type].fixed && !UNITS[u.type].alt && !help.takes(u) && u.w.length && !u.orders.length && D(u, o) < o.r + 14))) for (const u of near(o, fighters.filter(u => !['heli', 'uav', 'drone', 'mortar'].includes(R(u)))).slice(0, threat(o) > 150 ? 3 : 1)) { taken.add(u.id); send(u, o, 'g' + o.id); }
  // Everyone else forms the main effort, plus a small detachment for undefended ground.
  const open = sim.objectives.filter(o => o.owner !== team);
  let free = fighters.filter(u => !taken.has(u.id)); if (!free.length) return;
  const tired = stalled(sim, team, A, A.target), score = o => (tired(o.id) ? 220 : 0) + (sim.tick - (A.gone?.[o.id] ?? -999) < 450 ? -90 : 0) + D(o, base) * .8 + threat(o) * .35 + free.reduce((s, u) => s + D(u, o), 0) / free.length + (A.target === o.id ? -70 : 0) + (Math.hypot(o.x, o.z) < 40 ? -30 : 0) - (help ? Math.max(0, ...help.led.map(u => 320 - D(u, o) * 1.6)) : 0); /* go where the player is fighting */
  open.sort((a, b) => score(a) - score(b));
  // With most of the ground in hand, go for their base. Once started, see it through unless the ground is lost again.
  const held = sim.objectives.filter(o => o.owner === team).length, all = sim.objectives.length; A.storm = fighters.length >= (A.storm ? 4 : 8) && held >= all * (A.storm ? .4 : .6) && held > sim.objectives.filter(o => o.owner === 1 - team).length; if (A.storm || !open.length) open.unshift({ id: 'base', x: BASES[1 - team].x, z: BASES[1 - team].z, r: HQ.r });
  // The player on foot has pointed somewhere: that is where the main effort goes.
  const goal = help && goalOf(sim, help.led); if (goal) { const o = sim.objectives.find(o => D(o, goal) < o.r + 12) || { id: 'p' + goal.at, x: goal.x, z: goal.z, r: 18 }; if (open.includes(o)) open.splice(open.indexOf(o), 1); open.unshift(o); }
  const [main, side] = open; A.target = main.id;
  const split = side && free.length > 4 && threat(side) < 200 ? near(side, free.filter(u => R(u) !== 'tank' && R(u) !== 'mortar')).slice(0, Math.floor(free.length / (goal ? 5 : 3))) : [];
  const busy = raid(sim, team, A, free, known, main, gun); free = free.filter(u => !busy.has(u.id)); giveGround(sim, team, A, free, known); const round = flank(sim, team, A, free, known); free = free.filter(u => !round.has(u.id) && u.orders[0]?.auto !== 'cover');
  const near2 = fighters.filter(u => D(u, main) < 130).length;
  // Fresh infantry far from the fight ride there in a fighting vehicle, which drops them just short of it.
  for (const v of mine) { if (R(v) !== 'ifv') continue; const cargo = sim.riders(v); if (cargo.length && (D(v, main) < main.r + 45 || foes.some(f => D(f, v) < 120))) sim.dismount(team, [v.id]);
    else if (!cargo.length && !rides[v.id] && D(v, base) < 90 && D(v, main) > 170) { const u = free.find(u => R(u) === 'rifle' && D(u, v) < 45 && !u.orders.some(o => o.type === 'mount')); if (u) { rides[v.id] = sim.tick + 90; sim.order(team, [v.id], { type: 'stop' }); sim.order(team, [u.id], { type: 'mount', target: v.id }); delete A.job[v.id]; delete A.job[u.id]; } } }
  for (const u of free) { if (u.orders[0]?.type === 'mount' || rides[u.id] > sim.tick && !sim.riders(u).length) continue; const o = split.includes(u) ? side : main;
    // Hold just short of a defended objective until enough friends have caught up.
    if (o === main && !goal && threat(o) > 250 && near2 < 4 && D(u, o) > 130) { const k = 125 / D(base, o); send(u, { id: 'r' + o.id, x: o.x + (base.x - o.x) * k, z: o.z + (base.z - o.z) * k, r: 20 }, 'r' + o.id); } else send(u, o, 'a' + o.id); }

  // Somewhere to lie in wait near an objective: a built position, a house, or trees. Each place takes one unit.
  function nest(u, o) { const foot = UNITS[u.type].move === 'foot', used = A.nest ??= {}, m = sim.map, R2 = o.r + 14, list = []; if (UNITS[u.type].alt || !u.w.length) return null; for (const k in used) if (!sim.byId.has(+k) || A.job[k]?.[0] !== 'g') delete used[k];
    for (const w of sim.works) if (w.t >= 1 && w.team === team && D(w, o) < R2 + 12 && (foot ? ['trench', 'bags', 'bunker'] : ['berm']).includes(w.k)) list.push([D(w, o) - 60, w.x, w.z, 'w' + w.id]);
    if (foot) { m.buildings.forEach((b, i) => { if (b.kind !== 'tank' && D(b, o) < R2) list.push([D(b, o) + 10 * sim.rand(), b.x, b.z, 'b' + i]); }); for (let q = 0; q < 10; q++) { const a = q * .628, x = o.x + Math.cos(a) * o.r, z = o.z + Math.sin(a) * o.r; if (m.forest[m.cell(x, z)]) list.push([o.r + 12 * sim.rand(), x, z, 'f' + q + o.id]); } } else m.thicket(o.x, o.z, 3).forEach(([x, z], i) => { if (Math.hypot(x - o.x, z - o.z) < o.r + 10) list.push([i, x, z, 't' + i + o.id]); });
    const taken = new Set(Object.entries(used).filter(([k]) => +k !== u.id).map(e => e[1])), p = list.filter(l => !taken.has(l[3])).sort((a, b) => a[0] - b[0])[0]; if (!p) return null; used[u.id] = p[3]; return [p[1], p[2]]; }
  // An idle truck near a held objective puts up something to fight from, facing the enemy.
  function dig(u) { if (help || u.supply < 200 || u.moving || (A.dug || 0) > sim.tick) return; const o = sim.objectives.find(o => o.owner === team && D(o, u) < RULES.build.reach + o.r && sim.works.filter(w => w.team === team && D(w, o) < o.r + 20).length < 3); if (!o || foes.some(f => D(f, o) < 70)) return; const k = ['trench', 'bunker', 'bags', 'berm'][sim.rand() * 4 | 0], s = Math.sign(BASES[1 - team].z), a = s * Math.PI / 2 + (sim.rand() - .5) * .5; if (sim.build(team, k, o.x + (sim.rand() - .5) * o.r * 1.5, o.z + s * o.r * (.2 + .7 * sim.rand()), a)) A.dug = sim.tick + 450; else A.dug = sim.tick + 40; }

  function send(u, o, job) { if (A.job[u.id] === job && (u.orders.length || D(u, o) < o.r + 8 || job[0] === 'g' && A.nest?.[u.id])) return; A.job[u.id] = job;
    // Garrisons in houses and woods lie in wait and hold their fire until the enemy is close.
    u.lurk = 0; if (job[0] === 'g') { const p = nest(u, o); if (p) { if (R(u) === 'rifle' && 'bf'.includes(A.nest[u.id][0])) u.lurk = RULES.fight.lurk; sim.order(team, [u.id], { type: 'amove', x: p[0], z: p[1], face: Math.atan2(BASES[1 - team].z - p[1], (BASES[1 - team].x - p[0]) * .3) }); return; } }
    let r = o.r * .7 * Math.sqrt(sim.rand()), a = sim.rand() * 6.283, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (R(u) === 'mortar' || R(u) === 'drone' || R(u) === 'uav') { const k = Math.min(.8, (R(u) === 'uav' ? 45 : 110) / D(base, o)); x = o.x + (base.x - o.x) * k + Math.cos(a) * 12; z = o.z + (base.z - o.z) * k + Math.sin(a) * 12; }
    sim.order(team, [u.id], { type: 'amove', x, z }); }
}
