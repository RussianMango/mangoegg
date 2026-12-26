// How the computer fights with its infantry: it remembers where the enemy was seen, pins him with some squads
// while others go round the side, gives ground before a squad is lost, and storms trenches with a drill. One group pins the defenders, another works round to the flank,
// throws grenades, drops in and clears along the trench.
import { UNITS, GUNS } from './data.js';
import { HALF, clamp } from './map.js'; import { squad } from './squad.js'; import { fallBack } from './drills.js';
const hyp = Math.hypot, R = u => UNITS[u.type].role, foot = u => UNITS[u.type].move === 'foot', D = (a, b) => hyp(a.x - b.x, a.z - b.z);

// Last known positions, forgotten after forty seconds or once somebody has looked and found nothing.
export function remember(sim, team, A, mine, foes) { const M = A.mem ??= {}; for (const f of foes) M[f.id] = { id: f.id, x: f.x, z: f.z, t: sim.tick, cost: UNITS[f.type].cost, foot: foot(f), air: !!UNITS[f.type].alt, role: R(f) };
  for (const k in M) { const m = M[k], u = sim.byId.get(+k); if (!u || sim.tick - m.t > 400 || u.seen <= sim.tick && mine.some(v => D(v, m) < 16)) delete M[k]; } return Object.values(M); }

const holds = (sim, k) => { const d = sim.map.defence(k.x, k.z, [8], 0); return d && d.kind !== 'wood' ? d.kind : null; };
const worth = u => UNITS[u.type].cost * u.hp / UNITS[u.type].hp;

