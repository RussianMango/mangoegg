// What fighting leaves behind on a battlefield: broken houses, felled trees, craters. Kept as plain numbers so it can be
// saved with a campaign, sent to friends and drawn. The same shell always does the same harm, on every computer.
import { MAP, HALF, clamp } from './map.js';
export const PATCH = 8, PN = MAP / PATCH, PITS = 160;
const R1 = v => Math.round(v * 10) / 10, dice = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const toughness = b => b.kind && b.kind !== 'tank' && b.kind !== 'church' ? 190 : 100;
// h: harm to each building, 0 to 100. t: harm to the trees in each patch of 8 metres, 0 to 3. p: craters. c counts every change, v only those that alter sight or movement.
export const unhurt = map => ({ h: map.buildings.map(() => 0), t: new Array(PN * PN).fill(0), p: [], n: 0, c: 0, v: 0 });
export const stage = h => h > 75 ? 2 : h > 32 ? 1 : 0;
export const fallen = (level, x, z) => level > 0 && dice(x, z) < [0, .4, .75, 1][level];

// One explosion. Returns true when the ground itself has changed: a clearing, or a house brought down.
export function wound(map, S, x, z, r) { const v = S.v;
  map.buildings.forEach((b, i) => { if (S.h[i] >= 100) return; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) return; const c = Math.cos(b.a), s = Math.sin(b.a), d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - b.d / 2)); if (d > r * .7 + 1) return;
    const was = stage(S.h[i]); S.h[i] = Math.min(100, R1(S.h[i] + 30 * (r / 8) * (1 - d / (r * .7 + 1.5)) / toughness(b) * 100)); S.c++; if (stage(S.h[i]) === 2 && was < 2) S.v++; });
  if (r >= 5) pit(map, S, x, z, r);
  if (r >= 4) { const i0 = Math.floor((x + HALF - r) / PATCH), i1 = Math.floor((x + HALF + r) / PATCH), j0 = Math.floor((z + HALF - r) / PATCH), j1 = Math.floor((z + HALF + r) / PATCH);
    for (let j = Math.max(0, j0); j <= Math.min(PN - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(PN - 1, i1); i++) { const k = j * PN + i, px = (i + .5) * PATCH - HALF, pz = (j + .5) * PATCH - HALF, d = Math.hypot(px - x, pz - z), add = r >= 8 ? d < r * .5 ? 2 : d < r * .95 ? 1 : 0 : d < r * .8 ? 1 : 0; if (!add || S.t[k] >= 3) continue; S.t[k] = Math.min(3, S.t[k] + add); S.c++; if (S.t[k] === 3 && [[-2, -2], [2, -2], [-2, 2], [2, 2]].some(([a, b]) => map.forest[map.cell(px + a, pz + b)])) S.v++; /* any of the four squares in the patch */ } }
  return S.v !== v; }
function pit(m, S, x, z, size) { const r = R1(clamp(size * .29, 1.1, 4) * (.88 + .24 * dice(x, z))), k = m.cell(x, z); if (Math.abs(x) > HALF - 6 || Math.abs(z) > HALF - 6 || m.water[k] || m.built[k] || m.onBridge(x, z) || m.ground(x, z) < -.5 || m.trenchDist(x, z) < r * 1.5 + 1.6) return;
  if (S.p.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * .45)) return; const P = [R1(x), R1(z), r]; if (S.p.length < PITS) S.p.push(P); else S.p[S.n % PITS] = P; S.n++; S.c++; }

// ---- small enough to save and send
// One character per building. Rounding never moves a house from damaged to ruined or back.
const grade = v => v <= 0 ? 0 : clamp(Math.round(v * .35), [1, 12, 27][stage(v)], [11, 26, 35][stage(v)]);
export function pack(S) { let t = '', k = 0; while (k < S.t.length) { let n = 1; while (S.t[k + n] === S.t[k]) n++; t += S.t[k] + n.toString(36) + ' '; k += n; } return { h: S.h.map(v => grade(v).toString(36)).join(''), t: t.trim(), p: S.p.flatMap(([x, z, r]) => [Math.round(x * 10), Math.round(z * 10), Math.round(r * 10)]) }; }
// Accepts anything, including damaged saves and messages from other players: what makes no sense counts as unharmed.
export function unpack(map, o) { const S = unhurt(map); if (!o || typeof o !== 'object') return S;
  if (typeof o.h === 'string') for (let i = 0; i < S.h.length; i++) { const v = parseInt(o.h[i], 36); if (v > 0) S.h[i] = Math.min(100, R1(v / .35)); }
  if (typeof o.t === 'string') { let k = 0; for (const run of o.t.split(' ')) { const l = +run[0], n = parseInt(run.slice(1), 36); if (!(l >= 0 && l <= 3 && n > 0) || k + n > S.t.length) break; if (l) S.t.fill(l, k, k + n); k += n; } }
  if (Array.isArray(o.p)) for (let i = 0; i + 2 < o.p.length && S.p.length < PITS; i += 3) { const [x, z, r] = o.p.slice(i, i + 3); if ([x, z, r].every(Number.isFinite) && Math.abs(x) <= HALF * 10 && Math.abs(z) <= HALF * 10) S.p.push([x / 10, z / 10, clamp(r / 10, .8, 5)]); }
  if (Array.isArray(o.exact) && o.exact.length === S.h.length && o.exact.every(v => v >= 0 && v <= 100)) S.h = [...o.exact];
  S.n = Number.isInteger(o.n) && o.n >= S.p.length ? o.n : S.p.length; S.c = S.v = 1; return S; }
// Takes on harm another computer has seen and this one missed. Nothing ever heals during a battle.
export function merge(S, T) { let v = false; T.h.forEach((h, i) => { if (h > S.h[i] + 3) { if (stage(h) === 2 && stage(S.h[i]) < 2) v = true; S.h[i] = h; S.c++; } }); T.t.forEach((l, k) => { if (l > S.t[k]) { S.t[k] = l; S.c++; if (l === 3) v = true; } }); for (const p of T.p) if (S.p.length < PITS && !S.p.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < (q[2] + p[2]) * .45)) { S.p.push(p); S.n++; S.c++; } if (v) S.v++; return v; }
// Some ground was fought over long before you came. The same craters every time, thickest between the lines.
const old = new Map(); export function scarred(map) { const n = map.land.shelled; if (!n) return null; if (!old.has(map.id)) { const S = unhurt(map); let q = 1234 + map.land.seed; const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) wound(map, S, (R() - .5) * 540, (R() + R() - 1) * 150, 6 + R() * 6); old.set(map.id, pack(S)); } return old.get(map.id); }
// How bad it is overall, 0 to 100, for the campaign map and the bill for rebuilding.
export function toll(map, S) { const wood = map.land.pines || map.buildings.length < 14, near = map.buildings.map((b, i) => [Math.abs(b.z) < 230 && b.kind !== 'tank', S.h[i]]).filter(q => q[0]), house = near.length ? near.reduce((s, q) => s + q[1], 0) / near.length / 100 : 0; let trees = 0; S.t.forEach(l => { trees += l / 3; });
  const a = Math.min(1, house * 1.5), b = Math.min(1, trees / 260), c = Math.min(1, S.p.length / PITS); return Math.round(100 * (wood ? a * .35 + b * .4 + c * .25 : a * .65 + b * .15 + c * .2)); }
