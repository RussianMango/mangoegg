import test from 'node:test'; import assert from 'node:assert/strict'; import { Sim } from '../js/sim.js'; import { think } from '../js/ai.js'; import { createMap } from '../js/map.js';
const map = createMap();
// Whole battles, computer against computer, on seeds 5, 6, 7, 8.
test('battles finish with a base taken, and stay sane', () => { for (const seed of [5, 6, 7, 8]) { const s = new Sim({ map, seed }); for (let i = 0; i < 36000 && s.winner == null; i++) { think(s, 0); think(s, 1); s.step(); s.events.length = 0; } for (const u of s.units) for (const k of ['x', 'z', 'a', 'hp', 'sup']) assert.ok(Number.isFinite(u[k]), k);
  console.log(`seed ${seed}: winner ${s.winner} at ${(s.time / 60).toFixed(1)} min, losses ${s.teams.map(t => t.losses)}`); assert.notEqual(s.winner, null, 'seed ' + seed); assert.equal(s.bases[1 - s.winner].hold, 0); } });
