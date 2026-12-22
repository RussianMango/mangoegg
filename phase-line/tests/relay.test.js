import test from 'node:test';
import assert from 'node:assert/strict';
import { packets } from '../js/relay.js';

test('relay packets survive being cut up and joined together', () => {
  const big = new Uint8Array(20000).fill(7), one = [0x30, 3, 1, 2, 3], two = [0x30, 20000 % 128 | 128, 20000 >> 7 & 127 | 128, 20000 >> 14, ...big], all = new Uint8Array([...one, ...two, 0xd0, 0]);
  for (const size of [1, 2, 7, 1400, all.length]) { const state = {}, got = []; for (let i = 0; i < all.length; i += size) for (const p of packets(state, all.slice(i, i + size))) got.push([p.kind, p.body.length]); assert.deepEqual(got, [[3, 3], [3, 20000], [13, 0]], 'pieces of ' + size); assert.equal(state.rest.length, 0); }
});
