// The campaign: who holds what, the army you carry from battle to battle, and the enemy's own moves. No drawing here.
import { UNITS, RULES } from './data.js';
import { PLACES, PLACE_IDS, neighbours } from './places.js';
import { rng } from './map.js'; import { NATIONS } from './nations.js';
export const ARMY_MAX = 15, GARRISON = 120;
export const WORTH = { village: 60, forest: 60, crossing: 70, airfield: 80, heights: 80, town: 110, works: 130, port: 130, city: 200 };
const LENGTH = { village: 280, town: 420, city: 520 };
const FOE = [[], ['ifv', 'rifle', 'rifle', 'rifle'], ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle'], ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'mortar'], ['tank', 'tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'at', 'mortar', 'aa'], ['tank', 'tank', 'ifv', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'at', 'mortar', 'aa']];
const HOME = ['lipova', 'stavny'], GOAL = 'varosk', RESERVE = ['tank', 'rifle', 'rifle'];

export function begin({ nation, enemy, level = 'normal', seed = 1 }) {
  return { v: 1, nation, enemy, level, seed, turn: 1, supplies: 200, army: ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'recon', 'truck'].map(r => [r, 0]), held: Object.fromEntries(PLACE_IDS.map(id => [id, HOME.includes(id) ? 0 : 1])), threat: null, guard: false, news: [`The enemy holds everything north of ${PLACES.lipova.name} and ${PLACES.stavny.name}. Take ${PLACES[GOAL].name} to end the war.`], battle: null, over: null, wins: 0, losses: 0 };
}
export const mine = c => PLACE_IDS.filter(id => c.held[id] === 0);
export const perk = (c, id) => c.held[id] === 0;
const links = (c, id) => neighbours(id).filter(n => c.held[n] === 0).length;
// Why a place cannot be attacked yet, or null when it can.
export function barred(c, id) { if (c.held[id] === 0) return 'You hold this place.'; const n = links(c, id); if (!n) return 'Too far from your lines. Take a neighbouring place first.'; if (id === GOAL && n < 2) return `Hold two places next to ${PLACES[id].name} before you attack it.`; return null; }
export const income = c => mine(c).reduce((s, id) => s + WORTH[PLACES[id].kind], 0);
export const price = (c, role) => Math.round(UNITS[role].cost * (perk(c, 'zavodsk') ? .8 : 1));

export function buy(c, role) { const p = UNITS[role] && !role.includes('.') ? price(c, role) : Infinity; if (c.over || c.army.length >= ARMY_MAX || c.supplies < p) return false; c.supplies -= p; c.army.push([role, 0]); return true; }
export function dismiss(c, i) { const u = c.army[i]; if (!u || c.over) return false; c.army.splice(i, 1); c.supplies += Math.round(UNITS[u[0]].cost * .5); return true; }
export function guard(c) { if (!c.threat || c.guard || c.supplies < GARRISON) return false; c.supplies -= GARRISON; c.guard = true; return true; }

