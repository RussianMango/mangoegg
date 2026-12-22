import test from 'node:test'; import assert from 'node:assert/strict';
import { mapOf, BASES, N } from '../js/map.js'; import { findPath } from '../js/path.js'; import { PLACE_IDS } from '../js/places.js';

for (const id of PLACE_IDS) test(`battlefield ${id}: mirrored, connected, nothing stands in a road or in the water`, () => { const m = mapOf(id), bad = [];
  for (let k = 0; k < N * N; k++) { if (m.forest[k] !== m.forest[N * N - 1 - k] || m.water[k] !== m.water[N * N - 1 - k]) assert.fail('not mirrored at ' + k); }
  for (const c of ['foot', 'wheel', 'track']) for (const b of BASES) for (const o of m.objectives) { const p = findPath(m.cost[c], b.x, b.z, o.x, o.z).at(-1); assert.ok(Math.hypot(p[0] - o.x, p[1] - o.z) < 16, `${c} to ${o.id} ${o.name}: ${p}`); }
  for (const b of m.buildings) { if (m.water[m.cell(b.x, b.z)] || m.riverDist(b.x, b.z) < 13) bad.push(['wet', b.x | 0, b.z | 0]); for (const r of m.roads) for (const [x, z] of r) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * s) < b.w / 2 + 1.5 && Math.abs(dx * s + dz * c) < b.d / 2 + 1.5) { bad.push(['road', b.x | 0, b.z | 0, b.kind]); break; } } for (const o of m.buildings) if (o !== b && Math.hypot(o.x - b.x, o.z - b.z) < Math.min(b.w, b.d, o.w, o.d) * .9) bad.push(['overlap', b.x | 0, b.z | 0]); }
  assert.deepEqual(bad, []); assert.equal(new Set(m.objectives.map(o => o.id)).size, m.objectives.length); });