// Runs one deliberate attack at a time. Returns the units it is using.
export function raid(sim, team, A, free, known, main, gun) { const s = team ? -1 : 1; let Q = A.raid;
  const live = ids => ids.map(i => sim.byId.get(i)).filter(u => u && u.team === team && u.hp > 0 && !u.broken && !u.in), end = wait => { for (const i of [...Q.men, ...Q.sup]) delete A.job[i]; A.raid = null; A.raidWait = sim.tick + wait; return new Set(); };
  if (!Q) { if ((A.raidWait || 0) > sim.tick) return new Set(); const squads = free.filter(u => R(u) === 'rifle' && u.hp > UNITS[u.type].hp * .5 && u.sup < 60); if (squads.length < 2) return new Set();
    const dug = known.filter(k => k.foot && holds(sim, k)); let best = null, bs = 1e9;
    for (const k of dug) { const near = squads.filter(u => D(u, k) < 130); if (near.length < 2) continue; const ours = free.filter(u => D(u, k) < 150).reduce((n, u) => n + worth(u), 0), theirs = known.filter(q => D(q, k) < 65).reduce((n, q) => n + q.cost, 0); const crowd = known.filter(q => q.foot && D(q, k) < 46).length; if (ours < theirs * 2 || near.length < Math.ceil(crowd * 1.4) || crowd > 3) continue; /* never without clear superiority */ const v = D(k, main) + near.reduce((n, u) => n + D(u, k), 0) / near.length * .6; if (v < bs && D(k, main) < main.r + 50) { bs = v; best = k; } }
    if (!best) return new Set(); const group = dug.filter(k => D(k, best) < 34), c = { x: group.reduce((n, k) => n + k.x, 0) / group.length, z: group.reduce((n, k) => n + k.z, 0) / group.length };
    const men = squads.sort((a, b) => D(a, c) - D(b, c)).slice(0, clamp(Math.ceil(known.filter(q => q.foot && D(q, best) < 46).length * 1.4), 2, 4)), sup = free.filter(u => !men.includes(u) && !['uav', 'mortar', 'truck', 'heli', 'drone'].includes(R(u)) && D(u, c) < 200).slice(0, 5); if (!sup.length) { if (men.length < 3) return new Set(); sup.push(men.pop()); }
    // Forming-up place: out of sight if possible, off to one side of the direct way in, with cover, and clear of everyone else we know about.
    const mx = men.reduce((n, u) => n + u.x, 0) / men.length, mz = men.reduce((n, u) => n + u.z, 0) / men.length, way = Math.atan2(mz - c.z, mx - c.x); let at = null, bv = -1e9; const here = hyp(mx - c.x, mz - c.z);
    for (const da of [0, .5, -.5, .95, -.95, 1.4, -1.4]) for (const r of [44, 58, 72]) { const x = c.x + Math.cos(way + da) * r, z = c.z + Math.sin(way + da) * r; if (Math.abs(x) > HALF - 14 || Math.abs(z) > HALF - 14) continue; const q = sim.map.cell(x, z); if (!sim.map.cost.foot[q]) continue;
      const others = known.filter(k => !group.includes(k) && !k.air && hyp(k.x - x, k.z - z) < 75).length, v = (sim.los(x, z, 1.7, c.x, c.z, 1.7) ? 0 : 1.3) + (sim.map.trench[q] ? .9 : sim.map.forest[q] ? .8 : sim.map.urban[q] ? .6 : 0) + (Math.abs(da) > .4 ? .7 : 0) - hyp(x - mx, z - mz) / 70 - others * .5; if (v > bv) { bv = v; at = { x, z }; } }
    if (here > 34 && here < 80 && bv < 1.9 && sim.map.cost.foot[sim.map.cell(mx, mz)]) at = { x: mx, z: mz }; // well enough placed already
    if (!at) return new Set(); Q = A.raid = { x: c.x, z: c.z, at, men: men.map(u => u.id), sup: sup.map(u => u.id), was: men.reduce((n, u) => n + u.hp, 0), phase: 'form', t: sim.tick };
    for (const u of men) A.job[u.id] = 'x'; for (const u of sup) A.job[u.id] = 'x'; men.forEach((u, i) => { const o = (i - (men.length - 1) / 2) * 10, a = Math.atan2(c.z - at.z, c.x - at.x); sim.order(team, [u.id], { type: 'move', x: at.x - Math.sin(a) * o, z: at.z + Math.cos(a) * o, face: a }); });
    support(sim, team, sup, Q, way); return new Set([...Q.men, ...Q.sup]); }
  const men = live(Q.men), sup = live(Q.sup), foesIn = known.filter(k => k.foot && D(k, Q) < 46), age = sim.tick - Q.t; Q.men = men.map(u => u.id); Q.sup = sup.map(u => u.id);
  if (!men.length || men.reduce((n, u) => n + u.hp, 0) < Q.was * .38) { for (const u of men) { const k = Math.min(1, 70 / Math.max(1, hyp(u.x, u.z - s * 300))); sim.order(team, [u.id], { type: 'move', x: u.x * (1 - k), z: u.z + (s * 300 - u.z) * k }); } return end(500); } // it has failed: get out, try something else for a while
  if (!foesIn.length) { if (Q.phase === 'storm') { for (const u of men) if (!u.orders.length && !u.def) { const p = sim.map.defence(Q.x, Q.z, [8], team ? Math.PI / 2 : -Math.PI / 2); if (p) sim.order(team, [u.id], { type: 'amove', x: Q.x + (u.id % 3 - 1) * 9, z: Q.z, face: team ? Math.PI / 2 : -Math.PI / 2 }); } } return end(160); }
  const phase = p => { Q.phase = p; Q.t = sim.tick; };
  if (Q.phase === 'form') { const up = men.filter(u => D(u, Q.at) < 20).length; if (up >= Math.ceil(men.length * .7) || age > 260) phase('fix'); }
  else if (Q.phase === 'fix') { if (!Q.fired) { Q.fired = 1; const clear = r => [...men, ...sup].every(u => D(u, Q) > r); // shells first, and smoke to shut out whoever could help them
      if (gun('mortar', 1.2) && clear(30)) { sim.strike(team, 'mortar', Q.x, Q.z); Q.shells = sim.tick + (GUNS.mortar.delay + GUNS.mortar.over) * 10; }
      const side = known.filter(k => !k.air && D(k, Q) >= 46 && D(k, Q) < 150).sort((a, b) => D(a, Q.at) - D(b, Q.at))[0]; if (side && gun('smoke', 1.5)) sim.strike(team, 'smoke', side.x + (Q.x - side.x) * .4, side.z + (Q.z - side.z) * .4); }
    if (foesIn.length > men.length + 1) return end(200); // more of them than we thought
    const pinned = foesIn.reduce((n, k) => n + (sim.byId.get(k.id)?.sup || 0), 0) / foesIn.length; if (!(Q.shells > sim.tick)) { // go once they have their heads down, behind smoke if there is any; give it up if they never do
      if (!Q.veil && (pinned > 28 || age > 90)) { Q.veil = sim.tick + 1; if (gun('smoke', 1.2)) { sim.strike(team, 'smoke', Q.x + (Q.at.x - Q.x) * .42, Q.z + (Q.at.z - Q.z) * .42); Q.veil = sim.tick + 50; Q.smoke = 1; } }
      if (Q.veil && Q.veil <= sim.tick && (Q.smoke || pinned > 28)) phase('storm'); else if (age > 220) return end(260); } }
  if (Q.phase === 'storm') { if (age > 420) return end(300); const T = foesIn.sort((a, b) => D(a, Q.at) - D(b, Q.at)); men.forEach((u, i) => { if (u.orders[0]?.type === 'assault' || u.orders[0]?.auto === 'evade') return; const t = T[i % T.length]; sim.order(team, [u.id], { type: 'assault', x: t.x, z: t.z, face: Math.atan2(t.z - u.z, t.x - u.x) }); }); }
  else support(sim, team, sup.filter(u => !u.orders.length && !u.w.some(q => q.target)), Q, Math.atan2(Q.at.z - Q.z, Q.at.x - Q.x) * .5 + (s > 0 ? Math.PI / 4 : -Math.PI / 4));
  return new Set([...Q.men, ...Q.sup]); }
