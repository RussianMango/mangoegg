// The clock of the war. A campaign turn is a week, the moon changes from week to week, and a battle runs on from the hour it was launched:
// one second of fighting is one minute of the day. No drawing here.
import { UNITS } from './data.js';
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// When an attack can go in.
export const WHEN = { dawn: { h: 5, name: 'Dawn', say: 'Starts in the last of the dark, then full daylight.' }, day: { h: 11, name: 'Midday', say: 'Hours of daylight. Both sides see far.' }, dusk: { h: 18, name: 'Dusk', say: 'An hour or two of light, then the whole night.' }, night: { h: 22, name: 'Night', say: 'Dark until morning. Infantry can get close before anyone sees it.' } };
export const MOONS = [{ name: 'Full moon', light: 1 }, { name: 'Waning moon', light: .5 }, { name: 'New moon', light: 0 }, { name: 'Waxing moon', light: .5 }];
export const moonOf = turn => MOONS[(((turn - 1) % 4) + 4) % 4];
const mod = (a, b) => ((a % b) + b) % b, ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// How much daylight there is at an hour, 0 to 1.
export const daylight = h => { const q = mod(h, 24); return ease(4.9, 6.7, q) * (1 - ease(18.9, 20.8, q)); };
// How dark it is for the eye: a full moon takes the edge off.
export const darkness = c => c ? (1 - daylight(c.h)) * (1 - .4 * c.moon) : 0;
// Your own attack goes in on Wednesday. The enemy picks a day and an hour for each week, and prefers a moonless night.
export const yours = (when, turn) => ({ h: (WHEN[when] || WHEN.day).h, moon: moonOf(turn).light, day: 2 });
export function theirs(seed, turn) { let q = Math.imul((seed | 0) ^ 0x5bd1e995, 2654435761) + Math.imul(turn, 40503) | 0; q = Math.imul(q ^ q >>> 15, 2246822519); q = (q ^ q >>> 13) >>> 0; const M = moonOf(turn), list = M.light ? ['dawn', 'day', 'dusk', 'night', 'dawn'] : ['night', 'dawn', 'dusk', 'night']; return { when: list[q % list.length], h: WHEN[list[q % list.length]].h, moon: M.light, day: 1 + (q >>> 8) % 5 }; }
// The clock some hours after a battle opened.
export const later = (c, hours) => c && { h: mod(c.h + hours, 24), moon: c.moon, day: (c.day + Math.floor((c.h + hours) / 24)) % 7 };
export const face = c => { const m = Math.floor(c.h * 60 + 1e-6); return `${DAYS[c.day].slice(0, 3)} ${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const tidyClock = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && v[0] >= 0 && v[0] < 24 && v[1] >= 0 && v[1] <= 1 && Number.isInteger(v[2]) && v[2] >= 0 && v[2] < 7 ? { h: v[0], moon: v[1], day: v[2] } : null;
// The share of its sight a unit loses on a pitch-dark night. Vehicles, helicopters and drones have thermal sights. Armies differ in how good those are, and in how many night goggles they hand out.
const THERMAL = { tank: .16, ifv: .16, aa: .2, recon: .14, heli: .12, uav: .18, tower: .3, nest: .2 }, GOGGLES = { usa: .25, canada: .3, nato: .3, poland: .3, ukraine: .39, kazakhstan: .42, russia: .47 }, OPTICS = { usa: .5, canada: .6, nato: .6, poland: .6, ukraine: .95, kazakhstan: 1.1, russia: 1.3 };
export const loss = type => { const D = UNITS[type]; return THERMAL[D.role] ? THERMAL[D.role] * (OPTICS[D.nation] ?? 1) : GOGGLES[D.nation] ?? .4; };
