// Where every single man of a squad goes and what he does there. The rules only know the squad; this gives each soldier
// his own place, his own piece of cover, and his own moments to get up and shoot. Only for the eye: nothing here changes a battle.
import { angDiff } from './sim.js';
const hyp = Math.hypot, rnd = (a, b) => a + (b - a) * Math.random(), TREES = new Set(['pine', 'leaf', 'poplar']);
export const team = i => i % 2; // two teams: the machine gunner leads one, the rocket gunner the other

// His place in the squad's formation, [forward, right] of its centre.
export function slot(i, how, n = 8, seed = 0) { const s = team(i) ? 1 : -1, r = i >> 1, j = Math.sin(i * 12.9 + seed) * .8, q = Math.cos(i * 7.7 + seed) * .7;
  if (how === 'file') return [4.2 - r * 2.9 + (s > 0 ? -1.2 : 0) + q * .5, s * (1.9 + j * .3)]; // both sides of a road
  if (how === 'wedge') return [2.8 - r * 1.8 + q, s * (.9 + r * 2 + j * .4)];
  if (how === 'line') return [-r * .5 + q * 1.3, s * (1.3 + r * 2.1) + j]; // shooting, side by side with a gap between the teams
  const a = (i + .5) / Math.max(n, 3) * 6.283 + j * .3; return [Math.cos(a) * (3.2 + q), Math.sin(a) * (4 + q)]; } // resting: a ring that looks every way

// Things to get behind within `r` metres: [x, z, how tall], on the side away from the enemy, who is in direction a.
export function hides(map, wrecks, x, z, a, r = 11) { const c = Math.cos(a), s = Math.sin(a), out = [];
  for (const p of map.pits || []) if (p.r > 1.2 && hyp(p.x - x, p.z - z) < r) { out.push([p.x - c * p.r * .3, p.z - s * p.r * .3, 0]); if (p.r > 2.4) out.push([p.x - s * p.r * .5, p.z + c * p.r * .5, 0]); }
  for (const w of wrecks || []) if (hyp(w.x - x, w.z - z) < r + 3) for (const q of [-1.6, .2, 1.9]) out.push([w.x - c * (w.r + .9) - s * q, w.z - s * (w.r + .9) + c * q, 1]);
  for (const b of map.buildings) { if (b.kind === 'tank' || hyp(b.x - x, b.z - z) > r + 12) continue; const k = Math.cos(b.a), n = Math.sin(b.a), w = b.w / 2 + .8, d = b.d / 2 + .8; // the corners: lean round and shoot
    const C = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => { const px = b.x + u * k + v * n, pz = b.z - u * n + v * k; return [px, pz, (px - b.x) * c + (pz - b.z) * s, Math.abs((pz - b.z) * c - (px - b.x) * s)]; }).sort((p, q) => q[3] - p[3]).slice(0, 2); for (const p of C) { out.push([p[0], p[1], 2]); out.push([p[0] - c * 1.3, p[1] - s * 1.3, 2]); } }
  if (map.flora) for (let i = Math.floor((x - r) / 8); i <= (x + r) / 8; i++) for (let j = Math.floor((z - r) / 8); j <= (z + r) / 8; j++) for (const t of map.flora.get(i + ',' + j) || []) if (TREES.has(t.kind) && t.was == null && hyp(t.x - x, t.z - z) < r) out.push([t.x - c * .75 + s * .25, t.z - s * .75 - c * .25, 2]);
  return out; }

// Works out this squad's moves for one frame. Leaves on each man: tx, tz (where he is heading), post (what he is behind), out (up and shooting).
export function direct(v, u, { map, wrecks, x, z, a, n, fight, hot, threat, dt, time, road }) { const leap = u.leap || 0, how = leap || fight && !u.moving ? 'line' : u.moving ? fight ? 'line' : road ? 'file' : 'wedge' : 'ring';
  const turned = v.head == null || Math.abs(angDiff(v.head, a)) > (u.moving ? .12 : .8); if (turned) v.head = u.moving && !leap && v.head != null ? v.head + angDiff(v.head, a) * Math.min(1, dt * 3) : a;
  const c = Math.cos(v.head), s = Math.sin(v.head), still = !u.moving && !leap, fresh = v.how !== how || v.leap !== leap; if (fresh) { v.how = how; v.leap = leap; v.cover = null; }
  if (still && fight && (!v.cover || Math.abs(angDiff(v.facing ?? threat, threat)) > .9)) { v.cover = hides(map, wrecks, x, z, threat); v.facing = threat; for (const m of v.men) if (m.post) m.set = false; }
  for (let i = 0; i < n; i++) { const m = v.men[i], [f, r] = slot(i, how, n, v.seed), sx = x + c * f - s * r, sz = z + s * f + c * r;
    if (leap && team(i) !== leap - 1) { if (m.tx == null) { m.tx = m.wx ?? sx; m.tz = m.wz ?? sz; } m.leaping = false; } // his turn to shoot: stay put
    else if (leap) { if (!m.leaping) { m.leaping = true; m.lag = rnd(0, .75); m.post = null; } m.tx = sx + c * (leap === 1 ? 6.5 : 2); m.tz = sz + s * (leap === 1 ? 6.5 : 2); m.set = false; }
    else if (u.moving) { m.tx = sx; m.tz = sz; m.set = false; m.post = null; m.leaping = false; }
    else { m.leaping = false; const off = m.tx == null ? 99 : hyp(sx - m.tx, sz - m.tz); // a man in a good place does not shuffle about to keep the line straight
      if (!m.set || off > (fight ? 6.5 : 3)) { m.set = true; m.tx = sx; m.tz = sz; m.post = null; let bd = fight ? 4.6 : 0, best = null; for (const p of v.cover || []) { const d = hyp(p[0] - (m.wx ?? sx), p[1] - (m.wz ?? sz)) * .5 + hyp(p[0] - sx, p[1] - sz) * .5; if (d < bd && !v.men.some((o, j) => j < n && o !== m && o.set && hyp(o.tx - p[0], o.tz - p[1]) < 1.8)) { bd = d; best = p; } } if (best) { [m.tx, m.tz] = best; m.post = 1 + best[2]; } } }
    // Up to shoot for a moment, then down to load, move over and breathe. The heavier the fire, the shorter the look.
    if ((m.turn = (m.turn ?? rnd(0, 2)) - dt) <= 0) { m.out = !m.out || u.sup < 6; m.turn = m.out ? rnd(1.2, 4.2) * (1 - u.sup / 170) : rnd(.6, 1.9) * (1 + u.sup / 60); } if (!fight) m.out = true; else if (u.sup > 85 && !hot) m.out = false; } }

// How low he gets: 0 stands, .5 kneels, 1 lies flat. dug: he is in a trench or crater.
export function stance(m, i, u, { walk, dug, fight, posts, house, down, rifle }) { if (down && !walk) return dug || house ? .5 : 1;
  if (walk) return u.sup > 75 && !dug ? .82 : u.sup > 12 || fight ? .17 : 0; if (house) return m.out ? .04 : .5; if (dug) return m.out ? (u.sup > 45 ? .22 : .04) : .52;
  if (fight || posts) { if (m.post > 1) return m.out ? (m.post === 3 && i % 3 === 0 ? .1 : .46) : .62; const flat = u.sup > 24 || (rifle ? i === 0 || i % 4 === 0 : i === 2); return flat ? (m.out ? .92 : 1) : m.out ? .5 : .74; }
  return u.moving ? 0 : [0, .5, .5, 0][i % 4]; }
