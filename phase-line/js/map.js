// The battlefield: heights, river, roads, woods, buildings. Pure data, no rendering.
// Everything is mirrored through the centre so both sides fight over fair ground.
import { PLACES } from './places.js';
export const MAP = 640, HALF = MAP / 2, CELL = 4, N = MAP / CELL;
export const WORLD = 960, WH = WORLD / 2, WN = WORLD / CELL + 1; // includes scenery beyond the playable area
export const WATER = -1.3;

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { // mulberry32 with readable state
  const f = () => { f.s = (f.s + 0x6D2B79F5) | 0; let t = Math.imul(f.s ^ f.s >>> 15, 1 | f.s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.s = seed | 0; return f;
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const fbm = (x, y) => noise(x, y) * .57 + noise(x * 2.1 + 9, y * 2.1) * .29 + noise(x * 4.3, y * 4.3 + 5) * .14;
const sym = (f, x, z) => (f(x, z) + f(-x, -z)) / 2;

export const BRIDGE = { hw: 6, hl: 22, y: 0.9 };
export const BASES = [{ x: -14, z: 284 }, { x: 14, z: -284 }];
export const FIELD = { w: 118, d: 88 };

function spline(p) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c, n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2);
    for (let k = 0; k < n; k++) { const t = k / n, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1)]); }
  }
  out.push(p[p.length - 1]); return out;
}

