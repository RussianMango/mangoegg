// The sound of every vehicle, worked out from its real engine: how many cylinders fire, how often, through what kind of exhaust, and what it rolls on.
import { RATE, make, low, high, mix, noise, drive, loop, even } from './synth.js';
const R = Math.random, rr = (a, b) => a + (b - a) * R(), TAU = Math.PI * 2;
// Each entry has the number of cylinders, [idle, flat out] revs, the gears and what it rolls on. Then, where it matters,
// two (a two-stroke, which fires twice as often), pipe (how open the exhaust is, in Hz), knock (diesel clatter), odd (uneven firing),
// blow (whine of a turbo or blower, and its pitch as a multiple of engine speed) and vol (loudness).
const E = (cyl, rpm, gears, on, o) => ({ cyl, rpm, gears, on, pipe: 520, knock: .4, odd: .12, blow: [.05, 46], vol: .5, ...o });
export const ENGINES = {
  // tanks
  abrams:  { turbine: 1, rpm: [2150, 3000], gears: 0, on: 'pads', vol: .5 }, // gas turbine: a jet's rush and whine, no beat at all
  leo2a4m: E(12, [650, 2600], 4, 'pads', { pipe: 430, blow: [.07, 41] }), leo2a7: E(12, [650, 2600], 4, 'pads', { pipe: 400, blow: [.08, 41] }),
  k2:      E(12, [700, 2700], 5, 'pads', { pipe: 560, blow: [.1, 38] }),
  t90m:    E(12, [800, 2000], 7, 'steel', { pipe: 760, knock: .75, odd: .2, blow: [.06, 52], vol: .56 }),
  t64:     E(5, [900, 2800], 7, 'steel', { two: 1, pipe: 980, knock: .3, odd: .1, blow: [.26, 11.5], vol: .56 }), // five cylinders with two pistons each; it howls
  // tracked carriers and guns
  bradley: E(8, [750, 2600], 4, 'pads', { pipe: 600, odd: .22, vol: .48 }), bmp3: E(10, [800, 2600], 5, 'steel', { pipe: 720, knock: .55, odd: .3, vol: .5 }), puma: E(10, [800, 4250], 6, 'pads', { pipe: 640, odd: .18, blow: [.09, 30], vol: .44 }),
  gepard:  E(10, [700, 2200], 4, 'pads', { pipe: 520, odd: .24 }), shilka: E(6, [600, 2000], 5, 'steel', { pipe: 640, knock: .7, odd: .16 }), tunguska: E(12, [800, 2000], 5, 'steel', { pipe: 700, knock: .65, odd: .2 }),
  nona:    E(6, [800, 2600], 5, 'steel', { pipe: 700, knock: .6, odd: .34, vol: .46 }), m113: E(6, [650, 2800], 3, 'steel', { two: 1, pipe: 1150, knock: .25, odd: .06, blow: [.2, 6.2], vol: .5 }), // the two-stroke scream
  // wheeled armour
  stryker: E(6, [700, 2500], 6, 'tyres', { vol: .42 }), lav6: E(6, [650, 2100], 7, 'tyres', { pipe: 470, vol: .42 }),
  bison:   E(6, [650, 2800], 5, 'tyres', { two: 1, pipe: 1050, knock: .25, odd: .06, blow: [.17, 6.2], vol: .44 }), rosomak: E(6, [600, 2100], 7, 'tyres', { pipe: 420, blow: [.08, 44], vol: .42 }), btr4: E(8, [700, 2200], 5, 'tyres', { pipe: 600, odd: .2, vol: .44 }),
  fennek:  E(6, [700, 2300], 6, 'tyres', { pipe: 360, knock: .3, vol: .32 }), tapv: E(6, [700, 2200], 6, 'tyres', { pipe: 480, vol: .38 }), brdm: E(6, [750, 3000], 6, 'tyres', { pipe: 520, knock: .5, vol: .36 }), tigr: E(4, [750, 2300], 5, 'tyres', { pipe: 560, knock: .6, vol: .36 }), kozak: E(6, [700, 2700], 6, 'tyres', { pipe: 540, vol: .36 }), bars: E(6, [750, 3000], 6, 'tyres', { pipe: 600, vol: .36 }), rbs70: E(6, [750, 3000], 6, 'tyres', { pipe: 480, vol: .32 }),
  // trucks
  fmtv: E(6, [700, 2400], 7, 'tyres', { pipe: 500, vol: .36 }), msvs: E(6, [650, 2100], 6, 'tyres', { pipe: 520, vol: .36 }), man: E(6, [600, 1900], 12, 'tyres', { pipe: 380, vol: .34 }), jelcz: E(6, [650, 2200], 9, 'tyres', { pipe: 430, vol: .34 }), kraz: E(8, [650, 2100], 8, 'tyres', { pipe: 820, knock: .7, odd: .24, vol: .4 }), ural: E(8, [650, 2100], 5, 'tyres', { pipe: 860, knock: .75, odd: .26, vol: .4 }),
  // helicopters: blades and rotor speed set the beat
  apache: { blades: 4, rpm: [280, 289], gears: 0, slap: .75, tail: 5.8, vol: .85 }, tiger: { blades: 4, rpm: [312, 322], gears: 0, slap: .5, tail: 11, vol: .8 }, griffon: { blades: 4, rpm: [314, 324], gears: 0, slap: 1, tail: 10.2, vol: .85 }, mi24: { blades: 5, rpm: [232, 240], gears: 0, slap: 1.15, tail: 14, vol: .95 },
  ka52: { blades: 3, twin: 1, rpm: [290, 300], gears: 0, slap: .8, tail: 0, vol: .9 }, // two rotors turning against each other, no tail rotor
  // drones
  puma20: { prop: 1, hz: 96, soft: 1, rpm: [900, 1000], gears: 0, vol: .12 }, raven: { prop: 1, hz: 118, soft: 1, rpm: [900, 1000], gears: 0, vol: .13 }, flyeye: { prop: 1, hz: 84, soft: 1, rpm: [900, 1000], gears: 0, vol: .12 }, orlan: { prop: 1, hz: 62, petrol: 1, rpm: [900, 1000], gears: 0, vol: .24 }, quad: { prop: 4, hz: 172, rpm: [900, 1000], gears: 0, vol: .2 },
  fpv: { prop: 4, hz: 330, rpm: [800, 1000], gears: 0, vol: .26 }, loiter: { prop: 1, hz: 176, rpm: [900, 1000], gears: 0, vol: .24 }, warmate: { prop: 1, hz: 152, rpm: [900, 1000], gears: 0, vol: .22 }, switchblade: { prop: 1, hz: 208, rpm: [900, 1000], gears: 0, vol: .22 },
};
for (const [a, b] of [['mshorad', 'stryker'], ['m1129', 'stryker'], ['gepardUa', 'gepard'], ['rak', 'rosomak']]) ENGINES[a] = ENGINES[b]; // the same machine underneath
// Adds a layer at a set loudness, so that each one keeps its place whatever the engine.
const lay = (out, d, v) => { let q = 0; for (const x of d) q += x * x; const k = v / Math.sqrt(q / d.length + 1e-12); for (let i = 0; i < d.length; i++) out[i] += d[i] * k; return out; };
const LEN = 2.6; // seconds in a loop, rounded to whole turns of the engine so that the join falls on the beat
// Recorded, so to speak, at the middle of its range; played faster or slower for other speeds.
export const middle = S => Math.sqrt(S.rpm[0] * S.rpm[1]);
function piston(S) { const rev = 60 / middle(S), cyc = rev * (S.two ? 1 : 2), s = Math.round(LEN / cyc) * cyc, wear = Array.from({ length: S.cyl }, () => [rr(1 - S.odd * 2.2, 1), rr(-S.odd, S.odd) * .5]), step = cyc / S.cyl;
  return loop(s, n => { const thump = new Float32Array(n), bark = new Float32Array(n), snap = new Float32Array(n), w = Math.min(.0045, step * .4), decay = step * .3;
    for (let k = 0, t = 0; (t = (k + .5) * step) * RATE < n; k++) { const [v, off] = wear[k % S.cyl], at = (t + off * step) * RATE | 0, a = v * rr(.86, 1); for (let i = Math.max(0, -at); i < step * RATE * 1.5 && at + i < n; i++) { const q = i / RATE, e = a * Math.min(1, q * 2500); thump[at + i] += e * Math.exp(-q / w); bark[at + i] += e * Math.exp(-q / decay) * (R() * 1.7 - .55); if (q < .005) snap[at + i] += (R() * 2 - 1) * a * Math.exp(-q / .0009); } }
    const out = new Float32Array(n), spin = new Float32Array(n), [bv, bk] = S.blow, f = Math.round(bk * s / rev) / s; for (let i = 0; i < n; i++) { const p = TAU * f * i / RATE; spin[i] = Math.sin(p) + .4 * Math.sin(2 * p) + (S.two ? .3 * Math.sin(3 * p) : 0); }
    lay(out, high(low(thump, 210, 210), 48, 2), .5); lay(out, high(low(bark, S.pipe * 1.7, S.pipe * 1.7), 150, 2), .85); lay(out, high(low(snap, 5200, 5200, 1), 1100), S.knock * .5); lay(out, high(low(noise(n, () => 1), 480, 480), 70), .28); lay(out, spin, bv * 1.2); return drive(out, 1.1); }, 1); }
