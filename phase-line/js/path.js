// A* over the movement-cost grid, followed by line-of-travel smoothing.
import { N, CELL, HALF, clamp } from './map.js';
const g = new Float32Array(N * N), from = new Int32Array(N * N), stamp = new Int32Array(N * N), done = new Int32Array(N * N);
let run = 0; const heap = [], pri = [];
function push(k, p) { let i = heap.length; heap.push(k); pri.push(p);
  while (i) { const q = (i - 1) >> 1; if (pri[q] <= p) break; heap[i] = heap[q]; pri[i] = pri[q]; i = q; } heap[i] = k; pri[i] = p; }
function pop() { const top = heap[0], k = heap.pop(), p = pri.pop(), n = heap.length; if (!n) return top; let i = 0;
  for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && pri[c + 1] < pri[c]) c++; if (pri[c] >= p) break; heap[i] = heap[c]; pri[i] = pri[c]; i = c; } heap[i] = k; pri[i] = p; return top; }
const ci = v => clamp(Math.floor((v + HALF) / CELL), 0, N - 1), wc = i => i * CELL - HALF + CELL / 2;

export function nearestOpen(cost, x, z) {
  const i = ci(x), j = ci(z); if (cost[j * N + i]) return [x, z];
  for (let r = 1; r < 24; r++) { let best = null, bd = 1e9;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N || !cost[q * N + p]) continue;
      const d = (wc(p) - x) ** 2 + (wc(q) - z) ** 2; if (d < bd) { bd = d; best = [wc(p), wc(q)]; } }
    if (best) return best; }
  return [x, z];
}
// Straight-line travel is allowed only if it costs no more than the ground it replaces.
function straight(cost, x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 2); let sum = 0;
  for (let k = 0; k <= n; k++) { const t = k / n || 0, c = cost[ci(z0 + (z1 - z0) * t) * N + ci(x0 + (x1 - x0) * t)]; if (!c) return Infinity; sum += c; }
  return sum / (n + 1) * d;
}
export function findPath(cost, x0, z0, x1, z1) {
  [x1, z1] = nearestOpen(cost, x1, z1); const [sx, sz] = nearestOpen(cost, x0, z0);
  const s = ci(sz) * N + ci(sx), e = ci(z1) * N + ci(x1), ei = e % N, ej = (e / N) | 0;
  run++; heap.length = pri.length = 0; g[s] = 0; from[s] = -1; stamp[s] = run; push(s, 0);
  const h = k => { const a = Math.abs(k % N - ei), b = Math.abs(((k / N) | 0) - ej); return .6 * (Math.max(a, b) + .414 * Math.min(a, b)); };
  let best = s, bh = h(s);
  while (heap.length) {
    const k = pop(); if (done[k] === run) continue; done[k] = run;
    const hk = h(k); if (hk < bh) { bh = hk; best = k; } if (k === e) { best = k; break; }
    const i = k % N, j = (k / N) | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue; const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N) continue;
      const m = q * N + p, c = cost[m]; if (!c || done[m] === run) continue;
      if (a && b && (!cost[j * N + p] || !cost[q * N + i])) continue;
      const ng = g[k] + (a && b ? 1.414 : 1) * (c + cost[k]) / 2;
      if (stamp[m] !== run || ng < g[m]) { stamp[m] = run; g[m] = ng; from[m] = k; push(m, ng + h(m)); }
    }
  }
  const cells = []; for (let k = best; k !== -1; k = from[k]) cells.push(k); cells.reverse();
  const pts = cells.map(k => [wc(k % N), wc((k / N) | 0)]); pts[0] = [x0, z0]; if (best === e) pts[pts.length - 1] = [x1, z1];
  const out = []; let a = 0;
  while (a < pts.length - 1) {
    let b = a + 1;
    for (let t = Math.min(pts.length - 1, a + 30); t > a + 1; t--) {
      if (straight(cost, ...pts[a], ...pts[t]) <= (g[cells[t]] - g[cells[a]]) * CELL * 1.04 + .5) { b = t; break; } }
    out.push(pts[b]); a = b;
  }
  return out.length ? out : [[x1, z1]];
}
