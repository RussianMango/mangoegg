// The sound of every gun, rifle and missile, from its calibre and its real rate of fire. Keys are the names the armies use in nations.js.
import { RATE, make, low, high, mix, noise, drive, fade, peak, shot } from './synth.js';
const R = Math.random, rr = (a, b) => a + (b - a) * R();
// mm is the calibre and rpm the rounds a minute of all barrels together. A chain gun is motor-driven, so it clatters between shots.
// sharp is how bright the crack is, soft means low pressure, and tube is a mortar.
const G = (mm, rpm, o) => ({ mm, rpm, sharp: 1, ...o }), M = o => ({ rocket: 1, kick: .5, hiss: 1, len: 1.6, pitch: 1, ...o });
// What single soldiers carry. barrel is its length in mm: a short one blasts, a long one cracks. brake throws the blast sideways, hush is a suppressor
// (the bullet still cracks), bolt is a loose, rattling action, and auto is how often it is fired in bursts rather than aimed single shots.
const ARM = (mm, rpm, barrel, o) => ({ mm, rpm, barrel, sharp: 1, auto: .35, ...o });
export const RIFLES = { m4: ARM(5.56, 800, 368), m7: ARM(6.8, 700, 330, { hush: 1, auto: .1 }), c7: ARM(5.56, 800, 508, { sharp: 1.06 }), c8: ARM(5.56, 850, 399, { sharp: 1.03 }), g36: ARM(5.56, 750, 480, { sharp: .97 }), g95: ARM(5.56, 850, 419, { sharp: 1.08 }), grot: ARM(5.56, 800, 406, { sharp: .94 }),
  ak74: ARM(5.45, 650, 415, { brake: 1, bolt: 1, auto: .5 }), ak12: ARM(5.45, 700, 415, { brake: .5, bolt: .6, sharp: .95, auto: .5 }), bren: ARM(5.56, 760, 357, { sharp: 1.05 }) };