function turbine() { return loop(LEN, n => { const rush = low(noise(n, () => 1), 1500, 1500), out = make(n / RATE); mix(out, rush, 0, 1.5); mix(out, low(noise(n, () => 1), 160, 160), 0, 2); const F = [1180, 1766, 2360, 3410].map(f => Math.round(f * LEN) / LEN), V = [.085, .03, .05, .035]; for (let i = 0; i < n; i++) { const t = i / RATE; F.forEach((f, q) => { out[i] += V[q] * Math.sin(TAU * f * t); }); } return out; }); }
function rotor(S) { const rev = 60 / S.rpm[1], s = Math.round(2.4 / rev) * rev, beat = rev / S.blades, chop = Array.from({ length: S.blades }, () => rr(.82, 1)); return loop(s, n => { const thump = new Float32Array(n), slap = new Float32Array(n), air = noise(n, t => .22 + Math.exp(-(t % beat) / beat * 3.6)), whine = new Float32Array(n);
    const beats = (at, v) => { for (let k = 0; (k * beat + at) * RATE < n; k++) { const o = (k * beat + at) * RATE | 0, a = v * chop[k % S.blades]; for (let i = 0; i < beat * RATE && o + i < n; i++) { const t = i / RATE; thump[o + i] += a * Math.sin(TAU * 62 * t) * Math.exp(-t * 34); slap[o + i] += a * (R() * 2 - 1) * (Math.exp(-(((t - .007) / .005) ** 2)) + .3 * Math.exp(-t / .012)); } } }; beats(0, 1); if (S.twin) beats(beat * .5, .9); // the second rotor falls between the beats of the first
    const tail = S.tail && Math.round(S.tail / rev * s) / s, eng = Math.round(2650 * s) / s; for (let i = 0; i < n; i++) { const t = i / RATE; whine[i] = .5 * Math.sin(TAU * eng * t) + .25 * Math.sin(TAU * eng * 1.5 * t) + (tail ? Math.sin(TAU * tail * t) + .6 * Math.sin(TAU * 2 * tail * t) + .4 * Math.sin(TAU * 3 * tail * t) : 0); }
    const out = new Float32Array(n); lay(out, high(thump, 40), .55); lay(out, high(low(slap, 1300, 1300), 160), .6 * S.slap); lay(out, high(low(air, 2300, 2300), 260), .34); lay(out, whine, tail ? .15 : .05); return drive(out, 1); }, 1); }
