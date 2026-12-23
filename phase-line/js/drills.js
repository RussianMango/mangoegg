// What squads do without being told, on both sides: get down or run clear when shells fall, shoot at attack drones,
// and clear a trench once they are in it. Modelled on infantry battle drills. No graphics, no randomness of its own.
import { UNITS, WEAPONS, GUNS, RULES } from './data.js';
import { HALF, clamp, lerp } from './map.js';
const hyp = Math.hypot, foot = u => UNITS[u.type].move === 'foot', air = u => !!UNITS[u.type].alt, N = () => RULES.drill;
export const flying = s => { const k = clamp(s.t / s.T, 0, 1); return [lerp(s.x, s.tx, k), lerp(s.z, s.tz, k)]; };
const duck = (sim, u, ticks) => { u.down = Math.max(u.down || 0, sim.tick + ticks); };

// Leaves for a safer spot and picks up the old orders, or walks back to the old post, afterwards.
function dash(sim, u, x, z, def = null) { if (!u.orders.length) u.guard ??= { x: u.x, z: u.z, a: u.a, def: u.def || null }; u.def = null; u.path = null; u.orders = [{ type: 'move', x, z, face: null, auto: 'evade', ...(def && { def }) }, ...u.orders.filter(o => o.auto !== 'evade' && o.auto !== 'return')]; }
// A clear order to move or storm is obeyed whatever happens. Everything else leaves room for good sense.
const bound = u => { const o = u.orders[0]; return !!o && (o.auto === 'evade' || ['move', 'reverse', 'assault', 'mount'].includes(o.type) && o.auto !== 'return'); };

// The nearest trench or house within reach: [x, z, post].
export function shelter(sim, u, reach) { const m = sim.map, men = UNITS[u.type].men; let best = null, bd = reach;
  for (let r = 4; r <= reach && !best; r += 4) for (let q = 0; q < 12; q++) { const x = u.x + Math.cos(q * .5236) * r, z = u.z + Math.sin(q * .5236) * r; if (Math.abs(x) < HALF - 8 && Math.abs(z) < HALF - 8 && m.trench[m.cell(x, z)]) { best = [x, z]; bd = r; break; } }
  m.buildings.forEach((b, i) => { const d = hyp(b.x - u.x, b.z - u.z); if (b.kind !== 'tank' && d < bd && !(sim.scars.h[i] > 75)) { bd = d; best = [b.x, b.z]; } });
  if (!best || sim.units.some(v => v !== u && foot(v) && !v.in && hyp(v.x - best[0], v.z - best[1]) < 7)) return null; const p = m.defence(best[0], best[1], [men], u.team ? Math.PI / 2 : -Math.PI / 2)?.posts[0]; return p ? [p.x, p.z, p.def] : null; }

// ---- shelling
// Where shells are landing now or will within a second: the whistle is the warning. `left` is how many seconds it goes on.
function beaten(sim) { const out = []; for (const q of sim.strikes) { const S = GUNS[q.k]; if (S.screen || q.left === S.shells && q.at - sim.tick > N().whistle) continue; const done = (S.shells - q.left) / S.shells;
    out.push({ x: q.x, z: q.z + (q.team ? 1 : -1) * (S.march || 0) * Math.min(1, done + .1), w: (S.scatter || S.wide) + S.radius * .9, d: (S.scatter || S.deep + 12) + S.radius * .9, left: q.left * S.over / S.shells + .6 }); } return out; }
const inside = (b, x, z) => ((x - b.x) / b.w) ** 2 + ((z - b.z) / b.d) ** 2 < 1;
export function takeCover(sim) {
  for (const s of sim.shots) if (WEAPONS[s.w].kind === 'indirect' && s.T - s.t < .8) for (const u of sim.units) if (foot(u) && !u.in && hyp(u.x - s.tx, u.z - s.tz) < 15) duck(sim, u, 9);
  const Z = beaten(sim); if (!Z.length) return;
  for (const u of sim.units) { if (u.in || air(u) || u.broken) continue; const b = Z.find(b => inside(b, u.x, u.z)); if (!b) continue; u.peril = sim.tick + 25; const men = foot(u), D = UNITS[u.type];
    if (men && sim.cover(u) >= .55 && !u.moving) { duck(sim, u, 8); continue; } // dug in: heads down and sit it out
    if (bound(u)) continue; const pace = men ? D.speed : D.speed * .8;
    if (men && b.left > 1.5) { const s = shelter(sim, u, 22); if (s) { dash(sim, u, ...s); continue; } }
    // Otherwise out by the shortest way, if there is time before the shelling is over anyway.
    let best = null, bv = 1e9; for (let q = 0; q < 12; q++) { const c = Math.cos(q * .5236), s = Math.sin(q * .5236); for (let r = 8; r <= 72; r += 8) { const x = u.x + c * r, z = u.z + s * r; if (Math.abs(x) > HALF - 8 || Math.abs(z) > HALF - 8) break; if (inside(b, x, z)) continue; const k = sim.map.cell(x, z); if (sim.map.cost[D.move][k]) { const v = r + (men && (sim.map.forest[k] || sim.map.trench[k]) ? -5 : 0) + (z * (u.team ? 1 : -1) > u.z * (u.team ? 1 : -1) ? 4 : 0); if (v < bv) { bv = v; best = [x, z]; } } break; } }
    if (best && bv / pace < b.left * (men ? .8 : 1.2)) dash(sim, u, ...best); else if (men) duck(sim, u, 8); } }

