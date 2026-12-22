// Where field works may stand, and the defences a fortified town starts a battle with.
import { WORKS } from './data.js'; import { rng } from './map.js';
const ends = (map, w, k) => [-.5, -.25, 0, .25, .5].map(q => map.lay(w, q * WORKS[k].w, 0));
export const clash = (map, works, k, x, z, a) => works.some(w => Math.hypot(w.x - x, w.z - z) < 30 && ends(map, w, w.k).some(p => ends(map, { x, z, a }, k).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < (WORKS[k].d + WORKS[w.k].d) / 2 + 1)));
export const unfit = (map, works, k, x, z, a) => map.unfit(k, WORKS[k], x, z, a) || (k === 'traps' && map.bridges.some(b => Math.abs(b.x - x) < 34 && Math.abs(b.z - z) < b.hl + 34) ? 'Too close to a bridge' : clash(map, works, k, x, z, a) ? 'Too close to another position' : null);
// For each level of defences, what stands at the most exposed zone, the second and the third.
const PLAN = [null, [['trench', 'bags'], ['trench', 'bags'], ['bags']], [['bunker', 'berm', 'traps'], ['bunker', 'berm'], ['trench']], [['mines', 'wire', 'bunker', 'mines'], ['mines', 'wire', 'traps'], ['bunker']]];
const AHEAD = { traps: [12, 34], wire: [10, 28], mines: [16, 40] };
// Puts up whatever is missing for this level around the zones a side holds. `add(k, x, z, a)` builds one.
export function fortify(map, works, level, zones, side, seed, add) { const R = rng(seed), s = side ? 1 : -1; zones = [...zones].sort((a, b) => (b.z - a.z) * s).slice(0, 3);
  zones.forEach((o, i) => { const want = {}; for (let l = 1; l <= level; l++) for (const k of PLAN[l]?.[i] || []) want[k] = (want[k] || 0) + 1; for (const k in want) { let n = want[k] - works.filter(w => w.k === k && Math.hypot(w.x - o.x, w.z - o.z) < o.r + 46).length;
    for (let q = 0; q < 90 && n > 0; q++) { const [near, far] = AHEAD[k] ? AHEAD[k].map(v => v + o.r * .5) : [-6, o.r + 8], x = o.x + (R() - .5) * (o.r * 2 + 20 + q * .4), z = o.z + s * (near + (far - near) * R()), a = s * Math.PI / 2 + (R() - .5) * .4; if (unfit(map, works, k, x, z, a)) continue; add(k, x, z, a); n--; } } }); }