const SQ = (...arms) => ({ squad: arms.map(k => RIFLES[k]) }), TEAM = k => ({ squad: [RIFLES[k]], few: 1 });
export const GUNS = {
  // a squad's rifles, and the few that missile and drone teams carry
  'M4A1 and M7 rifles': SQ('m4', 'm7'), 'C7A2 rifles': SQ('c7'), 'G36 and G95A1': SQ('g36', 'g95'), 'MSBS Grot rifles': SQ('grot'), 'AK-74 and CZ Bren 2': SQ('ak74', 'ak74', 'bren'), 'AK-12 rifles': SQ('ak12'),
  'M4A1 carbines': TEAM('m4'), 'C8A3 carbines': TEAM('c8'), 'G36 rifles': TEAM('g36'), 'AK-74 rifles': TEAM('ak74'),
  // squad machine guns. men: carried and fired from the shoulder or a bipod, so the bursts vary in length
  'M249 SAW': G(5.56, 800, { men: 1, barrel: 465, bolt: .7 }), 'C9A2': G(5.56, 850, { men: 1, barrel: 349, bolt: .7, sharp: 1.05 }), 'UKM-2000P': G(7.62, 750, { men: 1, sharp: 1.02 }), 'PKM': G(7.62, 650, { men: 1, sharp: .92, bolt: .8 }),
  // shoulder launchers. The Carl Gustaf is a recoilless gun. The RPG-7 throws its rocket out with a charge, and the motor lights some 11 metres on. The Panzerfaust 3 leaves with a dull thump.
  'M3E1 Carl Gustaf': M({ gun: 84, soft: .1, back: 1, hiss: .5, len: .8, pitch: .8 }), 'Carl Gustaf M3': M({ gun: 84, soft: .1, back: 1, hiss: .5, len: .8, pitch: .75 }), 'Panzerfaust 3': M({ gun: 60, soft: .75, wait: .05, hiss: .55, len: 1, pitch: .95 }), 'RPG-7': M({ gun: 40, soft: 0, wait: .1, hiss: .95, len: 1.2, pitch: 1.1 }), 'RPG-7V2': M({ gun: 40, soft: 0, wait: .1, hiss: .95, len: 1.2, pitch: 1.05 }),
  // machine guns
  'M240': G(7.62, 750), 'M240C': G(7.62, 750), 'M60E2': G(7.62, 550), 'C6 machine gun': G(7.62, 750), 'MG3': G(7.62, 1200, { sharp: 1.15 }), 'MG5': G(7.62, 750, { sharp: 1.05 }), 'UKM-2000C': G(7.62, 700), 'KT-7.62': G(7.62, 750, { sharp: .9 }), 'PKT': G(7.62, 750, { sharp: .9 }), 'PKTM': G(7.62, 750, { sharp: .9 }),
  'M2 .50 cal': G(12.7, 500), 'GAU-21 .50 cal': G(12.7, 1025, { sharp: 1.1 }), 'Kord 12.7 mm': G(12.7, 700, { sharp: 1.1 }), 'WKM-B 12.7 mm': G(12.7, 750, { sharp: 1.1 }), 'Heavy machine gun': G(12.7, 550), 'C16 40 mm launcher': G(40, 340, { soft: 1 }), '40 mm GMG': G(40, 340, { soft: 1 }),
  // cannons
  'M242 25 mm': G(25, 200, { chain: 1, sharp: 1.1 }), 'MK30-2 30 mm': G(30, 200, { sharp: 1.2 }), 'Mk44 30 mm': G(30, 200, { chain: 1, sharp: 1.05 }), 'ZTM-1 30 mm': G(30, 330), '2A72 30 mm': G(30, 330, { sharp: .92 }),
  'XM914 30 mm': G(30, 200, { chain: 1, sharp: .75 }), 'M230 chain gun': G(30, 625, { chain: 1, sharp: .72 }), 'GIAT 30 mm': G(30, 750, { sharp: .9 }), 'GSh-30-2K': G(30, 2300, { sharp: 1.1 }), '2A42 30 mm': G(30, 550, { sharp: 1.05 }),
  'Twin 35 mm Oerlikon': G(35, 1100, { sharp: 1.15 }), 'Quad 23 mm': G(23, 3400), 'Twin 2A38 30 mm': G(30, 3900, { sharp: 1.05 }),
  // tank guns and gun-mortars
  'M256 120 mm': G(120, 0, { sharp: 1.05 }), 'L/44 120 mm': G(120, 0), 'L/55 120 mm': G(120, 0, { sharp: 1.2 }), 'CN08 120 mm': G(120, 0, { sharp: 1.15 }), '2A46M 125 mm': G(125, 0, { sharp: .88 }), '2A46M-4 125 mm': G(125, 0, { sharp: .92 }), '2A70 100 mm': G(100, 0, { soft: .6, sharp: .7 }),
  'M120 120 mm mortar': G(120, 0, { tube: 1 }), 'Tampella 120 mm': G(120, 0, { tube: 1.05 }), '120 mm mortar': G(120, 0, { tube: 1 }), '120 mm auto-mortar': G(120, 0, { tube: 1.35 }), '81 mm mortar': G(81, 0, { tube: .7 }), '2A51 120 mm': G(120, 0, { tube: 1.5 }),
  // missiles: a kick out of the tube, then the motor. Some are fired through the tank's own barrel (gun), some light the motor a moment later (wait)
  'TOW missiles': M({ kick: .75, hiss: .8, len: 1.7 }), 'Barrier missiles': M({ kick: .7, pitch: .9 }), 'Spike LR': M({ kick: .3, wait: .16, pitch: 1.2 }), 'Spike LR2': M({ kick: .3, wait: .16, pitch: 1.2 }), 'MELLS (Spike LR)': M({ kick: .3, wait: .16, pitch: 1.2 }), 'FGM-148 Javelin': M({ kick: .25, wait: .4, pitch: 1.1, len: 1.9 }), 'Stugna-P': M({ kick: .65, pitch: .85 }), '9M133 Kornet': M({ kick: .8, pitch: .78, len: 2 }),
  '9M117M1 Arkan': M({ gun: 100, pitch: .9 }), '9M119M Refleks': M({ gun: 125, pitch: .9 }), 'AGM-114 Hellfire': M({ kick: .35, hiss: 1.3, len: 2.1, pitch: 1.05 }), 'Hellfire missiles': M({ kick: .35, hiss: 1.3, len: 2.1, pitch: 1.05 }), 'Shturm missiles': M({ kick: .5, hiss: 1.1, pitch: .85, len: 1.9 }), 'Vikhr missiles': M({ kick: .6, hiss: 1.2, pitch: .95 }),
  'Stinger': M({ kick: .3, wait: .22, pitch: 1.5, len: 1.4 }), 'Grom missiles': M({ kick: .3, wait: .2, pitch: 1.45, len: 1.4 }), '9M311 missiles': M({ kick: .7, hiss: 1.25, pitch: 1.25, len: 1.5 }), 'RBS 70 NG missiles': M({ kick: .6, wait: .1, pitch: 1.35, len: 1.5 }),
};
// Between these calibres everything is worked out: a bigger gun is duller, longer and hits lower.
const AT = [[5.5, { dur: .45, cut: 3250, cut2: 620, bodyT: .02, thump: .62, f0: 218, f1: 66, thumpT: .026, tail: .19, tailT: .15, k: 2.4 }], [7.62, { dur: .5, cut: 2350, cut2: 520, bodyT: .028, thump: .9, f0: 180, f1: 55, thumpT: .034, tail: .18, tailT: .14, k: 2.6 }], [12.7, { dur: .75, cut: 1950, cut2: 420, bodyT: .045, thump: 1.1, f0: 150, f1: 48, thumpT: .06, tail: .25, tailT: .24, k: 2.8 }],
  [30, { dur: .95, cut: 2250, cut2: 380, bodyT: .06, thump: 1.25, f0: 136, f1: 41, thumpT: .08, tail: .3, tailT: .32, k: 3 }], [125, { dur: 3, cut: 4200, cut2: 240, bodyT: .125, thump: 1.85, f0: 118, f1: 29, thumpT: .25, tail: .5, tailT: .72, k: 3.8 }]];