// The support group stands off within range and in sight, vehicles further back than men.
function support(sim, team, list, Q, way) { list.forEach((u, i) => { let to = null; for (const da of [0, .3, -.3, .6, -.6]) for (const r of foot(u) ? [70, 84] : [92, 112]) { const a = way + da + (i - 1) * .12, x = Q.x + Math.cos(a) * r, z = Q.z + Math.sin(a) * r; if (to || Math.abs(x) > HALF - 12 || Math.abs(z) > HALF - 12 || !sim.map.cost[UNITS[u.type].move][sim.map.cell(x, z)] || !sim.los(x, z, 2.5, Q.x, Q.z, 1.7)) continue; to = [x, z]; }
  if (to) sim.order(team, [u.id], { type: 'amove', x: to[0], z: to[1], face: Math.atan2(Q.z - to[1], Q.x - to[0]) }); }); }

// Fix and flank. Where some squads are trading fire with the enemy, another that is not pinned goes round by a covered way
// and comes in from the side. A few at a time, never the same way twice in a row. Returns the units it is using.
export function flank(sim, team, A, free, known) { const L = A.flanks ??= {}, used = new Set(), foesNear = (x, z, r, not) => known.some(k => !k.air && !not?.has(k.id) && hyp(k.x - x, k.z - z) < r);
  for (const id in L) { const f = L[id], u = sim.byId.get(+id), over = !u || u.team !== team || u.hp <= 0 || u.broken || u.in || sim.tick - f.t > 420 || !known.some(k => k.foot && D(k, f) < 45); if (over || f.in && !u.orders.length || u.sup > 80 && !f.in) { delete L[id]; if (u && A.job[id] === 'f') delete A.job[id]; continue; }
    used.add(+id); if (!f.in && (!u.orders.length || D(u, f.at) < 7)) { f.in = 1; sim.order(team, [u.id], { type: D(u, f) < 42 && sim.byId.get(f.foe)?.sup > 45 ? 'assault' : 'amove', x: f.x, z: f.z, face: Math.atan2(f.z - u.z, f.x - u.x) }); } }
  if (used.size >= 3 || (A.flankWait || 0) > sim.tick) return used; const squads = free.filter(u => R(u) === 'rifle' && !used.has(u.id) && !u.lurk);
  for (const k of known.filter(k => k.foot && sim.tick - k.t < 60)) { if (Object.values(L).some(f => D(f, k) < 50)) continue; const fixing = squads.filter(u => D(u, k) < 100 && u.w.some(s => s.target)); if (!fixing.length) continue;
    const u = squads.filter(u => D(u, k) < 170 && u.sup < 35 && u.hp > UNITS[u.type].hp * .55 && (fixing.length > 1 || !fixing.includes(u))).sort((a, b) => D(a, k) + (fixing.includes(a) ? 50 : 0) - D(b, k) - (fixing.includes(b) ? 50 : 0))[0]; if (!u) continue;
    const pin = fixing.filter(v => v !== u), axis = Math.atan2(pin.reduce((n, v) => n + v.z, 0) / pin.length - k.z, pin.reduce((n, v) => n + v.x, 0) / pin.length - k.x), group = new Set(known.filter(q => D(q, k) < 28).map(q => q.id)); let best = null, bv = -.4;
    for (const da of [1.25, -1.25, 1.65, -1.65, 2, -2]) for (const r of [38, 52]) { const x = k.x + Math.cos(axis + da) * r, z = k.z + Math.sin(axis + da) * r; if (Math.abs(x) > HALF - 12 || Math.abs(z) > HALF - 12) continue; const q = sim.map.cell(x, z); if (!sim.map.cost.foot[q] || sim.map.water[q] || foesNear(x, z, 42, group)) continue;
      const mx = (u.x + x) / 2, mz = (u.z + z) / 2, hide = (px, pz) => sim.los(k.x, k.z, 1.9, px, pz, 1.7) ? 0 : 1, m = sim.map, v = hide(x, z) * .5 + hide(mx, mz) * .6 + (m.forest[q] || m.trench[q] || m.urban[q] ? .6 : m.brush[q] ? .3 : 0) - hyp(x - u.x, z - u.z) / 130 - (A.lastSide === Math.sign(da) ? .15 : 0) + sim.rand() * .25; if (v > bv) { bv = v; best = { x, z, side: Math.sign(da) }; } }
    A.flankWait = sim.tick + 40; if (!best) continue; A.lastSide = best.side; L[u.id] = { x: k.x, z: k.z, foe: k.id, at: { x: best.x, z: best.z }, t: sim.tick }; A.job[u.id] = 'f'; used.add(u.id); A.flankWait = sim.tick + 90; sim.order(team, [u.id], { type: 'move', x: best.x, z: best.z, face: Math.atan2(k.z - best.z, k.x - best.x) }); break; }
  return used; }