function props(S) { return loop(2.4, n => { const d = new Float32Array(n), ph = [0, 0, 0, 0], N = S.prop; for (let i = 0; i < n; i++) { const t = i / RATE; let v = 0; for (let m = 0; m < N; m++) { ph[m] += S.hz * (1 + m * .029 + .012 * Math.sin(t * (2 + m) * 2.618 + m)) / RATE; const p = ph[m] % 1; v += (S.soft ? Math.sin(TAU * ph[m]) * .6 + (p * 2 - 1) * .16 : (p * 2 - 1) * .32) + Math.sin(TAU * ph[m] * 4) * (S.soft ? .16 : .12); if (S.petrol) v += Math.exp(-p * 9) * (.9 + .35 * R()) * ((ph[m] | 0) % 2 ? 1 : .72); } d[i] = v; } mix(d, low(noise(n, () => 1), 1600, 1600), 0, .22); return high(low(d, S.petrol ? 1900 : 3000, S.petrol ? 1900 : 3000, 1), S.petrol ? 90 : 170); }); }
// What it rolls on, recorded at 10 m/s.
export const GROUND = {
  steel: () => loop(2.6, n => { const d = low(noise(n, () => 1), 260, 260); for (let t = 0; t < n / RATE; t += .066 * rr(.93, 1.07)) { const c = make(.05), f = rr(900, 1500); for (let i = 0; i < c.length; i++) { const q = i / RATE; c[i] = (Math.sin(TAU * f * q) * .5 + Math.sin(TAU * f * 2.31 * q) * .3 + (R() * 2 - 1) * .6) * Math.exp(-q / .007); } mix(d, c, t, rr(.12, .4)); } for (let k = 0; k < 3; k++) { const L = rr(.2, .5), c = make(L), f = rr(1500, 2500); let p = 0; for (let i = 0; i < c.length; i++) { const q = i / c.length; p += TAU * f * (1 + .05 * Math.sin(q * 17)) / RATE; c[i] = Math.sin(p) * Math.sin(Math.PI * q) ** 2; } mix(d, c, rr(.4, 2), .07); } return d; }), // bare links clatter and squeal
  pads: () => loop(2.6, n => { const d = low(noise(n, () => 1), 380, 380); for (let t = 0; t < n / RATE; t += .072 * rr(.96, 1.04)) mix(d, low(noise(.03 * RATE | 0, q => Math.exp(-q / .006)), 1500, 1500, 1), t, rr(.2, .34)); for (let i = 0; i < n; i++) d[i] += .035 * Math.sin(TAU * 560 / 2.6 * i / RATE); return d; }), // rubber pads: a heavy whirr
  tyres: () => loop(2.6, n => { const d = low(noise(n, () => 1), 620, 620), h = high(low(noise(n, () => 1), 2600, 2600), 700); for (let i = 0; i < n; i++) { const t = i / RATE; d[i] = d[i] * (1 + .25 * Math.sin(TAU * 105 * t)) + h[i] * .3; } return d; }),
};
export const engine = look => { const S = ENGINES[look]; return drive(even(S.turbine ? turbine() : S.blades ? rotor(S) : S.prop ? props(S) : piston(S), .2), 1); };
export const ground = k => drive(even(GROUND[k](), .2), 1);

// The driver: turns speed over the ground into engine speed, gear by gear, and how hard the engine is working. m is remembered between calls.
export function pace(S, m, speed, top, dt) { const s = Math.min(1, Math.abs(speed) / top), acc = (s - (m.s ?? s)) / Math.max(dt, .01); m.s = s; let r; if (!S.gears) r = S.turbine ? Math.min(1, s * .8 + Math.max(0, acc) * .6) : s; else { const p = s * S.gears * .999; m.g ??= Math.floor(p); if (p >= m.g + 1) m.g = Math.floor(p); else if (p < m.g - .18) m.g = Math.floor(p); r = m.g ? .4 + .6 * Math.max(0, p - m.g) : .05 + .95 * p; if (s < .02) r = 0; }
  const want = S.rpm[0] + (S.rpm[1] - S.rpm[0]) * .94 * r; m.rpm = m.rpm == null ? want : m.rpm + (want - m.rpm) * Math.min(1, dt * 4); m.load = (m.load ?? 0) + ((s < .02 ? 0 : Math.min(1, .42 + s * .25 + Math.max(0, acc) * 1.6)) - (m.load ?? 0)) * Math.min(1, dt * 3.5); return m; }