export function round(S) { const i = Math.min(AT.length - 2, Math.max(0, AT.findIndex(a => a[0] >= S.mm) - 1)), [m0, a] = AT[i], [m1, b] = AT[i + 1], q = Math.min(1, Math.max(0, Math.log(S.mm / m0) / Math.log(m1 / m0))), p = {}; for (const k in a) p[k] = a[k] + (b[k] - a[k]) * q; const big = S.mm > 60;
  Object.assign(p, { cut: p.cut * S.sharp, crack: S.sharp * (big ? 1.4 : 1), crackT: big ? .003 : .0012, tailCut: big ? 520 : 700, echoes: big ? 6 : 3, ring: S.chain ? .3 : S.mm > 19 && !big ? .14 : 0 });
  if (S.barrel) { const b = (450 - S.barrel) / 450; p.body = 1 + b; p.thump *= 1 + b * 1.2; p.crack *= 1 - b * .5; } // blast against crack
  if (S.brake) { p.crack *= 1 + .45 * S.brake; p.cut *= 1 + .2 * S.brake; p.bodyT *= 1 + .25 * S.brake; }
  if (S.hush) { p.crack *= 1.5; p.crackT = .003; p.body = .35; p.cut *= .8; p.thump *= .3; p.echoes = 1; p.k *= .7; }
  if (S.soft) { const u = S.soft; p.crack *= 1 - .75 * u; p.cut *= 1 - .55 * u; p.body = 1 - .15 * u; if (!big) { p.dur = .6; p.thumpT = .045; p.f0 = 210; p.f1 = 82; p.tail = .16; } } // a deep pop rather than a crack
  if (S.tube) Object.assign(p, { dur: 1.5, crack: .2 * S.tube, body: .8, cut: 850 * S.tube, cut2: 210, bodyT: .06, thump: 1.6, f0: 205 / (S.mm / 120) ** .5, f1: 64 / (S.mm / 120) ** .5, thumpT: .13 * S.tube ** .5, tail: .35, tailT: .4, k: 1.7 * S.tube ** .5, echoes: 4 }); return p; }
export const gap = S => 60 / S.rpm;
// How many rounds fill the time between two bursts: slow cannons keep a steady beat, fast ones rip.
export const rounds = (S, reload = 1) => S.rpm ? Math.max(2, Math.min(32, Math.round(reload * .78 / gap(S)))) : 1;
const tick = (v, f = 3100) => { const d = make(.03); for (let i = 0; i < d.length; i++) { const t = i / RATE; d[i] = (.7 * Math.sin(6.283 * f * t) + (R() * 2 - 1)) * Math.exp(-t / .0035) * v; } return d; };
function clack(v) { const d = make(.05); for (let i = 0; i < d.length; i++) { const t = i / RATE; d[i] = (Math.sin(6.283 * 2350 * t) + .6 * Math.sin(6.283 * 3720 * t) + (R() * 2 - 1) * .7) * Math.exp(-t / .006) * v; } return d; }
// Several rifles at once, none in time with another: aimed shots from some, short bursts from others, some farther off than others. thin: only a few men are left.
function squad(S, thin) { const few = thin || S.few, out = make(2.2), men = few ? 1 + (R() * 2 | 0) : 3 + (R() * 3 | 0), room = few ? 1.3 : 1.6; for (let m = 0; m < men; m++) { const A = S.squad[(m + (R() * S.squad.length | 0)) % S.squad.length], bank = [0, 1].map(() => shot(round(A))), far = (m ? rr(.35, .9) : 1) * (A.hush ? .5 : 1), burst = R() < A.auto; let t = m ? rr(0, .5) : rr(0, .03);
    for (let i = 0, n = burst ? 1 + (R() * 2 | 0) : 2 + (R() * 3 | 0); i < n && t < room; i++) { const c = burst ? 2 + (R() * 3 | 0) : 1; for (let q = 0; q < c && t < room + .3; q++) { mix(out, bank[R() * 2 | 0], t, far * rr(.82, 1)); if (A.bolt) mix(out, tick(.07 * A.bolt * far), t + 60 / A.rpm * .55); t += 60 / A.rpm * rr(.96, 1.04); } t += burst ? rr(.3, .6) : rr(.14, .42); } } return fade(peak(drive(out, 1.1)), .08); }
