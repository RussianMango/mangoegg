// The sound of everything that explodes, from the weight of its charge, and of what comes before and after: guns firing behind the lines,
// the shell on its way in, and earth, timber, masonry or water coming down again.
import { RATE, make, low, high, mix, noise, drive, fade, peak, shot } from './synth.js'; import { BATTERY } from './nations.js'; import { lift } from './guns.js';
const R = Math.random, rr = (a, b) => a + (b - a) * R(), TAU = Math.PI * 2;
// kg of explosive. A blast lasts longer and sounds deeper by the cube root of its charge. deep: goes off under the ground, dull: burning fuel rather than explosive,
// iron: a thick casing that flies off in splinters, jet: a shaped charge, which cracks, ring: struck metal.
const B = (kg, o) => ({ kg, iron: 0, deep: 0, dull: 0, jet: 0, ring: 0, ...o });
export const BLASTS = { frag: B(.18, { iron: .7 }), rocket: B(.7, { jet: .6, iron: .3 }), drone: B(1.3, { jet: .5, iron: .2 }), heat: B(1.6, { jet: 1, ring: 1 }), tank: B(3, { iron: .5 }), mortar81: B(.75, { iron: .9 }), mortar: B(2.6, { iron: .9, deep: .15 }), shell: B(10.8, { iron: .6 }), shell152: B(7, { iron: .7 }),
  guided: B(9, { deep: .55, iron: .3 }), grad: B(6.4, { iron: .7 }), mlrs: B(20, { iron: .6 }), mine: B(7.5, { deep: .8, ring: .5 }), fuel: B(9, { dull: 1 }), ammo: B(45, { ring: .4 }), pop: B(.12, { dull: .3 }) };
export const width = S => Math.cbrt(S.kg);
export function blast(S) { const s = width(S), dull = Math.max(S.dull, S.deep * .85), dur = Math.min(3.6, .9 + s * .85), n = dur * RATE | 0; const out = shot({ dur, crack: (1.35 / s ** .55 + S.jet * .8) * (1 - dull * .85), crackT: .0009 + s * .0007, body: 1.5 * (1 - S.deep * .35), cut: Math.max(1100, 6000 / s ** .95) * (1 - dull * .62), cut2: 330 / s ** .7, bodyT: (.03 + .042 * s) * (1 + S.dull * 1.3), thump: 1.1 + .22 * s + S.deep * .7, f0: 165 / s ** .62, f1: Math.max(26, 56 / s ** .6), thumpT: .088 * s * (1 + S.deep * .5), tail: .25 + s * .14, tailCut: 640 / s ** .4, tailT: .2 + s * .17, echoes: 2 + Math.round(s * 1.4), k: 3 + S.jet });
  if (S.dull) mix(out, low(noise(n, t => Math.min(1, t * 9) * Math.exp(-t / .5) * (1 + .4 * Math.sin(t * 47 + 3 * Math.sin(t * 13)))), 900, 260), .02, 1.3 * S.dull); // a ball of burning fuel rolls upwards
  if (s > 1.2) mix(out, peak(low(noise(n, t => Math.min(1, t * 8) * Math.exp(-t / (.25 * s)) * (1 + .5 * Math.sin(t * 29 + s))), 150, 60, 2)), 0, .4);
  for (let i = 0, c = S.iron * 9 * Math.min(2, s) | 0; i < c; i++) mix(out, splinter(), rr(.03, .16 + .12 * s), S.iron * rr(.05, .17) / s ** .7); if (S.ring) mix(out, plate(rr(170, 320), .7), .006, .5 * S.ring); return fade(peak(drive(lift(out, .5 + .55 * Math.min(2.6, s)), 1.1 + .75 * Math.min(2.6, s))), .25); }
