// The campaign: who holds what, the army you carry from battle to battle, and the enemy's own moves. No drawing here.
import { UNITS, RULES } from './data.js'; import { WHEN, DAYS, yours, theirs } from './daylight.js';
import { PLACES, PLACE_IDS, neighbours } from './places.js';
import { rng, mapOf, HALF } from './map.js'; import { NATIONS } from './nations.js'; import { CHAINS, SLOTS, TRADE, HALL, HELP, GUARDS, RUIN, plot, fits } from './towns.js'; import { SCENES, CHAPTERS } from './story.js'; import { unpack, pack, wound, toll } from './scars.js';
export const ARMY_MAX = 15, GARRISON = 120, NEED = [0, 1, 2, 2, 3, 4];
export const WORTH = { village: 60, forest: 60, crossing: 70, airfield: 80, heights: 80, town: 110, works: 130, port: 130, city: 200, field: 50 };
const LENGTH = { village: 280, town: 420, city: 520 };
const FOE = [[], ['ifv', 'rifle', 'rifle', 'rifle'], ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle'], ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'mortar'], ['tank', 'tank', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'at', 'mortar', 'aa'], ['tank', 'tank', 'ifv', 'ifv', 'rifle', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'at', 'mortar', 'aa']];
const HOME = ['lipova', 'stavny'], GOAL = 'varosk', RESERVE = ['tank', 'rifle', 'rifle'];

export function begin({ nation, enemy, level = 'normal', seed = 1 }) {
  return tell({ v: 1, nation, enemy, level, seed, turn: 1, supplies: 200, army: ['tank', 'ifv', 'rifle', 'rifle', 'rifle', 'recon', 'truck'].map(r => [r, 0]), held: Object.fromEntries(PLACE_IDS.map(id => [id, HOME.includes(id) ? 0 : 1])), threat: null, guard: false, news: [`The enemy holds everything north of ${PLACES.lipova.name} and ${PLACES.stavny.name}. Take ${PLACES[GOAL].name} to end the war.`], battle: null, over: null, wins: 0, losses: 0, ...extras() }, 'open');
}
const extras = () => ({ land: {}, town: {}, seen: [], scenes: [], idle: 0, edge: 0, truce: 0, when: 'day' });
// The hour of a battle this week: the enemy chooses theirs, you choose yours.
export const strike = c => theirs(c.seed, c.turn + (c.threat?.eta ? 1 : 0));
export const hourOf = t => `on ${DAYS[t.day]} ${{ dawn: 'at dawn', day: 'at midday', dusk: 'at dusk', night: 'at night' }[t.when]}`;
export function choose(c, when) { if (!Object.hasOwn(WHEN, when) || c.over) return false; c.when = when; return true; }
// Queues a scene of the story. Each is told once.
export function tell(c, id) { if (SCENES[id] && !c.seen.includes(id)) { c.seen.push(id); c.scenes.push(id); } return c; }
export function answer(c, i) { const id = c.scenes[0], q = SCENES[id]?.ask; if (!id) return false; if (q) { const a = q[i]; if (!a || a.can && !a.can(c)) return false; a.act(c, mine(c)); c.army = c.army.slice(0, room(c)); } c.scenes.shift(); return true; }
export function chapter(c) { const top = Math.max(1, ...mine(c).map(id => PLACES[id].tier)); return c.over === 'won' || barred(c, GOAL) === null ? 5 : Math.min(4, top); }
export const mine = c => PLACE_IDS.filter(id => c.held[id] === 0);
export const perk = (c, id) => c.held[id] === 0;
const links = (c, id) => neighbours(id).filter(n => c.held[n] === 0).length;
// Why a place cannot be attacked yet, or null when it can.
export function barred(c, id) { if (c.held[id] === 0) return 'You hold this place.'; const n = links(c, id); if (!n) return 'Too far from your lines. Take a neighbouring place first.'; if (id === GOAL && n < 2) return `Hold two places next to ${PLACES[id].name} before you attack it.`; return null; }
// ---- the towns you hold
export const hurt = (c, id) => c.land[id]?.d || 0;
export const level = (c, id, k) => c.town[id]?.up?.[k] || 0;
// The level that counts: in a ruined town the shops are shut.
export const running = (c, id, k) => hurt(c, id) >= RUIN && !CHAINS[k].always ? 0 : level(c, id, k);
// The best of a line anywhere, and the best in a place or next door to it. One town's help is enough: it does not add up.
export const best = (c, k) => Math.max(0, ...mine(c).map(id => running(c, id, k)));
export const near = (c, id, k) => Math.max(0, ...[id, ...neighbours(id)].filter(q => c.held[q] === 0).map(q => running(c, q, k)));
export const room = c => ARMY_MAX + 2 * best(c, 'command'); // how many units the army may have
export const yields = (c, id) => Math.round((WORTH[PLACES[id].kind] * (1 - .6 * hurt(c, id) / 100) + Object.keys(TRADE).reduce((n, k) => n + TRADE[k][running(c, id, k)], 0) + HALL[running(c, id, 'hall')] * mine(c).length) / 5) * 5;
// What towns send to a battle: units as [role, experience], points, cheaper and quicker artillery, and enemies who stay away.
export function support(c, id) { const s = { units: [], points: 0, cost: 1, wait: 1, fewer: 0, stock: 0 }; for (const k in HELP) { const H = HELP[k], n = k === 'airwing' && best(c, k) > 1 ? 2 : near(c, id, k); for (const r of H.units?.[n] || []) s.units.push([r, H.vet?.[n] || 0]); for (const q of ['points', 'cost', 'wait', 'fewer', 'stock']) if (H[q]) s[q] = H[q][n]; } return s; }
export const income = c => mine(c).reduce((s, id) => s + yields(c, id), 0);
export const used = (c, id) => { const t = c.town[id], own = Object.keys(t?.up || {}).filter(k => t.up[k] && plot(k)); if (t?.work && CHAINS[t.work.k] && plot(t.work.k) && !own.includes(t.work.k)) own.push(t.work.k); return own; };
const fee = (c, n) => Math.round(n * (1 - .1 * best(c, 'yard')) / 5) * 5;
export const repairCost = (c, id) => fee(c, 25 + hurt(c, id) * 2.4);
// What can be ordered here: [{ k, name, cost, weeks, gives, why }]. `why` says what stands in the way.
export function plans(c, id) { const t = c.town[id], full = used(c, id).length >= SLOTS[PLACES[id].kind], out = [], stop = p => c.held[id] !== 0 ? 'Not yours' : t?.work ? 'Builders are busy' : c.supplies < p.cost ? 'Not enough supplies' : null;
  if (hurt(c, id) >= 4 && t?.work?.k !== 'rebuild') out.push({ k: 'rebuild', name: 'Rebuild', cost: repairCost(c, id), weeks: hurt(c, id) >= RUIN ? 2 : 1, gives: 'Houses, woods and roads are restored, wrecks are cleared and defences repaired' });
  for (const k in CHAINS) { const n = level(c, id, k), L = CHAINS[k].levels[n]; if (!L || t?.work?.k === k || !fits(k, PLACES[id].kind) || plot(k) && !n && full) continue; out.push({ k, n: n + 1, ...L, cost: fee(c, L.cost) }); } for (const p of out) p.why = stop(p); return out; }
export function order(c, id, k) { const p = plans(c, id).find(p => p.k === k); if (!p || p.why || c.over) return false; c.supplies -= p.cost; (c.town[id] ??= { up: {} }).work = { k, left: p.weeks, paid: p.cost }; return true; }
export function cancel(c, id) { const w = c.town[id]?.work; if (!w || c.over) return false; c.supplies += w.paid; c.town[id].work = null; return true; }
// Pulls a building down to free its plot. A third of what it cost comes back.
export const salvage = (c, id, k) => Math.round(CHAINS[k].levels.slice(0, level(c, id, k)).reduce((n, l) => n + l.cost, 0) / 15) * 5;
export function scrap(c, id, k) { const t = c.town[id]; if (c.over || c.held[id] !== 0 || !Object.hasOwn(CHAINS, k) || !plot(k) || !level(c, id, k) || t.work?.k === k) return false; c.supplies += salvage(c, id, k); delete t.up[k]; return true; }
// A week of building. Work stops where there has been fighting.
function build(c, fought, news) { for (const id of mine(c)) { const t = c.town[id], w = t?.work; if (!w || id === fought || --w.left > 0) continue; t.work = null; if (w.k === 'rebuild') { const keep = c.land[id]?.k || []; c.land[id] = { k: keep, d: 0, lay: level(c, id, 'fort') }; news.push(`${PLACES[id].name} has been rebuilt.`); tell(c, 'rebuilt'); } else { t.up[w.k] = (t.up[w.k] || 0) + 1; if (w.k === 'fort') (c.land[id] ??= { d: 0 }).lay = t.up.fort; news.push(`${CHAINS[w.k].levels[t.up[w.k] - 1].name} finished in ${PLACES[id].name}.`); } } }
// Keeps what a battle did to a place: damage, burnt-out hulls and whatever field works still stand.
function record(c, id, sim) { const round = v => Math.round(v * 10) / 10; c.land[id] = { ...pack(sim.scars), d: toll(sim.map, sim.scars), w: sim.wrecks.filter(w => !UNITS[w.type].fixed).slice(-16).map(w => [w.type, round(w.x), round(w.z), round(w.a), round(w.ta), w.k || 0]), k: sim.works.filter(w => w.t >= 1 && !w.base).slice(-44).map(w => [w.k, round(w.x), round(w.z), Math.round(w.a * 100) / 100, w.hp == null ? 0 : Math.max(1, Math.round(w.hp)), w.left || 0]) }; }
// An attack you were not there for still leaves its mark.
function shell(c, id, n, R) { if (running(c, id, 'flak') > 1) n = Math.ceil(n / 2); const map = mapOf(id), l = c.land[id] || {}, S = unpack(map, l), near = map.buildings.filter(b => Math.abs(b.z) < 200); for (let i = 0; i < n; i++) { const b = near.length && R() < .7 ? near[Math.floor(R() * near.length)] : null, o = map.objectives[Math.floor(R() * map.objectives.length)]; wound(map, S, (b ? b.x : o.x) + (R() - .5) * (b ? 14 : 80), (b ? b.z : o.z) + (R() - .5) * (b ? 14 : 80), 6 + R() * 5); } c.land[id] = { ...l, ...pack(S), d: toll(map, S) }; }
// Can a place look after itself this week?
export const stands = (c, id) => { const t = c.threat; if (!t) return true; return c.guard || level(c, id, 'garrison') + level(c, id, 'fort') >= NEED[PLACES[t.from].tier]; };
export const price = (c, role) => Math.round(UNITS[role].cost * (perk(c, 'zavodsk') ? .8 : 1));

export function buy(c, role) { const p = UNITS[role] && !role.includes('.') ? price(c, role) : Infinity; if (c.over || c.army.length >= room(c) || c.supplies < p) return false; c.supplies -= p; c.army.push([role, 0]); return true; }
export function dismiss(c, i) { const u = c.army[i]; if (!u || c.over) return false; c.army.splice(i, 1); c.supplies += Math.round(UNITS[u[0]].cost * .5); return true; }
export function guard(c) { if (!c.threat || c.threat.eta || c.guard || c.supplies < GARRISON) return false; c.supplies -= GARRISON; c.guard = true; return true; }

// What the enemy brings to a place, and everything a battle needs to start.
export function foeAt(c, id) { const inc = c.threat?.to === id && c.held[id] === 0, list = [...FOE[inc ? Math.max(1, PLACES[c.threat.from].tier) : PLACES[id].tier]]; for (let i = 0; i < Math.min(5, c.idle || 0); i++) list.push(i % 2 ? 'at' : 'rifle'); if (!inc && c.edge) list.splice(-c.edge); const fewer = support(c, id).fewer; if (fewer) list.splice(-fewer); return list; }
// Ground that is hard to hold: fewer enemy reserves come to these.
const EXPOSED = { stonebridge: .74, dovhe: .74 };
export const MATERIALS = 450, PER_FORT = 110;
export function setup(c, id) {
  const p = PLACES[id], defend = c.held[id] === 0, tier = defend ? PLACES[c.threat?.from]?.tier || 1 : p.tier, T = LENGTH[p.kind] || 340, army = c.army.map(u => [...u]), l = c.land[id] || {}, slow = Math.min(5, c.idle || 0) * .02, help = support(c, id), G = level(c, id, 'garrison');
  for (const r of RESERVE) if (army.filter(u => u[0] === r).length < RESERVE.filter(q => q === r).length && army.length < 3) army.push([r, 0]);
  if (perk(c, 'kestrel')) army.push(['heli', 0, 1]); if (defend) for (const r of ['rifle', ...GUARDS[G]]) army.push([r, G > 2 ? 5 : 0, 1]); for (const [r, v] of help.units) army.push([r, v, 1]);
  return { clock: defend ? (({ h, moon, day }) => ({ h, moon, day }))(theirs(c.seed, c.turn)) : yours(c.when, c.turn), attacker: defend ? 1 : 0, push: defend ? -34 : 34, tickets: [T, defend ? T : Math.round(T * .9)], aid: [1, ((defend ? .79 : .63) + .04 * tier + slow) * (defend && EXPOSED[id] || 1)], points: [RULES.startPoints + (perk(c, 'selin') ? 80 : 0) + help.points, (RULES.startPoints * (defend ? .45 : .75) + 50 * tier) * (defend && EXPOSED[id] || 1)], guns: [help.cost, help.wait], forces: [army.slice(0, RULES.cap), foeAt(c, id).map(r => [r, 0])],
    scars: c.land[id] ? { h: l.h, t: l.t, p: l.p } : null, wrecks: l.w || [], works: l.k || [], ...(defend && { fort: l.lay || 0, prep: MATERIALS + PER_FORT * level(c, id, 'fort') + help.stock, grind: RULES.prep.grind }) };
}
// After the shooting: survivors, ground, supplies, then the enemy's turn.
export function resolve(c, id, sim) {
  const won = sim.winner === 0, p = PLACES[id], defend = c.held[id] === 0, news = [], was = c.army, foot = r => UNITS[r].move === 'foot';
  const live = sim.units.filter(u => u.team === 0 && u.hp > 0 && !u.loan && !UNITS[u.type].fixed && (won || u.hp > UNITS[u.type].hp * .35)).map(u => [UNITS[u.type].role, (u.vet || 0) + u.kills]);
  c.army = live.sort((a, b) => b[1] * 60 + UNITS[b[0]].cost - a[1] * 60 - UNITS[a[0]].cost).slice(0, room(c)); c.battle = null; c.edge = defend ? c.edge : 0; c[won ? 'wins' : 'losses']++; record(c, id, sim);
  if (defend) { if (won) news.push(`${p.name} held.`); else { lose(c, id); news.push(`${p.name} has fallen.`); } } else if (won) { c.held[id] = 0; news.push(`${p.name} is yours.`); if (p.perk) news.push(p.perk + '.'); if (c.over !== 'won' && id !== GOAL) tell(c, id); } else news.push(`The attack on ${p.name} failed.`);
  // Hospitals and workshops bring back some of what was lost.
  for (const [k, kind, what] of [['hospital', true, 'infantry squad'], ['workshop', false, 'vehicle']]) { let n = best(c, k), back = 0; const now = {}; for (const u of c.army) now[u[0]] = (now[u[0]] || 0) + 1; for (const [r, vet] of was) { if (foot(r) !== kind) continue; if (now[r]) { now[r]--; continue; } if (back < n && c.army.length < room(c)) { c.army.push([r, n > 2 ? vet >> 1 : 0]); back++; } } if (back) news.push(`${back} lost ${what}${back > 1 ? 's' : ''} returned from the ${CHAINS[k].name.toLowerCase()}.`); }
  week(c, id, news, won ? 100 + 40 * p.tier : 40); return { won, news };
}
// A week without a battle of your own. The enemy uses it too.
export function rest(c) { if (c.over || c.battle) return false; const news = []; c.idle++; week(c, null, news, 0); news.unshift('A quiet week on your side of the line.'); return true; }
function lose(c, id) { c.held[id] = 1; delete c.town[id]; if (c.land[id]) c.land[id].lay = 0; tell(c, 'fallen'); }
function week(c, fought, news, prize) { const R = rng(c.seed * 7919 + c.turn * 104729), t = c.threat; let fresh = false;
  if (t && (c.held[t.from] === 0 || c.held[t.to] !== 0 || t.to === fought)) { if (c.held[t.from] === 0 && t.to !== fought) news.push(`Taking ${PLACES[t.from].name} broke up the attack on ${PLACES[t.to].name}.`); c.threat = null; }
  else if (t?.eta) { t.eta = 0; news.push(`The attack on ${PLACES[t.to].name} will come ${hourOf(theirs(c.seed, c.turn + 1))}.`); fresh = true; }
  else if (t) { const b = PLACES[t.to].name; if (stands(c, t.to)) { shell(c, t.to, 14 + 4 * PLACES[t.from].tier, R); news.push(`The garrison at ${b} threw the enemy back.`); } else { shell(c, t.to, 26 + 6 * PLACES[t.from].tier, R); lose(c, t.to); news.push(`The enemy took ${b}.`); } c.threat = null; }
  if (!fresh) c.guard = false; build(c, fought, news); const own = mine(c), drill = best(c, 'barracks'), plant = best(c, 'foundry'), top = room(c), many = own.filter(q => running(c, q, 'barracks')).length; c.turn++;
  for (let i = 0; i < many && c.army.length < top; i++) c.army.push(['rifle', [0, 0, 2, 5][drill]]); if (many) news.push(`${many > 1 ? many + ' rifle squads' : 'A rifle squad'} joined from the barracks.`); if ((drill > 2 || drill > 1 && c.turn % 2 === 0) && c.army.length < top) { c.army.push(['at', 0]); news.push('A missile team joined from the barracks.'); }
  if (plant && c.turn % 3 === 0) for (const r of ['ifv', 'tank'].slice(0, plant)) if (c.army.length < top) { c.army.push([r, 0]); news.push(`A new ${r === 'tank' ? 'tank' : 'fighting vehicle'} arrived from the plant.`); }
  const pay = income(c) + prize; c.supplies += pay; news.push(`${pay} supplies arrived.`); if (c.truce > 0) c.truce--;
  if (c.held[GOAL] === 0) { c.over = 'won'; c.scenes = []; if (c.held.selin !== 0) { for (const q of ['halyn', 'stonebridge', 'lipova']) if (c.held[q] === 0) shell(c, q, 60, R); tell(c, 'wonflood'); } else tell(c, 'won'); } else if (!own.length) { c.over = 'lost'; c.scenes = []; tell(c, 'lost'); }
  else { const at = own.flatMap(to => neighbours(to).filter(n => c.held[n] === 1).map(from => ({ from, to, eta: 1 }))), chance = ({ easy: .4, normal: .6, hard: .8 }[c.level] ?? .6) + (fought ? 0 : .2); if (!c.threat && !c.truce && c.turn > 2 && at.length && R() < chance) { const near = at.filter(o => o.to === fought), list = near.length && R() < .4 ? near : at; c.threat = list[Math.floor(R() * list.length)]; tell(c, 'threat'); }
    const n = chapter(c); for (let i = 2; i <= n; i++) tell(c, 'ch' + i); const quiet = !c.scenes.length; // one choice at a time, in a week with nothing else to say
    if (quiet) { if (own.length >= 3 && !c.seen.includes('refugees')) tell(c, 'refugees'); else if (n >= 3 && !c.seen.includes('grain')) tell(c, 'grain'); else if (own.length >= 6 && !c.seen.includes('deserters')) tell(c, 'deserters'); else if (n >= 4 && !c.seen.includes('truce') && c.turn % 2) tell(c, 'truce'); } }
  c.news = news; }
// Reads a saved campaign, or returns null if it is damaged.
export function revive(s) { try { const c = typeof s === 'string' ? JSON.parse(s) : s; if (c?.v !== 1 || !Array.isArray(c.army) || !c.army.every(u => UNITS[u[0]] && Number.isFinite(u[1])) || !Number.isFinite(c.supplies) || !Number.isFinite(c.turn)) return null; const has = id => c.held?.[id] === 0, late = PLACE_IDS.filter(id => c.held?.[id] === undefined && neighbours(id).every(has)); /* places added since the save, deep in your country */ for (const id of PLACE_IDS) c.held[id] = has(id) || late.includes(id) ? 0 : 1; if (c.threat && !(PLACES[c.threat.from] && PLACES[c.threat.to])) c.threat = null; if (c.battle && !PLACES[c.battle]) c.battle = null;
  const old = !c.land; for (const [k, v] of Object.entries(extras())) if (typeof c[k] !== typeof v || Array.isArray(c[k]) !== Array.isArray(v) || c[k] == null) c[k] = v; c.scenes = c.scenes.filter(id => typeof id === 'string' && Object.hasOwn(SCENES, id)); for (const id in c.town) { const t = c.town[id]; if (!PLACES[id] || !t?.up || typeof t.up !== 'object') { delete c.town[id]; continue; } for (const k in t.up) if (!Object.hasOwn(CHAINS, k) || !fits(k, PLACES[id].kind) || !(t.up[k] >= 1 && t.up[k] <= CHAINS[k].levels.length)) delete t.up[k]; if (t.work && !(t.work.left > 0 && (t.work.k === 'rebuild' || Object.hasOwn(CHAINS, t.work.k) && fits(t.work.k, PLACES[id].kind)))) t.work = null; } if (old && !c.over) { for (const id of mine(c)) if (id !== 'lipova' && id !== 'stavny') c.seen.push(id); for (let i = 1; i <= chapter(c); i++) c.seen.push('ch' + i); c.seen.push('open'); tell(c, 'resume'); } return c; } catch { return null; } }
// The same campaign without the shell-by-shell detail, small enough to send to friends every second.
// Buildings go as one digit per line, in the order of CHAINS.
export const brief = c => ({ ...c, town: Object.fromEntries(Object.entries(c.town).map(([id, t]) => [id, { up: Object.keys(CHAINS).map(k => t.up[k] || 0).join('').replace(/0+$/, ''), ...(t.work && { work: t.work }) }])), seen: [], scenes: c.scenes.slice(0, 1), land: Object.fromEntries(Object.entries(c.land).filter(([, l]) => l.d).map(([id, l]) => [id, { d: l.d }])) });
// A friend's campaign, sent over the network to be looked at. Stricter than a save, because someone else wrote it.
export function glance(s) { try { const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), n = v => Number.isFinite(v) ? Math.round(v) : 0; if (!own(NATIONS, s.nation) || !own(NATIONS, s.enemy) || !Array.isArray(s.army) || !s.army.every(u => Array.isArray(u) && own(UNITS, u[0]) && !u[0].includes('.'))) return null; const at = id => own(PLACES, id) ? id : null, t = s.threat;
  return revive({ v: 1, nation: s.nation, enemy: s.enemy, level: 'normal', seed: n(s.seed), when: own(WHEN, s.when) ? s.when : 'day', turn: n(s.turn), supplies: n(s.supplies), army: s.army.slice(0, ARMY_MAX + 4).map(u => [u[0], n(u[1])]), held: Object.fromEntries(PLACE_IDS.map(id => [id, s.held?.[id] === 0 ? 0 : 1])), threat: t && at(t.from) && at(t.to) ? { from: t.from, to: t.to, eta: t.eta ? 1 : 0 } : null, guard: !!s.guard, news: (Array.isArray(s.news) ? s.news : []).filter(x => typeof x === 'string').slice(0, 8).map(x => x.slice(0, 200)), land: Object.fromEntries(PLACE_IDS.filter(id => n(s.land?.[id]?.d) > 0).map(id => [id, { d: Math.min(100, n(s.land[id].d)) }])), town: Object.fromEntries(PLACE_IDS.filter(id => s.town?.[id]).map(id => { const q = s.town[id], lv = typeof q.up === 'string' ? Object.fromEntries(Object.keys(CHAINS).map((k, i) => [k, +q.up[i] || 0])) : q.up; return [id, { up: Object.fromEntries(Object.keys(CHAINS).filter(k => n(lv?.[k]) > 0).map(k => [k, n(lv[k])])), work: q.work && (q.work.k === 'rebuild' || own(CHAINS, q.work.k)) ? { k: q.work.k, left: Math.max(1, n(q.work.left)), paid: 0 } : null }]; })), seen: [], scenes: (Array.isArray(s.scenes) ? s.scenes : []).filter(id => own(SCENES, id)).slice(0, 1), idle: n(s.idle), edge: n(s.edge), truce: n(s.truce), battle: at(s.battle), over: ['won', 'lost'].includes(s.over) ? s.over : null, wins: n(s.wins), losses: n(s.losses) }); } catch { return null; } }