// What the enemy brings to a place, and everything a battle needs to start.
export const foeAt = (c, id) => FOE[c.threat?.to === id && c.held[id] === 0 ? Math.max(1, PLACES[c.threat.from].tier) : PLACES[id].tier];
export function setup(c, id) {
  const p = PLACES[id], defend = c.held[id] === 0, tier = defend ? PLACES[c.threat?.from]?.tier || 1 : p.tier, T = LENGTH[p.kind] || 340, army = c.army.map(u => [...u]);
  for (const r of RESERVE) if (army.filter(u => u[0] === r).length < RESERVE.filter(q => q === r).length && army.length < 3) army.push([r, 0]);
  if (perk(c, 'kestrel')) army.push(['heli', 0, 1]);
  return { attacker: defend ? 1 : 0, push: defend ? -34 : 34, tickets: [T, defend ? T : Math.round(T * .9)], aid: [1, (defend ? .86 : .66) + .04 * tier], points: [RULES.startPoints + (perk(c, 'selin') ? 80 : 0), RULES.startPoints * .75 + 50 * tier], forces: [army, FOE[tier].map(r => [r, 0])] };
}
// After the shooting: survivors, ground, supplies, then the enemy's turn.
export function resolve(c, id, sim) {
  const won = sim.winner === 0, p = PLACES[id], defend = c.held[id] === 0, R = rng(c.seed * 7919 + c.turn * 104729), news = [], before = new Set(mine(c));
  const live = sim.units.filter(u => u.team === 0 && u.hp > 0 && !u.loan && (won || u.hp > UNITS[u.type].hp * .35)).map(u => [UNITS[u.type].role, (u.vet || 0) + u.kills]);
  c.army = live.sort((a, b) => b[1] * 60 + UNITS[b[0]].cost - a[1] * 60 - UNITS[a[0]].cost).slice(0, ARMY_MAX); c.battle = null; c[won ? 'wins' : 'losses']++;
  if (defend) { if (won) news.push(`${p.name} held.`); else { c.held[id] = 1; news.push(`${p.name} has fallen.`); } } else if (won) { c.held[id] = 0; news.push(`${p.name} is yours.`); if (p.perk) news.push(p.perk + '.'); } else news.push(`The attack on ${p.name} failed.`);
  const t = c.threat; if (t && t.to !== id && c.held[t.to] === 0) { const a = PLACES[t.from].name, b = PLACES[t.to].name; if (c.held[t.from] === 0) news.push(`Taking ${a} broke up the attack on ${b}.`); else if (c.guard) news.push(`The garrison at ${b} threw the enemy back.`); else { c.held[t.to] = 1; news.push(`The enemy took ${b}.`); } }
  c.threat = null; c.guard = false; c.turn++;
  const prize = won ? 100 + 40 * p.tier : 40, pay = income(c) + prize; c.supplies += pay; news.push(`${pay} supplies arrived.`);
  if (c.held[GOAL] === 0) c.over = 'won'; else if (!mine(c).length) c.over = 'lost';
  else { const at = mine(c).flatMap(to => neighbours(to).filter(n => c.held[n] === 1).map(from => ({ from, to }))), chance = { easy: .35, normal: .5, hard: .7 }[c.level] ?? .5; if (c.turn > 2 && at.length && R() < chance) { const fresh = at.filter(o => !before.has(o.to)), list = fresh.length && R() < .5 ? fresh : at; c.threat = list[Math.floor(R() * list.length)]; } }
  c.news = news; return { won, news };
}
// Reads a saved campaign, or returns null if it is damaged.
export function revive(s) { try { const c = typeof s === 'string' ? JSON.parse(s) : s; if (c?.v !== 1 || !Array.isArray(c.army) || !c.army.every(u => UNITS[u[0]] && Number.isFinite(u[1])) || !Number.isFinite(c.supplies) || !Number.isFinite(c.turn)) return null; for (const id of PLACE_IDS) if (c.held?.[id] !== 0) c.held[id] = 1; if (c.threat && !(PLACES[c.threat.from] && PLACES[c.threat.to])) c.threat = null; if (c.battle && !PLACES[c.battle]) c.battle = null; return c; } catch { return null; } }
// A friend's campaign, sent over the network to be looked at. Stricter than a save, because someone else wrote it.
export function glance(s) { try { const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), n = v => Number.isFinite(v) ? Math.round(v) : 0; if (!own(NATIONS, s.nation) || !own(NATIONS, s.enemy) || !Array.isArray(s.army) || !s.army.every(u => Array.isArray(u) && own(UNITS, u[0]) && !u[0].includes('.'))) return null; const at = id => own(PLACES, id) ? id : null, t = s.threat;
  return revive({ v: 1, nation: s.nation, enemy: s.enemy, level: 'normal', seed: 1, turn: n(s.turn), supplies: n(s.supplies), army: s.army.slice(0, ARMY_MAX).map(u => [u[0], n(u[1])]), held: Object.fromEntries(PLACE_IDS.map(id => [id, s.held?.[id] === 0 ? 0 : 1])), threat: t && at(t.from) && at(t.to) ? { from: t.from, to: t.to } : null, guard: !!s.guard, news: (Array.isArray(s.news) ? s.news : []).filter(x => typeof x === 'string').slice(0, 8).map(x => x.slice(0, 200)), battle: at(s.battle), over: ['won', 'lost'].includes(s.over) ? s.over : null, wins: n(s.wins), losses: n(s.losses) }); } catch { return null; } }