function splinter() { const d = rr(.07, .2), out = make(d), a = rr(2300, 6200), b = a * rr(.45, .75); let ph = 0; for (let i = 0; i < out.length; i++) { const q = i / out.length; ph += TAU * (a + (b - a) * q) / RATE; out[i] = (Math.sin(ph) * .6 + (R() * 2 - 1) * .7) * Math.sin(Math.PI * q) ** 2; } return out; }
function plate(f, d) { const out = make(d), M = [1, 1.52, 2.17, 2.9, 3.71, 4.9]; for (let i = 0; i < out.length; i++) { const t = i / RATE; let v = 0; for (let q = 0; q < M.length; q++) v += Math.sin(TAU * f * M[q] * t + q) * Math.exp(-t * (7 + q * 6)) / (1 + q * .4); out[i] = v * .5; } return out; }
const grain = (t, a, b = a * .5) => low(noise(t * 5 * RATE | 0, q => Math.exp(-q / t)), a, b);
// Things coming down again, thick at first and then in ones and twos.
function rain(d, n, each, start = .1) { const out = make(d); for (let i = 0; i < n; i++) { const t = start + (d - start - .4) * (R() * R()); mix(out, each(t / d), t, rr(.25, 1) * (1 - t / d * .6)); } return out; }
const DEBRIS = {
  dirt: () => mixed(rain(2.6, 120, () => grain(rr(.004, .02), rr(500, 2600)), .28), rain(2.2, 14, () => grain(rr(.02, .05), rr(220, 480)), .4), .9),
  wood: () => mixed(rain(2.4, 26, q => { const d = grain(rr(.003, .012), rr(1500, 4200), 900); if (q < .4) mix(d, plate(rr(380, 900), .05), 0, .5); return d; }, .03), high(low(noise(2.4 * RATE | 0, t => Math.min(1, t * 3) * Math.exp(-t / .7)), 6200, 3600), 1500), .5),
  stone: () => mixed(rain(3, 85, () => { const d = grain(rr(.004, .022), rr(900, 3400), 500); mix(d, plate(rr(700, 2100), .03), 0, .35); return d; }, .12), low(noise(3 * RATE | 0, t => Math.min(1, t * 4) * Math.exp(-t / .6)), 620, 260), .8),
  water: () => mixed(high(low(noise(2.6 * RATE | 0, t => Math.min(1, t * 7) * Math.exp(-t / .45)), 5200, 1800), 260), rain(2.6, 130, () => high(grain(rr(.004, .014), rr(1800, 5200)), 600), .5), .8),
  metal: () => mixed(rain(2.4, 9, () => plate(rr(260, 1100), rr(.25, .6)), .35), rain(2.4, 24, () => grain(rr(.003, .01), 4200, 1500), .2), .5),
};
const mixed = (a, b, v) => { mix(a, b, 0, v); return fade(peak(a, .9), .2); };
// The last moments of flight: a heavy shell tears the air like a passing train, a mortar bomb only flutters, rockets shriek.
const FLIGHT = {
  shell: () => flight(.66, 1500, 620, .25, 34, 2), mortar: () => flight(.7, 2100, 1300, .5, 21, 3), rocket: () => flight(.62, 3300, 1500, .35, 61, 1.6),
};
function flight(d, a, b, tone, flutter, rise) { const out = make(d), n = out.length; let ph = 0; for (let i = 0; i < n; i++) { const q = i / n, t = i / RATE; ph += TAU * (a * (b / a) ** q) / RATE; out[i] = (Math.sin(ph) * tone * .5 + (R() * 2 - 1)) * q ** rise * (.75 + .25 * Math.sin(TAU * flutter * t)); } return fade(peak(high(low(out, a * 1.9, b * 1.6), 260)), .02); }
// Fire going out from behind the lines, heard from far away. Rockets leave one after another: a truck of forty, or a few heavy ones.
const LAUNCH = {
  gun: () => fade(peak(drive(lift(shot({ dur: 2.8, crack: .7, crackT: .003, body: 1.5, cut: 2600, cut2: 210, bodyT: .13, thump: 1.8, f0: 105, f1: 29, thumpT: .22, tail: .55, tailCut: 480, tailT: .75, echoes: 6, k: 3.2 }), 1.6), 1)), .3),
  tube: () => shot({ dur: 1.4, crack: .2, body: .8, cut: 850, cut2: 210, bodyT: .06, thump: 1.6, f0: 200, f1: 63, thumpT: .13, tail: .35, tailT: .4, k: 1.7, echoes: 4 }),
  grad: () => ripple(5.6, 28, .16, .5, 1), mlrs: () => ripple(5.6, 6, .8, 1.3, .72),
};
function ripple(d, n, gap, len, pitch) { const out = make(d), one = [0, 1, 2].map(() => { const m = low(noise(len * RATE | 0, t => Math.min(1, t * 60) * Math.exp(-t / (len * .34)) * (.75 + .25 * Math.sin(t * 97 * pitch))), 3600 * pitch, 480 * pitch); mix(m, noise(.05 * RATE | 0, t => Math.exp(-t / .012)), 0, .8); return m; }); let t = 0; for (let i = 0; i < n && t < d - len * .5; i++) { mix(out, one[i % 3], t, rr(.7, 1)); t += gap * rr(.92, 1.08); } return fade(peak(drive(lift(out, .6), 1.2)), .3); }
// Ammunition burning inside a wreck: a roaring jet, and rounds going off like a string of firecrackers.
const COOKING = {
  jet: () => { const d = 3.4, out = low(noise(d * RATE | 0, t => Math.min(1, t * 5) * Math.min(1, (d - t) * 1.6) * (.7 + .2 * Math.sin(t * 61 + 4 * Math.sin(t * 7)) + .1 * R())), 2600, 1700); mix(out, low(noise(d * RATE | 0, t => Math.min(1, t * 4) * Math.min(1, (d - t) * 1.4)), 170, 130, 2), 0, 2.2); for (let i = 0; i < 26; i++) mix(out, grain(rr(.002, .006), 5200, 2400), rr(.2, d - .2), rr(.3, .9)); return fade(peak(drive(out, 1.3), .9), .4); },
  string: () => { const out = make(3.6), P = [0, 1, 2].map(() => shot({ dur: .3, crack: .8, body: 1, cut: rr(1700, 3000), cut2: 600, bodyT: .014, thump: .4, f0: 260, f1: 110, thumpT: .02, tail: .15, tailT: .08, echoes: 1, k: 2 })); let t = .05; while (t < 3.1) { mix(out, P[R() * 3 | 0], t, rr(.25, 1) * Math.min(1, .35 + t) * (t > 2.3 ? .6 : 1)); t += R() < .6 ? rr(.03, .11) : rr(.15, .5); } return fade(peak(out), .1); },
};
const KINDS = { b: k => blast(BLASTS[k]), x: k => DEBRIS[k](), w: k => FLIGHT[k](), o: k => LAUNCH[k](), c: k => COOKING[k]() }, TWICE = ['heat', 'grad', 'mlrs', 'shell', 'shell152', 'mortar', 'mortar81', 'frag'];
export const isBlast = k => k[1] === ':' && k[0] in KINDS, makeBlast = k => { const d = KINDS[k[0]](k.slice(2)); return rateOf(k) < RATE ? halve(d) : d; }, takesOf = k => k[0] === 'b' ? TWICE.includes(k.slice(2)) ? 3 : 2 : k === 'x:dirt' ? 3 : 'w'.includes(k[0]) || k[0] === 'x' ? 2 : 1;
// Sounds with nothing very high in them are kept at half the rate, which halves the memory.
export const rateOf = k => isBlast(k) && 'xoc'.includes(k[0]) ? RATE / 2 : RATE;
const halve = d => { const q = low(d, 6500, 6500, 2), out = new Float32Array(q.length >> 1); for (let i = 0; i < out.length; i++) out[i] = q[i * 2]; return peak(out, .92); };
// ---- who fires what
const HEAVY = { usa: 'mlrs', canada: 'mlrs', nato: 'mlrs' }, small = n => /^81/.test(BATTERY[n]?.mortar || ''), howitzer = n => n === 'russia' || n === 'kazakhstan' ? 'shell152' : 'shell', racks = n => HEAVY[n] || 'grad';
// k: the weapon or the kind of artillery that caused it, n: the army it belongs to.
const FROM = { frag: () => 'frag', law: () => 'rocket', atgm: () => 'heat', tow: () => 'heat', refleks: () => 'heat', hellfire: () => 'heat', fpv: () => 'drone', mortar: n => small(n) ? 'mortar81' : 'mortar', barrage: howitzer, rolling: howitzer, guided: () => 'guided', rockets: racks, mine: () => 'mine' };
export const blastKey = (k, n, r = 8) => 'b:' + (FROM[k] ? FROM[k](n) : BLASTS[k] ? k : r > 6 ? 'tank' : 'rocket');
export const launchKey = (k, n) => 'o:' + (k === 'mortar' || k === 'flare' ? 'tube' : k === 'rockets' ? racks(n) : 'gun'), flightKey = k => 'w:' + (k === 'mortar' || k === 'flare' ? 'mortar' : k === 'rockets' ? 'rocket' : 'shell');
export function blastsFor(nations) { const out = new Set(['frag', 'rocket', 'drone', 'heat', 'tank', 'guided', 'mine', 'fuel', 'ammo', 'pop'].map(k => 'b:' + k)); for (const k in DEBRIS) out.add('x:' + k); for (const k in FLIGHT) out.add('w:' + k); for (const k in COOKING) out.add('c:' + k); for (const n of nations) for (const k of ['mortar', 'barrage', 'rockets']) { out.add(blastKey(k, n)); out.add(launchKey(k, n)); } return out; }
// How loud a blast is, and how far it carries.
export const reachOf = k => { const s = width(BLASTS[k.slice(2)]); return { v: Math.min(1.5, .62 + .32 * s), size: Math.min(235, 28 + 72 * s), wet: Math.min(.6, .3 + s * .08), s }; };