// Maps never change once made, so each is worked out only once.
const made = new Map(); export const mapOf = id => { if (!PLACES[id]) id = 'stonebridge'; if (!made.has(id)) made.set(id, createMap(id)); return made.get(id); };
export function createMap(id = 'stonebridge') {
  const place = PLACES[id] || PLACES.stonebridge, L = place.land, W = L.river, S = L.seed;
  const riverZ = x => W ? W.amp * Math.sin(x * W.k) : 0;
  const riverDist = (x, z) => W ? Math.abs(z - riverZ(x)) / Math.hypot(1, W.amp * W.k * Math.cos(x * W.k)) / W.wide : 999; // in widths of an ordinary river
  const bridges = (W?.bridges || []).map(x => ({ x, z: riverZ(x), hl: BRIDGE.hl * Math.max(1, W.wide) })), TRENCHES = L.trenches.flatMap(t => [t, t.map(([x, z]) => [-x, -z])]), OBJECTIVES = L.zones;
  // Where the front runs before the first shot: along the river, or winding across open country.
  const front = x => W ? 1.4 * riverZ(x) : 16 * Math.sin(x * .013) + 7 * Math.sin(x * .037);
  const town = L.paved ? 1 : 0;
  function rawHeight(x, z) {
    const d = riverDist(x, z);
    let h = 13 * L.rough * Math.max(0, sym((a, b) => fbm(a / 95 + 40 + S, b / 95 + 40), x, z) * 1.9 - .55);
    if (town) h *= lerp(.12, 1, smooth(150, 260, Math.hypot(x * .8, z)));
    for (const [hx, hz, up, r] of L.hills) for (const s of hx || hz ? [1, -1] : [1]) h += up * Math.exp(-((x - hx * s) ** 2 + (z - hz * s) ** 2) / (r * r));
    if (L.runway) h *= smooth(16, 70, Math.abs(z));
    for (const s of [1, -1]) h *= lerp(.25, 1, smooth(30, 90, Math.hypot(x + 14 * s, z - 284 * s)));
    h = h * smooth(14, 80, d) + .7; if (!W) return h;
    const ford = Math.min(...W.fords.map(f => Math.abs(x - f)));
    return h - lerp(2.35, 5, smooth(12, 26, ford)) * (1 - smooth(5, 17, d));
  }
  // The steppe is a grid of big fields, slightly turned from north, with planted tree lines on some borders.
  function fieldAt(x, z) {
    const c = Math.cos(L.turn), s = Math.sin(L.turn), u = (x * c + z * s) / FIELD.w, v = (-x * s + z * c) / FIELD.d, i = Math.round(u), j = Math.round(v);
    const du = (.5 - Math.abs(u - i)) * FIELD.w, dv = (.5 - Math.abs(v - j)) * FIELD.d, eu = u > i ? i : i - 1, ev = v > j ? j : j - 1;
    const h = (a, b, k) => Math.min(hash(a + 50 * k + S, b), hash(-a - 1 + 50 * k + S, -b)); // same tree lines on both halves
    const belt = du < dv ? (du < 6.5 && dv > 13 && h(eu, j, 1) < .3 * L.belts) : (dv < 6.5 && du > 13 && h(ev, i, 7) < .36 * L.belts);
    return { i, j, edge: Math.min(du, dv), belt, crop: L.crops ? (L.crops[Math.floor(hash(i * 7 + 3 + S, j * 13 + 5) * L.crops.length)] + .5) / 6 : hash(i * 7 + 3 + S, j * 13 + 5), across: (hash(i + S, j) > .5 ? u * FIELD.w : v * FIELD.d) };
  }
  const height = new Float32Array(WN * WN);
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) height[j * WN + i] = rawHeight(i * CELL - WH, j * CELL - WH);
  const ground = (x, z) => {
    const u = clamp((x + WH) / CELL, 0, WN - 1.001), v = clamp((z + WH) / CELL, 0, WN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * WN + i;
    return (height[k] * (1 - a) + height[k + 1] * a) * (1 - b) + (height[k + WN] * (1 - a) + height[k + WN + 1] * a) * b;
  };
  const onBridge = (x, z) => bridges.some(b => Math.abs(x - b.x) < BRIDGE.hw && Math.abs(z - b.z) < b.hl);
  const surface = (x, z) => onBridge(x, z) ? Math.max(BRIDGE.y, ground(x, z)) : ground(x, z);

  const roads = L.roads.map(spline); for (const r of L.roads) roads.push(spline(r).map(([x, z]) => [-x, -z]));
  // Cottages are scattered by chance, so any that would land on a road or in the river are left out.
  const inRoad = ([x, z, w, d, , a]) => { const c = Math.cos(a), s = Math.sin(a); return roads.some(r => r.some(p => { const dx = p[0] - x, dz = p[1] - z; return Math.abs(dx * c - dz * s) < w / 2 + 2 && Math.abs(dx * s + dz * c) < d / 2 + 2; })); };
  const buildings = L.houses.filter((h, i) => h[6] || L.classic || (!inRoad(h) && riverDist(h[0], h[1]) > 15 && !L.houses.some((o, j) => j !== i && (o[6] || j < i) && Math.hypot(o[0] - h[0], o[1] - h[1]) < Math.min(h[2], h[3]) * .9 + (o[6] ? 6 : 0)))).flatMap(([x, z, w, d, h, a, kind]) => [{ x, z, w, d, h, a, kind }, { x: -x, z: -z, w, d, h, a, kind }]);

  const forest = new Uint8Array(N * N), road = new Uint8Array(N * N), built = new Float32Array(N * N), urban = new Uint8Array(N * N), water = new Uint8Array(N * N), trench = new Uint8Array(N * N), brush = new Uint8Array(N * N);
  const cx = i => i * CELL - HALF + CELL / 2;
  for (const r of roads) for (const [x, z] of r) {
    const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
    if (i >= 0 && j >= 0 && i < N && j < N) road[j * N + i] = 1;
  }
  for (let k = 0; k < N * N / 2; k++) road[k] = road[N * N - 1 - k] = road[k] | road[N * N - 1 - k];
  for (const t of TRENCHES) for (let s = 0; s < t.length - 1; s++) for (let q = 0; q <= 12; q++) {
    const x = lerp(t[s][0], t[s + 1][0], q / 12), z = lerp(t[s][1], t[s + 1][1], q / 12), i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
    if (!road[j * N + i]) trench[j * N + i] = 1; }
  for (let k = 0; k < N * N / 2; k++) trench[k] = trench[N * N - 1 - k] = trench[k] | trench[N * N - 1 - k];
  const nearRoad = (i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < N && q < N && road[q * N + p]) return true; } return false; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx(i), z = cx(j), k = j * N + i;
    for (const b of buildings) {
      const dx = x - b.x, dz = z - b.z, c = Math.cos(b.a), s = Math.sin(b.a), u = Math.abs(dx * c - dz * s), v = Math.abs(dx * s + dz * c);
      if (u < b.w / 2 + .8 && v < b.d / 2 + .8) built[k] = b.h;
      if (u < b.w / 2 + 9 && v < b.d / 2 + 9) urban[k] = 1;
    }
    if (ground(x, z) < WATER - .75 && !onBridge(x, z)) water[k] = 1;
    const n = sym((a, b) => fbm(a / 52 + 7 + S, b / 52 + 90), x, z);
    const clear = nearRoad(i, j, 2) || riverDist(x, z) < 21 || BASES.some(b => Math.hypot(x - b.x, z - b.z) < 58) ||
      OBJECTIVES.some(o => Math.hypot(x - o.x, z - o.z) < o.r - 4) || buildings.some(b => Math.hypot(x - b.x, z - b.z) < Math.max(17, Math.hypot(b.w, b.d) / 2 + 5)) || (L.runway && Math.abs(z) < 46 && Math.abs(x) < 260);
    if ((n > L.woods || fieldAt(x, z).belt) && !clear && !trench[k]) forest[k] = 1;
  }
  const cell = (x, z) => clamp(Math.floor((z + HALF) / CELL), 0, N - 1) * N + clamp(Math.floor((x + HALF) / CELL), 0, N - 1);

  const nearTrench = (i, j) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (trench[clamp(j + b, 0, N - 1) * N + clamp(i + a, 0, N - 1)]) return true; return false; };
  // Thickets: tall bushes along the woods and in rough corners, big enough to hide a tank.
  for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { const k = j * N + i, x = cx(i), z = cx(j); if (forest[k] || built[k] || water[k] || trench[k] || nearRoad(i, j, 1) || nearTrench(i, j) || riverDist(x, z) < 20 || (L.runway && Math.abs(z) < 40) || BASES.some(b => Math.hypot(x - b.x, z - b.z) < 45)) continue;
    const edge = forest[k - 1] || forest[k + 1] || forest[k - N] || forest[k + N] || forest[k - 2] || forest[k + 2] || forest[k - 2 * N] || forest[k + 2 * N], q = sym((a, b) => noise(a / 13 + 31 + S, b / 13 + 77), x, z); if (q > (edge ? .5 : .74)) brush[k] = 1; }

  // Movement cost per class; 0 means impassable.
  const cost = { foot: new Float32Array(N * N), wheel: new Float32Array(N * N), track: new Float32Array(N * N), air: new Float32Array(N * N) };
  for (let k = 0; k < N * N; k++) {
    const i = k % N, j = (k / N) | 0, edge = i < 1 || j < 1 || i > N - 2 || j > N - 2;
    if (!edge) cost.air[k] = 1;
    if (water[k] || built[k] || edge) continue;
    cost.foot[k] = forest[k] ? 1.35 : road[k] ? .9 : 1;
    if (!forest[k]) { cost.wheel[k] = road[k] ? .6 : 1.25; cost.track[k] = road[k] ? .75 : 1; if (trench[k]) { cost.wheel[k] += 3; cost.track[k] += 1; } }
  }
  // Keep vehicles from planning paths that scrape along obstacles.
  for (const c of ['wheel', 'track']) { const src = cost[c].slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (src[k] && !road[k] && !brush[k] && (!src[k - 1] || !src[k + 1] || !src[k - N] || !src[k + N])) cost[c][k] = src[k] + 1.6; } }

  const thicket = (x, z, n) => { const c = [], out = []; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, d = Math.hypot(cx(i) - x, cx(j) - z); if (d < 40 && brush[k] && cost.track[k]) c.push([d, cx(i), cx(j)]); } c.sort((a, b) => a[0] - b[0]); for (const [, a, b] of c) if (out.length < n && out.every(p => Math.hypot(p[0] - a, p[1] - b) > 9)) out.push([a, b]); return out; };
  // Trenches as built: cut wherever a road runs through.
  const runs = []; for (const t of TRENCHES) { let run = []; const end = () => { if (run.length > 6) runs.push(run.filter((p, i) => i === 0 || i === run.length - 1 || i % 3 === 0)); run = []; };
    for (let s = 0; s < t.length - 1; s++) { const n = Math.ceil(Math.hypot(t[s + 1][0] - t[s][0], t[s + 1][1] - t[s][1])); for (let q = 0; q < n; q++) { const p = [lerp(t[s][0], t[s + 1][0], q / n), lerp(t[s][1], t[s + 1][1], q / n)]; if (roads.some(r => r.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 5.5))) end(); else run.push(p); } } end(); }
  const trenchDist = (x, z) => { let d = 9; for (const r of runs) { if (Math.abs(r[0][0] - x) > 130) continue; for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], [bx, bz] = r[i], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1); d = Math.min(d, Math.hypot(ax + ux * t - x, az + uz * t - z)); } } return d; };
  // How far below ground level a trench floor is here: walls are steep, both ends ramp up.
  const trenchDepth = (x, z) => { if (!trench[cell(x, z)] && !trench[cell(x + 2, z + 2)] && !trench[cell(x - 2, z - 2)] && !trench[cell(x + 2, z - 2)] && !trench[cell(x - 2, z + 2)]) return 0; const d = trenchDist(x, z); if (d > 1.2) return 0; let e = 9; for (const r of runs) for (const p of [r[0], r[r.length - 1]]) e = Math.min(e, Math.hypot(p[0] - x, p[1] - z)); return 1.55 * (1 - smooth(.9, 1.2, d)) * smooth(0, 3.5, e); };
  // ---- defensive positions: trenches and the outside walls of buildings are lines that men spread along
  const line = (p, closed) => { if (closed) p = [...p, p[0]]; const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, at, len: at[at.length - 1], closed }; };
  const lines = { trench: runs.map(t => line(t)), house: buildings.map(b => { const c = Math.cos(b.a), s = Math.sin(b.a), w = b.w / 2 - .55, d = b.d / 2 - .55; return line([[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + u * c + v * s, b.z - u * s + v * c]), true); }) };
  const along = (l, s) => { s = l.closed ? ((s % l.len) + l.len) % l.len : clamp(s, 0, l.len); let i = 1; while (i < l.p.length - 1 && l.at[i] < s) i++; const a = l.p[i - 1], b = l.p[i], L = l.at[i] - l.at[i - 1], t = (s - l.at[i - 1]) / L; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), nx: (b[1] - a[1]) / L, nz: -(b[0] - a[0]) / L }; };
  const nearest = (l, x, z) => { let s = 0, d = 1e9; for (let q = 0; q <= l.len; q += .5) { const p = along(l, q), e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; s = q; } } return { s, d }; };
  const width = men => men * 1.55 + 2.5;
  // ---- field works built during a battle: they change the ground, the cover and where vehicles can go
  const virgin = { forest: forest.slice(), built: built.slice(), foot: cost.foot.slice(), wheel: cost.wheel.slice(), track: cost.track.slice() };
  const plain = { trench: trench.slice(), wheel: cost.wheel.slice(), track: cost.track.slice(), runs: runs.length }, extra = new Map();
  const lay = (w, u, v) => { const c = Math.cos(w.a), s = Math.sin(w.a); return [w.x + v * c - u * s, w.z + v * s + u * c]; }; // u runs along the front, v towards the enemy
  const digLine = w => { const r = []; for (let i = 0; i <= 8; i++) r.push(lay(w, (i / 8 - .5) * 25, [0, 0, 1.3, 1.3, 0, -1.1, -1.1, 0, 0][i])); r.face = [Math.cos(w.a), Math.sin(w.a)]; return r; };
  // Lasting damage: a wood shot to pieces hides nobody and lets vehicles through, a house brought down can be seen over. The field works must be laid again afterwards.
  function harm(S) { forest.set(virgin.forest); built.set(virgin.built); cost.foot.set(virgin.foot); plain.wheel.set(virgin.wheel); plain.track.set(virgin.track); if (!S) return;
    const n = N / 2; S.t.forEach((l, q) => { if (l < 3) return; const i = q % n * 2, j = (q / n | 0) * 2; for (const k of [j * N + i, j * N + i + 1, (j + 1) * N + i, (j + 1) * N + i + 1]) if (virgin.forest[k]) { forest[k] = 0; if (cost.foot[k]) { cost.foot[k] = 1.15; plain.wheel[k] = 2.4; plain.track[k] = 1.3; } } });
    buildings.forEach((b, q) => { if (!(S.h[q] > 75)) return; const c = Math.cos(b.a), s = Math.sin(b.a), r = Math.hypot(b.w, b.d) / 2 + 2, at = v => Math.floor((v + HALF) / CELL); for (let j = at(b.z - r); j <= at(b.z + r); j++) for (let i = at(b.x - r); i <= at(b.x + r); i++) { const k = j * N + i, dx = cx(i) - b.x, dz = cx(j) - b.z; if (built[k] && Math.abs(dx * c - dz * s) < b.w / 2 + .8 && Math.abs(dx * s + dz * c) < b.d / 2 + .8) built[k] = Math.min(built[k], 2.6); } }); }
  function works(list) { trench.set(plain.trench); cost.wheel.set(plain.wheel); cost.track.set(plain.track); runs.length = plain.runs; extra.clear();
    for (const w of list) { if (w.t < 1) continue; if (w.k === 'trench') { const r = digLine(w); runs.push(r); extra.set(w.id, { k: 'trench', l: line(r), w }); for (let i = 1; i < r.length; i++) for (let q = 0; q <= 4; q++) { const k = cell(lerp(r[i - 1][0], r[i][0], q / 4), lerp(r[i - 1][1], r[i][1], q / 4)); if (!trench[k]) { trench[k] = 1; if (cost.wheel[k]) cost.wheel[k] += 3; if (cost.track[k]) cost.track[k] += 1; } } }
      else if (w.k === 'bags' || w.k === 'bunker') { const h = w.k === 'bags' ? 6.4 : 3.5, v = w.k === 'bags' ? -1.15 : .9; extra.set(w.id, { k: w.k, l: line([lay(w, -h, v), lay(w, h, v)]), w }); }
      if (w.k === 'traps' || w.k === 'bunker') { const h = w.k === 'traps' ? 9 : 4; for (let u = -h; u <= h; u += 1) for (const v of w.k === 'traps' ? [-1.5, 0, 1.5] : [-3, -1, 1, 3]) { const k = cell(...lay(w, u, v)); cost.wheel[k] = cost.track[k] = 0; } } } }
  // Why something of this footprint cannot be built here, or null when it can.
  function unfit(k, W, x, z, a) { const w = { x, z, a }; for (let u = -W.w / 2; u <= W.w / 2 + .01; u += W.w / 8) for (const v of [-W.d / 2, 0, W.d / 2]) { const [px, pz] = lay(w, u, v), q = cell(px, pz); if (Math.abs(px) > HALF - 8 || Math.abs(pz) > HALF - 8) return 'Too close to the edge'; if (built[q]) return 'A building is in the way'; if (forest[q] || brush[q]) return 'Trees are in the way'; if (water[q] || riverDist(px, pz) < 15) return 'Too close to the water'; if (road[q] && k !== 'bags' && k !== 'traps') return 'Keep the road clear'; if (trenchDist(px, pz) < 3.4) return 'Too close to a trench'; } return null; }

  // What could infantry defend at this point? Returns one post per squad (men = squad sizes), facing dir.
  function defence(x, z, men, dir) {
    const fx = Math.cos(dir), fz = Math.sin(dir); let kind = null, i = -1, s = 0, best = 8;
    buildings.forEach((b, k) => { if (b.kind === 'tank') return; const c = Math.cos(b.a), n = Math.sin(b.a), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * n) < b.w / 2 + 2.5 && Math.abs(dx * n + dz * c) < b.d / 2 + 2.5) { kind = 'house'; i = k; } });
    if (!kind) lines.trench.forEach((l, k) => { const n = nearest(l, x, z); if (n.d < best) { best = n.d; kind = 'trench'; i = k; s = n.s; } });
    let made = null; if (kind !== 'house') for (const [id, e] of extra) { const n = nearest(e.l, x, z); if (n.d < best) { best = n.d; kind = e.k; i = -1; s = n.s; made = e; } }
    if (kind) { const l = made ? made.l : lines[kind][i]; if (kind === 'house') s = nearest(l, buildings[i].x + fx * 40, buildings[i].z + fz * 40).s;
      const total = men.reduce((t, m) => t + width(m), 0); let q = s - Math.min(total, l.len) / 2; if (!l.closed) q = clamp(q, 0, Math.max(0, l.len - total)); const posts = []; let used = 0;
      for (const m of men) { if (used && used + width(m) > l.len + 3) break; const c = q + width(m) / 2, p = along(l, c), sg = kind === 'house' || made && made.k !== 'trench' && p.nx * Math.cos(made.w.a) + p.nz * Math.sin(made.w.a) > 0 || p.nx * fx + p.nz * fz >= 0 ? 1 : -1; posts.push({ x: p.x, z: p.z, a: Math.atan2(p.nz * sg, p.nx * sg), def: made ? { k: kind, w: made.w.id, s: c, sg } : { k: kind, i, s: c, sg } }); q += width(m); used += width(m); }
      return { kind, posts }; }
    if (Math.abs(x) < HALF && Math.abs(z) < HALF && forest[cell(x, z)]) { const c = []; for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const px = cx(k), pz = cx(j), d = Math.hypot(px - x, pz - z); if (d < 34 && forest[j * N + k]) c.push([d - ((px - x) * fx + (pz - z) * fz) * .35, px, pz]); } c.sort((a, b) => a[0] - b[0]); const posts = [];
      for (const [, px, pz] of c) if (posts.length < men.length && posts.every(p => Math.hypot(p.x - px, p.z - pz) > 11)) posts.push({ x: px, z: pz, a: dir, def: { k: 'wood', x: px, z: pz, a: dir } }); return { kind: 'wood', posts }; }
    return null;
  }
  // Where each man of a squad stands at its post: [x, z, facing]
  function spots(def, men) { const out = [], l = def.k === 'wood' ? null : def.w ? extra.get(def.w)?.l : lines[def.k]?.[def.i], gap = l ? Math.min(1.55, def.k === 'trench' ? 9 : l.len / men) : 0; if (!l && def.k !== 'wood') return null;
    for (let m = 0; m < men; m++) { if (def.k === 'wood') { const a = m * 2.4 + def.x, r = 1.6 + 4.6 * Math.sqrt(m / men); out.push([def.x + Math.cos(a) * r, def.z + Math.sin(a) * r, def.a + (hash(m, 3) - .5) * .9]); }
      else { const p = along(l, def.s + (m - (men - 1) / 2) * gap); out.push([p.x, p.z, Math.atan2(p.nz * def.sg, p.nx * def.sg)]); } } return out; }

  return { id: place.id, place, land: L, front, bridges, riverZ, riverDist, fieldAt, objectives: OBJECTIVES, trenches: TRENCHES, defence, spots, works, harm, unfit, lay, thicket, runs, trenchDist, trenchDepth, brush, ground, surface, height, roads, buildings, forest, road, built, urban, water, trench, cost, cell, onBridge };
}