// ---- attack drones
// Everyone within earshot with a rifle or a machine gun fires at it as it comes in. Each burst has a small chance.
export function flak(sim) { const G = N().flak; let gone = false;
  for (const s of sim.shots) { if (WEAPONS[s.w].kind !== 'drone') continue; const [x, z] = flying(s), rem = s.T - s.t, t = sim.byId.get(s.to);
    for (const u of sim.units) { if (u.team === s.team || u.in || u.broken || u.hp <= 0) continue; const men = foot(u), D = UNITS[u.type], aa = D.role === 'aa', d = hyp(u.x - x, u.z - z), near = hyp(u.x - s.tx, u.z - s.tz);
      if (d > (aa ? G.aa : G.reach)) { if (u.watch === s.id) u.watch = 0; continue; }
      if (men && near < 8 && rem < .5) { duck(sim, u, 8); continue; } // too late to shoot: hit the ground
      if (men && u === t && rem > 1.2 && !bound(u) && !sim.settled(u) && !sim.sheltered(u)) { const w = trees(sim, u, 15); if (w) { dash(sim, u, ...w); continue; } } // out of its sight, under the leaves
      if (u.down > sim.tick || (u.flak || 0) > sim.tick) continue; const g = u.w.find(q => q.ammo > 0 && (WEAPONS[q.id].kind === 'small' || WEAPONS[q.id].aa && !WEAPONS[q.id].airOnly)); if (!g) continue;
      if (u.watch !== s.id) { u.watch = s.id; u.flak = sim.tick + G.wake; continue; } // hear it, find it, then fire
      u.flak = sim.tick + G.every; g.ammo--; g.cd = Math.max(g.cd, .6); sim.emit('flak', { id: u.id, sid: s.id, x, z });
      const p = (aa ? G.guns : men ? G.squad * (D.men / 8) * (.3 + .7 * u.hp / D.hp) : G.turret) * (1 - .45 * d / (aa ? G.aa : G.reach)) * (1 - .6 * u.sup / 100) * (u.moving ? .45 : 1);
      if (sim.rand() < p) { s.done = gone = true; sim.emit('downed', { x, z, sid: s.id, by: u.team }); break; } } }
  if (gone) sim.shots = sim.shots.filter(s => !s.done); }
function trees(sim, u, reach) { const m = sim.map; for (let r = 4; r <= reach; r += 4) for (let q = 0; q < 10; q++) { const x = u.x + Math.cos(q * .628) * r, z = u.z + Math.sin(q * .628) * r; if (Math.abs(x) < HALF - 8 && Math.abs(z) < HALF - 8 && m.forest[m.cell(x, z)]) return [x, z]; } return null; }

// ---- storming a position
// In the trench: on to the next enemy along it, and when there are none left, man it facing the enemy.
export function clearOn(sim, u, o) { const n = (o.n || 0) + 1; let t = null, bd = N().clear; if (n <= 6) for (const e of sim.units) { if (e.team === u.team || e.in || !foot(e) || !sim.visible(e, u.team) || sim.cover(e) < .45) continue; const d = hyp(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; t = e; } }
  if (t) { if (bd > 5) u.orders.unshift({ type: 'assault', x: t.x, z: t.z, face: null, auto: 'clear', n }); return; } if (u.def || u.orders.length || !o.auto) return;
  const p = sim.map.defence(u.x, u.z, [UNITS[u.type].men], u.team ? Math.PI / 2 : -Math.PI / 2)?.posts[0]; if (p) u.orders.push({ type: 'move', x: p.x, z: p.z, face: p.a, def: p.def, auto: 'return' }); }
// Whoever holds a trench or bunker owns it.
export function takeOver(sim) { for (const w of sim.works) { if (w.t < 1 || !['trench', 'bags', 'bunker'].includes(w.k)) continue; const u = sim.units.find(u => u.team !== w.team && u.def?.w === w.id && sim.settled(u)); if (u && !sim.units.some(v => v.team === w.team && foot(v) && !v.in && hyp(v.x - w.x, v.z - w.z) < 15)) { w.team = u.team; w.owner = u.owner; sim.emit('taken', { k: w.k, x: w.x, z: w.z, team: u.team }); } } }