// A squad that is losing does not wait to be wiped out. It goes back to cover while it still can, behind smoke when there is some, and fights from there.
export function giveGround(sim, team, A, list, known) { for (const u of list) { if (!foot(u) || !squad(u) || u.orders[0]?.auto || sim.settled(u) && u.hp > UNITS[u.type].hp * .3 || sim.tick - (u.fled ?? -999) < 250 || sim.tick - (u.hit?.at ?? -999) > 25) continue; const left = u.hp / UNITS[u.type].hp; if (left > .5 || u.sup < 40) continue;
    const near = known.filter(k => !k.air && D(k, u) < 100).reduce((n, k) => n + k.cost * (1 - .6 * (sim.byId.get(k.id)?.sup || 0) / 100), 0), pals = list.filter(v => v !== u && D(v, u) < 60 && v.w.some(s => s.target)).reduce((n, v) => n + worth(v), worth(u)); if (near < pals * 1.15) continue; delete A.job[u.id]; fallBack(sim, u); } }

// An attack that keeps failing is called off for a while and tried somewhere else. Returns the objectives to leave alone for now.
export function stalled(sim, team, A, main) { const S = A.stall ??= { id: null, off: {} }, lost = sim.teams[team].losses; if (S.id !== main) { S.id = main; S.t = sim.tick; S.lost = lost; } else if (sim.tick - S.t > 700) { if (lost - S.lost >= 4) S.off[main] = sim.tick + 700; S.t = sim.tick; S.lost = lost; } return id => (S.off[id] || 0) > sim.tick; }

// Attack drones come from somewhere. A team that keeps launching from the same place gets a few mortar rounds, when there are points to spare.
export function huntDrones(sim, team, A, mine, gun) { const P = A.pads ??= {}; for (const s of sim.shots) if (s.team !== team && s.w === 'fpv') { const p = P[s.by] ??= { n: 0 }; if (p.last !== s.id) { p.last = s.id; p.n++; p.x = s.x; p.z = s.z; p.t = sim.tick; } }
  for (const k in P) { const p = P[k]; if (sim.tick - p.t > 700) { delete P[k]; continue; } if (p.n >= 4 && gun('mortar', 5) && !mine.some(u => hyp(u.x - p.x, u.z - p.z) < 34)) { sim.strike(team, 'mortar', p.x + (sim.rand() - .5) * 8, p.z + (sim.rand() - .5) * 8); p.n = 0; return; } } }
