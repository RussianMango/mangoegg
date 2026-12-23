// The two main bases: what guards them, how they are stormed, and how they put themselves back together.
// Losing the headquarters loses the battle. Nothing else does.
import { UNITS, WORKS } from './data.js'; import { BASES } from './map.js'; import { unfit, clash } from './forts.js';
export const HQ = { r: 26, near: 105, quiet: 20, patch: 45, fall: [1.4, .9, 5], heal: 2.5, max: 100, dome: 88 }; // dome is how far the anti-drone guns reach. The rest: ring, how close counts as an attack, seconds of calm before repairs, seconds to replace a post, how fast it falls, how fast it recovers
// Laid out for the southern base and mirrored for the northern one: [kind, metres to the side, metres forward, turn].
const WALL = [['bunker', 18, 47, .1], ['bunker', -18, 47, -.1], ['trench', 45, 38, .5], ['trench', -45, 38, -.5], ['berm', 30, 27, .25], ['berm', -30, 27, -.25], ['bags', 62, 8, 1.25], ['bags', -62, 8, -1.25], ['traps', 34, 62, .2], ['traps', -34, 62, -.2], ['wire', 60, 55, .6], ['wire', -60, 55, -.6]];
// The anti-drone guns stand here, [metres to the side, metres forward]. No attack drone gets past them.
export const GUARDS = [[36, -3], [-26, 7]];
export const domed = (team, x, z) => Math.hypot(x - BASES[team].x, z - BASES[team].z) < HQ.dome;
const POSTS = [['tower', 42, 16], ['tower', -42, 16], ['nest', 14, 33]];
const ground = u => u.w.length && !u.in && !u.broken && !UNITS[u.type].alt && !UNITS[u.type].fixed;
export const place = (t, side, fwd) => { const s = t ? -1 : 1; return [BASES[t].x + side * s, BASES[t].z - fwd * s]; };

// Puts the defences up at the start, moving each a little when the ground is taken.
export function garrison(sim) { sim.bases = [0, 1].map(t => { const s = t ? -1 : 1;
    for (const [k, side, fwd, turn] of WALL) for (let q = 0; q < 60; q++) { const r = q * .32, a = q * 2.4, [x, z] = place(t, side + Math.cos(a) * r, fwd + Math.sin(a) * r), face = -s * Math.PI / 2 + turn; if (unfit(sim.map, sim.works, k, x, z, face)) continue; sim.works.push(work(sim, t, k, x, z, face, 1)); break; }
    return { hold: HQ.max, hot: false, seen: -9999, lost: [], posts: [] }; });
  sim.map.works(sim.works); for (const t of [0, 1]) for (const [k, side, fwd] of POSTS) { const [x, z] = place(t, side, fwd), u = sim.spawn(k, t, x, z, -1); sim.bases[t].posts.push({ k, x: u.x, z: u.z, id: u.id, at: 0 }); } }
const work = (sim, team, k, x, z, a, t) => ({ id: sim.nextId++, k, x, z, a, team, owner: 0, t, base: 1, ...(WORKS[k].hp && { hp: WORKS[k].hp }), ...(WORKS[k].charges && { left: WORKS[k].charges }) });
export const calm = (sim, t) => sim.tick - sim.bases[t].seen > HQ.quiet * 10;

// Once a second. Attackers inside the ring wear the headquarters down as long as they outnumber the defenders there.
export function siege(sim) { sim.bases.forEach((b, t) => { const c = BASES[t], n = [0, 0]; let near = false;
    for (const u of sim.units) { if (!ground(u)) continue; const d = Math.hypot(u.x - c.x, u.z - c.z); if (d < HQ.r) n[u.team]++; if (u.team !== t && d < HQ.near) near = true; }
    const foes = n[1 - t], over = foes - n[t]; if (near) b.seen = sim.tick; const was = b.hot; b.hot = foes > 0; if (b.hot && !was && sim.tick - (b.told ?? -9999) > 300) { b.told = sim.tick; sim.emit('siege', { team: t, x: c.x, z: c.z }); }
    if (over > 0) b.hold = Math.max(0, b.hold - Math.min(HQ.fall[2], HQ.fall[0] + HQ.fall[1] * over)); else if (!foes) b.hold = Math.min(HQ.max, b.hold + HQ.heal);
    if (b.hold <= 0 && sim.winner == null) { sim.winner = 1 - t; sim.emit('end', { winner: 1 - t, base: t }); return; }
    // When it is quiet the engineers replace what was destroyed.
    if (!calm(sim, t)) return; const w = b.lost[0]; if (w) { b.lost.shift(); if (clash(sim.map, sim.works.filter(v => !v.base), w.k, w.x, w.z, w.a)) b.lost.push(w); else sim.works.push(work(sim, t, w.k, w.x, w.z, w.a, 0)); }
    for (const p of b.posts) { if (sim.byId.has(p.id)) continue; p.at ||= sim.tick; if (sim.tick - p.at < HQ.patch * 10) continue; sim.wrecks = sim.wrecks.filter(w => w.id !== p.id); const u = sim.spawn(p.k, t, p.x, p.z, -1); u.hp *= .5; p.id = u.id; p.at = 0; } }); }
