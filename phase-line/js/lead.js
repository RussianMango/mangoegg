// Leading a squad in person. A player steps into one soldier's boots; the squad's position is wherever he goes, and the others
// come along and fight as usual. These are the rules of it, run by the host: how fast he can go, how often he can shoot, what a round does.
import { UNITS, WEAPONS, RULES } from './data.js'; import { HALF, clamp } from './map.js'; import { stopLeap } from './squad.js';
const hyp = Math.hypot, num = v => typeof v === 'number' && Number.isFinite(v), R = () => RULES.lead;
export const canLead = (sim, u) => !!u && !!UNITS[u.type].men && !u.broken && u.hp > 0 && sim.prep == null && sim.winner == null;
export const menLeft = u => Math.max(1, Math.ceil(u.hp / UNITS[u.type].hp * UNITS[u.type].men));
// The squad does not shoot by itself when the player is the only one left in it.
export const alone = u => !!u.lead && menLeft(u) < 2;

// Where the player is now. stay: he has not left the post he took over, in a house or trench for example.
export function lead(sim, u, x, z, a, low, stay) { if (!canLead(sim, u) || u.in || ![x, z, a].every(num)) return false; const fresh = !u.lead; if (fresh) { stopLeap(u); u.orders = []; u.path = null; u.guard = u.post = null; u.lurk = 0; }
  u.lead = { ...u.lead, x: clamp(x, 5 - HALF, HALF - 5), z: clamp(z, 5 - HALF, HALF - 5), a, low: clamp(low | 0, 0, 2), stay: stay && (fresh || u.lead.stay) ? 1 : 0, at: sim.tick }; return true; }
// Called in place of the usual driving. False once nobody is leading any more, for example because the connection broke.
export function follow(sim, u, DT) { const L = u.lead; if (sim.tick - L.at > R().limit || u.broken || u.in) { u.lead = null; return false; }
  u.orders = []; u.path = null; u.guard = null; u.a = L.a; u.ta = L.a; const dx = L.x - u.x, dz = L.z - u.z, d = L.stay ? 0 : hyp(dx, dz), k = Math.min(d, R().pace * (u.held > sim.tick ? .28 : 1) * DT); if (d > .01) { u.x += dx / d * k; u.z += dz / d * k; }
  u.speed = k / DT; u.moving = u.speed > .4; if (!L.stay) u.def = null; return true; }
export const cover = (u, c) => u.lead ? c + (1 - c) * R().low[u.lead.low] : c;

// Rounds the player has fired since the last message, and what they struck: [unit, 0 close by, 1 body, 2 head].
export function shoot(sim, u, n, hits, arm) { const k = arm === 'mg' ? 'mg' : 'rifle', L = u.lead, s = u.w.find(q => q.id === k), w = WEAPONS[k]; if (!L || !s || !(s.ammo > 0) || !num(n)) return false;
  L.load = Math.min(R().burst, (L.load ?? R().burst) + (sim.tick - (L.fed ?? sim.tick)) * R().rate); L.fed = sim.tick; n = clamp(n | 0, 0, Math.floor(L.load)); if (!n) return false; L.load -= n; L.spent = (L.spent || 0) + n; while (L.spent >= R().per) { L.spent -= R().per; s.ammo = Math.max(0, s.ammo - 1); }
  u.fired = sim.tick; let told = false; for (const h of (Array.isArray(hits) ? hits : []).slice(0, n)) { const t = Array.isArray(h) && sim.byId.get(h[0]); if (!t || t.team === u.team || t.hp <= 0 || t.in || hyp(t.x - u.x, t.z - u.z) > R().range) continue; const foot = UNITS[t.type].move === 'foot', part = clamp(h[1] | 0, 0, 2);
    if (!foot) { if (part) sim.strikePlate(t, { ...w, dmg: 1 }, { x: u.x, z: u.z, w: k }, u.id); continue; } if (part) { sim.alarm(t, u.id, t.x, t.z); sim.hurt(t, R().dmg[part], u.id); } sim.suppress(t, R().sup[part ? 1 : 0] * (k === 'mg' ? R().heavy : 1) * (1 - t.sup / RULES.fight.numb));
    if (!told) { told = true; sim.emit('shot', { k: 'small', id: u.id, to: t.id, hit: !!part, w: k, lead: 1 }); } } return true; }

// A grenade, or the squad's rocket or missile, sent to one spot. target: the unit that was in the sights.
export function launch(sim, u, k, x, z, target) { const L = u.lead, s = u.w.find(q => q.id === k), w = WEAPONS[k], A = R().arms[k]; if (!L || !s || !A || !(s.ammo > 0) || !num(x) || !num(z) || (L.cool?.[k] || 0) > sim.tick) return false;
  (L.cool ??= {})[k] = sim.tick + A.wait * 10; s.ammo--; s.cd = Math.max(s.cd, 2); u.fired = sim.tick; const D = hyp(x - u.x, z - u.z), q = Math.min(1, A.reach / Math.max(1, D)), tx = clamp(u.x + (x - u.x) * q, -HALF, HALF), tz = clamp(u.z + (z - u.z) * q, -HALF, HALF), d = D * q;
  const t = sim.byId.get(target), ok = t && t.team !== u.team && t.hp > 0 && !t.in && hyp(t.x - tx, t.z - tz) < 14 && !(w.kind === 'grenade'), shot = { id: sim.nextId++, w: k, by: u.id, team: u.team, to: ok ? t.id : 0, hit: !!ok, free: 1, x: u.x, z: u.z, tx, tz, t: 0, T: Math.max(k === 'frag' ? .9 : .1, d / w.speed) };
  sim.shots.push(shot); sim.emit('shot', { k: w.kind, id: u.id, to: shot.to, hit: shot.hit, w: k, sid: shot.id, lead: 1 }); return true; }

// Where the player wants everyone else to go (ai.js). Without a place, they choose for themselves again.
export function point(sim, u, x, z) { if (!u.lead) return false; if (!num(x) || !num(z)) { u.lead.goal = null; return true; } u.lead.goal = { x: clamp(x, 8 - HALF, HALF - 8), z: clamp(z, 8 - HALF, HALF - 8), at: sim.tick }; return true; }
export const goalOf = (sim, led) => led.map(u => u.lead.goal).filter(g => g && sim.tick - g.at < R().goal).sort((a, b) => b.at - a.at)[0];

// Messages from a player. Anything that makes no sense is refused.
export function orders(sim, name, a, owner) { if (!Array.isArray(a) || !num(a[0])) return false; const u = sim.own(0, [a[0]], owner)[0]; if (!u) return false;
  if (name === 'lead') return lead(sim, u, a[1], a[2], a[3], a[4], a[5]); if (name === 'shoot') return shoot(sim, u, a[1], a[2], a[3]); if (name === 'point') return point(sim, u, a[1], a[2]); if (name === 'launch') return typeof a[1] === 'string' && Object.hasOwn(R().arms, a[1]) && launch(sim, u, a[1], a[2], a[3], a[4]); u.lead = null; return true; }
export const MESSAGES = new Set(['lead', 'shoot', 'launch', 'point', 'relieve']);
