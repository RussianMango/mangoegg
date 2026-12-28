// Which sounds of machines and weapons a battle needs, and how each is made. Keys: e:engine, r:what it rolls on, g:gun or missile, s:the rifles of a squad with few men left, 1:one round from a rifle or machine gun. Explosions have keys of their own, in blasts.js.
import { ENGINES, engine, ground } from './engines.js'; import { GUNS, gunfire } from './guns.js'; import { isBlast, makeBlast, takesOf, blastsFor } from './blasts.js'; import { UNITS, WEAPONS } from './data.js'; import { NATIONS, striker } from './nations.js';
// Vehicles with the same engine share one sound.
const first = new Map(); for (const k in ENGINES) if (!first.has(ENGINES[k])) first.set(ENGINES[k], k);
export const engineKey = look => ENGINES[look] ? 'e:' + first.get(ENGINES[look]) : null;
export const gunKey = (type, w) => { const n = UNITS[type]?.arms?.[w]; return GUNS[n] ? 'g:' + n : null; };
// The burst has to fit between two shots of the rules, whichever vehicle carries the gun.
const pause = {}; for (const t in UNITS) for (const w of UNITS[t].weapons) { const k = gunKey(t, w); if (k) pause[k] = Math.min(pause[k] ?? 9, WEAPONS[w].reload); }
export const reload = k => pause[k] ?? 1;
export const TAKES = k => { if (isBlast(k)) return takesOf(k); const S = GUNS[k.slice(2)]; return k[0] === 's' ? 3 : k[0] === '1' ? 4 : k[0] !== 'g' ? 1 : S.rocket ? 2 : S.squad && !S.few || S.men ? 5 : 3; };
export function bake(k) { if (isBlast(k)) return makeBlast(k); const n = k.slice(2); return k[0] === 'e' ? engine(n) : k[0] === 'r' ? ground(n) : k[0] === '1' ? gunfire({ ...(GUNS[n].squad?.[0] || GUNS[n]), rpm: 0, men: 0 }, 1) : gunfire(GUNS[n], reload(k), k[0] === 's'); }
export function needs(nations) { const out = new Set(['r:steel', 'r:pads', 'r:tyres']); for (const n of new Set(nations)) out.add(engineKey(striker(n))); for (const n of new Set(nations)) for (const r of [...Object.keys(NATIONS[n]?.units || {}), 'tower', 'nest']) { const t = `${n}.${r}`, D = UNITS[t]; if (!D) continue; const e = D.move !== 'foot' && engineKey(D.look); if (e) out.add(e); for (const w of D.weapons) { const g = gunKey(t, w); if (!g) continue; out.add(g); const S = GUNS[g.slice(2)]; if (S.squad && !S.few) out.add('s' + g.slice(1)); } } for (const k of blastsFor(new Set(nations))) out.add(k); return [...out]; }
