// What a squad leader does in a gunfight, on both sides. Under fire a squad goes forward in short rushes, one team running
// while the other shoots. It takes cover on its own, waits while it is pinned, and loses its cover to anyone who gets round the side.
import { UNITS, WEAPONS, RULES } from './data.js'; import { HALF, clamp } from './map.js'; import { dash } from './drills.js';
const hyp = Math.hypot, F = () => RULES.fight, foot = u => UNITS[u.type].move === 'foot';
const turn = (a, b) => { let d = (b - a) % 6.28318531; if (d > Math.PI) d -= 6.28318531; if (d < -Math.PI) d += 6.28318531; return d; };
export const squad = u => UNITS[u.type].role === 'rifle';

// Being shot at from well off to the side of where the squad is facing. It takes them a few seconds to turn and meet it.
export function flanked(t, x, z) { return foot(t) && t.front != null && Math.abs(turn(t.front, Math.atan2(z - t.z, x - t.x))) > F().side; }
export function face(u, dt) { if (!foot(u)) return; if (u.front == null || u.moving && !u.leap) { u.front = u.a; return; } const e = turn(u.front, u.a), s = F().wheel * dt; u.front += clamp(e, -s, s); }

// Rifles and machine guns: at long range they mostly keep heads down, up close they kill.
export const aim = (w, d) => w.acc * (1 - F().fade * Math.min(1, d / w.range));
// Everyone fires at first contact, then in bursts, with pauses to change magazines and shift position.
export function rhythm(sim, u) { if (sim.tick - (u.quiet ?? -999) > 80) u.met = sim.tick; u.quiet = sim.tick; const first = sim.tick - u.met < 35; if (first) return .7; return sim.rand() < F().lull ? 2 + 2.2 * sim.rand() : .95; }

// Cover near a point, 0 to about 1. Wrecks count from the side away from the enemy.
function worth(sim, x, z) { const m = sim.map, c = m.cell(x, z); return m.trench[c] ? 1 : m.urban[c] ? .75 : m.forest[c] ? .7 : sim.wrecks.some(w => hyp(w.x - x, w.z - z) < 6) ? .65 : m.brush[c] ? .3 : 0; }
const free = (sim, u, x, z) => Math.abs(x) < HALF - 8 && Math.abs(z) < HALF - 8 && sim.map.cost.foot[sim.map.cell(x, z)] > 0 && !sim.map.water[sim.map.cell(x, z)] && !sim.units.some(v => v !== u && v.team === u.team && !v.in && foot(v) && hyp((v.leapTo?.[0] ?? v.x) - x, (v.leapTo?.[1] ?? v.z) - z) < 7);
// Nobody runs through a house or a river to get there.
const straight = (sim, u, x, z) => { const d = hyp(x - u.x, z - u.z); for (let k = 2; k < d; k += 2) if (!sim.map.cost.foot[sim.map.cell(u.x + (x - u.x) * k / d, u.z + (z - u.z) * k / d)]) return false; return true; };

const leap = (sim, u, x, z) => { u.leapTo = [x, z]; u.leap = 1; u.leapEnd = sim.tick + Math.max(6, Math.ceil(hyp(x - u.x, z - u.z) / 2 / (UNITS[u.type].speed * F().sprint) * 10)); };
export const stopLeap = u => { u.leap = 0; u.leapTo = null; };

// Called every tick for a squad that is fighting its way somewhere. Returns true while it should stay put and shoot.
// u.leap: 0 nobody moves, 1 the first team runs, 2 the second team catches up. The squad's position is halfway between the two.
export function press(sim, u, o, way) { const R = F(), hit = u.hit && !u.hit.remote && sim.tick - u.hit.at < 40, busy = u.w.some(s => s.target);
  if (!busy && !hit) { if (u.halt > 0) { u.halt--; return !u.leap; } stopLeap(u); u.pause = 0; return false; }
  u.halt = 12; if (u.leap) { if (u.leap === 1 && sim.tick >= u.leapEnd) { u.leap = 2; u.leapEnd = sim.tick + Math.max(6, Math.ceil(hyp(u.leapTo[0] - u.x, u.leapTo[1] - u.z) / (UNITS[u.type].speed * R.sprint / 2) * 10)); } else if (u.leap === 2 && (sim.tick >= u.leapEnd || hyp(u.leapTo[0] - u.x, u.leapTo[1] - u.z) < 1)) { stopLeap(u); u.pause = sim.tick + R.pause[0] + (R.pause[1] - R.pause[0]) * sim.rand(); return true; } return false; }
  if (!u.pause) u.pause = sim.tick + R.react + R.react * sim.rand(); if (sim.tick < u.pause || (sim.tick + u.id) % 5) return true;
  // Pinned men do not get up. Otherwise go when the enemy has his head down, or when friends are shooting for us and none of them is running.
  if (u.sup > R.pinned) { u.pause = sim.tick + 10; return true; } const foes = u.w.map(s => sim.byId.get(s.target)).filter(Boolean), heads = foes.length ? foes.reduce((n, t) => n + t.sup, 0) / foes.length : 100;
  let help = 0, running = 0; for (const v of sim.units) if (v !== u && v.team === u.team && !v.in && !v.broken && hyp(v.x - u.x, v.z - u.z) < 60) { if (v.leap) running++; else if (v.w.some(s => s.target)) help++; }
  const long = sim.tick - u.pause > R.patience; if (!long && (running > help || heads + help * 14 < u.sup + 12)) return true;
  const dir = way ?? Math.atan2(o.z - u.z, o.x - u.x), left = hyp(o.x - u.x, o.z - u.z); let best = null, bv = 0;
  for (const da of [0, .35, -.35, .75, -.75]) for (const r of [9, 13, 17]) { if (r > left + 3) continue; const x = u.x + Math.cos(dir + da) * r, z = u.z + Math.sin(dir + da) * r; if (!free(sim, u, x, z) || !straight(sim, u, x, z)) continue; const v = Math.cos(da) * r / 17 + worth(sim, x, z) * 1.1; if (v > bv) { bv = v; best = [x, z]; } }
  if (!best) return false; leap(sim, u, ...best); sim.emit('rush', { id: u.id }); return false; }

// Caught in the open with somewhere better a few steps away: go there, then fight from it. Orders to move are left alone.
export function toCover(sim, u) { const o = u.orders[0]; if (!foot(u) || u.in || u.hold || u.broken || u.leap || u.moving || o && o.type !== 'amove' || (u.shift || 0) > sim.tick || sim.settled(u)) return; const h = u.hit; if (!h || h.remote || sim.tick - h.at > 25 || u.sup < 14 || u.sup > F().pinned + 10) return;
  const now = worth(sim, u.x, u.z); if (now >= .65) return; let best = null, bv = now + .3; u.shift = sim.tick + 60;
  for (let q = 0; q < 12; q++) for (const r of [6, 10, 14]) { const a = q * .5236, x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r, w = worth(sim, x, z); if (w < .6 || hyp(h.x - x, h.z - z) < 20 || !free(sim, u, x, z) || !straight(sim, u, x, z)) continue; const v = w - r / 40 + (sim.los(h.x, h.z, 1.9, x, z, 1.7) ? 0 : .1) - (hyp(h.x - x, h.z - z) < hyp(h.x - u.x, h.z - u.z) - 6 && !o ? .2 : 0); if (v > bv) { bv = v; best = [x, z]; } }
  if (!best) return; if (o) leap(sim, u, ...best); else dash(sim, u, ...best); }