export function gunfire(S, reload, thin) { if (S.squad) return squad(S, thin); if (S.rocket) return missile(S); const p = round(S); if (!S.rpm) { return fade(peak(drive(lift(shot(p), S.tube ? .8 : 2.2), .9)), .25); }
  const bank = [0, 1, 2].map(() => shot(p)), g = gap(S), n = S.men ? Math.round(rounds(S, reload) * rr(.45, 1.1)) : rounds(S, reload) + (g > .15 ? 0 : R() * 3 | 0), out = make(n * g + p.dur * .95), wob = S.chain ? .006 : S.rpm > 1500 ? .03 : .05; let t = 0;
  for (let i = 0; i < n; i++) { mix(out, bank[R() * 3 | 0], t, rr(.86, 1) * (i ? 1 : 1.08)); if (S.chain) mix(out, clack(.16), t + g * .42); if (S.bolt) mix(out, tick(.08 * S.bolt), t + g * .5); t += g * rr(1 - wob, 1 + wob); } return fade(peak(drive(lift(out, S.mm > 11 && !S.soft ? 1.5 : .7), S.rpm > 1500 ? .8 : 1.1)), .06); }
function missile(S) { const at = S.wait || .012, n = (at + S.len) * RATE | 0, out = make(at + S.len + (S.gun ? 1 : 0)), motor = low(noise(S.len * RATE | 0, t => Math.min(1, t * 40) * Math.exp(-t / (S.len * .36)) * (.82 + .18 * Math.sin(t * 118 * S.pitch))), 4300 * S.pitch, 750 * S.pitch), scream = high(noise(S.len * RATE | 0, t => .16 * Math.exp(-t / .28)), 2200 * S.pitch);
  mix(motor, scream); if (S.back) for (let i = 0; i < motor.length; i++) motor[i] *= Math.exp(-i / RATE / .14); /* back-blast, no motor */ mix(out, peak(motor), at, S.hiss * .75); mix(out, S.gun ? lift(shot(round(G(S.gun, 0, { sharp: S.soft == null ? .7 : 1, soft: S.soft ?? .35 }))), 1.8) : shot({ dur: .8, crack: .3, body: .9, cut: 1500, cut2: 350, bodyT: .04, thump: 1.3, f0: 165, f1: 55, thumpT: .08, tail: .2, tailT: .2, k: 1.8 }), 0, S.gun ? 1 : S.kick); return fade(peak(drive(out, 1.4)), .3); }
// Small speakers cannot play the deepest part of a big gun, so its crack and body are brought forward.
export const lift = (d, v) => high(mix(d, high(d.slice(), 190), 0, v), v > 1 ? 42 : 20, 2);
// How loud it is, how far it carries, and how much it echoes.
export const carry = S => S.squad ? { v: S.few ? .5 : .62, size: S.few ? 52 : 62, wet: .3 } : S.rocket ? S.gun ? { v: S.gun > 90 ? 1.05 : S.soft > .5 ? .8 : .95, size: S.gun > 90 ? 140 : S.gun > 80 ? 125 : 100, wet: .35 } : { v: .8, size: 95, wet: .35 } : S.tube ? { v: .8 + S.tube * .12, size: 75 + S.tube * 22, wet: .4 } : S.mm > 60 ? { v: S.soft ? 1.05 : 1.25, size: S.soft ? 145 : 175, wet: .45 } : S.soft ? { v: .62, size: 70, wet: .3 } : { v: Math.min(.88, .5 + S.mm * .0115), size: Math.min(118, 50 + S.mm * 2.05), wet: .3 };
