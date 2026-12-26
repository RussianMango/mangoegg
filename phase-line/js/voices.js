// What the soldiers shout, mutter and say to each other. Decides who speaks and when; audio.js makes it heard.
// The lines were recorded beforehand with tools/voices.py, one sound file per nation. Nations without a file stay silent.
import { UNITS, WEAPONS } from './data.js';
const SPOKEN = { russia: 'sound/russia', ukraine: 'sound/ukraine', canada: 'sound/canada', poland: 'sound/poland', usa: 'sound/usa', nato: 'sound/nato', kazakhstan: 'sound/kazakhstan' }, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), nation = t => UNITS[t].nation;
// key: loudness, how far it carries, and seconds before anyone may shout it again
export const TONE = { contact: [1, 80, 5], fight: [.9, 72, 2], incoming: [1.1, 85, 4], drone: [1.05, 85, 8], armour: [1, 80, 7], hurt: [1.1, 80, 4], back: [1.05, 85, 5], pinned: [.95, 75, 8], charge: [1.1, 90, 3], won: [.95, 85, 5], kill: [.9, 80, 5], ride: [.8, 70, 6], out: [1, 80, 5], go: [.75, 110, 3], dig: [.8, 45, 14], supply: [.8, 45, 20], mutter: [1, 36, 6], chat: [1, 36, 6] };
const URGENT = new Set(['incoming', 'drone', 'hurt', 'back', 'charge', 'out']);

export class Voices {
  // say(clip, x, z, { v, size, delay }) plays one line in the world, radio(clip) plays it over the net.
  constructor({ say, radio, rand = Math.random }) { this.say = say; this.radio = radio; this.rand = rand; this.on = true; this.banks = {}; this.reset(); }
  reset() { this.t = 0; this.quiet = 0; this.last = {}; this.used = new Map(); this.units = new Map(); this.ends = []; this.calm = 3; this.fray = 1; this.net = 9; }
  learn(who, clips, sound) { const B = {}; for (const [k, j, man, at, len] of clips) ((B[k] ??= [])[j] ??= []).push({ k, j, man, at, len, sound }); this.banks[who] = B; }
  // Fetches the sound files of the nations in this battle, once.
  async load(nations, decode, get = fetch) { for (const n of new Set(nations)) { if (!SPOKEN[n] || this.banks[n]) continue; this.banks[n] = {}; try { const [list, file] = await Promise.all([get(SPOKEN[n] + '.json').then(r => r.json()), get(SPOKEN[n] + '.mp3').then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); })]); this.learn(n, list.clips, await decode(file)); } catch { delete this.banks[n]; } } }
  pick(L) { return L[this.rand() * L.length | 0]; }
  mind(u) { let m = this.units.get(u.id); if (!m) this.units.set(u.id, m = { hp: u.hp, said: -99, fought: -99, storm: false, man: u.id * 5 % 6 }); return m; }
  talks(u) { return !!UNITS[u.type].men && !!this.banks[nation(u.type)]?.fight; }
  // A line not heard lately, spoken by this squad's own man if he recorded it.
  line(who, k, man, not = -1, only = null) { const L = (only == null ? this.banks[who]?.[k] : [this.banks[who]?.[k]?.[only]])?.filter(Boolean); if (!L?.length) return null; let best = L; for (const gap of [45, 15, 0]) { best = L.filter(c => this.t - (this.used.get(who + k + c[0].j) ?? -999) >= gap); if (best.length) break; } const all = this.pick(best), some = all.filter(c => c.man !== not), c = some.find(c => c.man === man) || this.pick(some.length ? some : all); this.used.set(who + k + c.j, this.t); return c; }
  // One man of squad u calls something out. Returns whether he was heard.
  cry(k, u, { force = false, delay = 0, only = null } = {}) { if (!this.on || !this.talks(u)) return false; const m = this.mind(u), [v, size, again] = TONE[k], hot = force || URGENT.has(k); this.ends = this.ends.filter(e => e > this.t);
    if (this.ends.length >= 3 || this.t < this.quiet && !hot || this.t - m.said < (hot ? 1.8 : 4) || this.t - (this.last[k] ?? -99) < (force ? 1 : again)) return false; const c = this.line(nation(u.type), k, m.man, -1, only); if (!c) return false;
    this.speak(c, u, v, size, delay); m.said = this.last[k] = this.t; this.quiet = this.t + c.len * .6 + .4 + this.rand() * .9; return true; }
  speak(c, at, v, size, delay = 0) { this.ends.push(this.t + delay + c.len); this.say(c, at.x + (this.rand() - .5) * 4, at.z + (this.rand() - .5) * 4, { v, size, delay }); }
  // Two men talk: a question, and the answer from somebody else.
  chat(u) { if (!this.on || !this.talks(u) || this.ends.some(e => e > this.t)) return false; const who = nation(u.type), L = this.banks[who].chat, m = this.mind(u); if (!L) return false; const asks = L.map((q, j) => j).filter(j => j % 2 === 0 && L[j] && L[j + 1] && this.t - (this.used.get(who + 'chat' + j) ?? -999) > 60); if (!asks.length) return false;
    const j = this.pick(asks), a = this.pick(L[j]), other = L[j + 1].filter(c => c.man !== a.man), b = this.pick(other.length ? other : L[j + 1]), [v, size] = TONE.chat; this.used.set(who + 'chat' + j, this.t); this.speak(a, u, v, size); this.speak(b, u, v, size, a.len + .35 + this.rand() * .5); m.said = this.last.chat = this.t; this.quiet = this.t + a.len + b.len + .8; return true; }
  // The nearest squad that could speak.
  who(sim, at, r, ok = () => true) { let best = null, d = r; for (const u of sim.units) { if (u.in || !this.talks(u) || !ok(u)) continue; const q = near(u, at); if (q < d) { d = q; best = u; } } return best; }

  // Something happened. team is whoever is listening: enemies they cannot see keep quiet.
  hear(e, sim, team = 0) { if (!this.on) return; const seen = u => sim.visible(u, team), chance = p => this.rand() < p; switch (e.t) {
    case 'shot': { const u = sim.byId.get(e.id); if (!u || u.in || !this.talks(u)) return; const m = this.mind(u), fresh = this.t - m.fought > 16; m.fought = this.t; if (!seen(u)) return; const t = sim.byId.get(e.to), heavy = t && ['tank', 'ifv'].includes(UNITS[t.type].role); if (fresh && chance(.85) || heavy && chance(.12)) this.cry(heavy ? 'armour' : 'contact', u, { delay: .15 }); break; }
    case 'boom': case 'fall': { const u = this.who(sim, e, e.t === 'fall' ? 48 : 30, seen); if (u && (e.t === 'fall' || e.r > 4) && chance(.6)) this.cry('incoming', u, { delay: .1 }); break; }
    // The fifth and sixth lines warn of the left and the right, and the ninth covers a rush.
    case 'flanked': { const u = sim.byId.get(e.id); if (u && seen(u)) this.cry('fight', u, { force: true, delay: .4, only: e.s > 0 ? 6 : 5 }); break; }
    case 'rush': { const u = sim.byId.get(e.id); if (u && seen(u) && chance(.4)) this.cry(chance(.5) ? 'charge' : 'fight', u, { only: null }); break; }
    case 'broken': { const u = sim.byId.get(e.id); if (u && seen(u)) this.cry('back', u); break; }
    case 'death': { const foe = this.who(sim, e, 110, u => u.team !== e.team && seen(u) && sim.tick - u.fired < 50), pal = this.who(sim, e, 55, u => u.team === e.team && seen(u)); if (UNITS[e.type].move === 'foot') { if (pal && chance(.6)) this.cry('hurt', pal, { delay: .3 }); else if (foe && chance(.3)) this.cry('kill', foe, { delay: .8 }); } else if (foe && chance(.8)) this.cry('kill', foe, { delay: .7 }); break; }
    case 'captured': { const o = sim.objectives.find(o => o.id === e.id), u = o && this.who(sim, o, o.r + 12, u => u.team === e.team && seen(u)); if (u) this.cry('won', u, { delay: .8 }); break; }
    case 'mount': { const u = sim.byId.get(e.id); if (u && sim.visible(sim.byId.get(e.by) || u, team)) this.cry('ride', u); break; }
    case 'dismount': { const u = this.who(sim, e, 16, u => u.team === e.team && seen(u)); if (u && e.fire) this.cry('out', u, { delay: .2 }); break; }
    case 'dig': { const u = this.who(sim, e, 45, u => u.team === e.team && seen(u)); if (u && chance(.4)) this.cry('dig', u); break; } } }
  // The player gave an order.
  order(sim, ids, type) { const us = ids.map(i => sim.byId.get(i)).filter(u => u && !u.in && this.talks(u)); if (!us.length) return; const u = this.pick(us); this.cry(type === 'assault' ? 'charge' : 'go', u, { force: true, delay: .12 }); }

  // Every frame: men hit, drones overhead, shouting in a firefight, talk when it is quiet. at is what the camera looks at.
  tick(dt, sim, { team = 0, at = { x: 0, z: 0 }, reach = 150, home = null } = {}) { this.t += dt; if (!this.on || !dt) return; const chance = p => this.rand() < p, calm = [], fray = [];
    for (const u of sim.units) { if (!this.talks(u)) continue; const m = this.mind(u), D = UNITS[u.type], man = D.hp / D.men, hit = Math.ceil(m.hp / man) > Math.ceil(u.hp / man); m.hp = u.hp; if (u.in || !sim.visible(u, team)) continue; const storm = u.orders?.[0]?.type === 'assault';
      if (hit && chance(.5)) this.cry('hurt', u, { delay: .2 }); if (storm && (!m.storm || chance(dt * .25))) this.cry('charge', u); m.storm = storm; if (u.sup > 70 && !u.broken && chance(dt * .15)) this.cry('pinned', u);
      if (near(u, at) > reach) continue; if (sim.tick - u.fired < 30) fray.push(u); else if (!u.moving && !u.broken && u.sup < 5 && sim.tick - u.fired > 200) calm.push(u); }
    for (const s of sim.shots) { if (WEAPONS[s.w].kind !== 'drone' || s.warned > this.t) continue; const p = s.at || { x: s.x + (s.tx - s.x) * s.t / s.T, z: s.z + (s.tz - s.z) * s.t / s.T }, u = this.who(sim, p, 55, u => u.team !== s.team && sim.visible(u, team)); if (u) { s.warned = this.t + 5; this.cry('drone', u); } }
    if ((this.fray -= dt) <= 0) { this.fray = 1.4 + this.rand() * 2.6; if (fray.length) this.cry('fight', this.pick(fray)); }
    if ((this.calm -= dt) <= 0) { this.calm = 5 + this.rand() * 8; if (calm.length && !fray.length) { const u = this.pick(calm), mending = sim.tick - (u.repair ?? -999) < 30; if (mending && chance(.5) && this.cry('supply', u)) return; if (!chance(.7) || !this.chat(u)) this.cry('mutter', u); } }
    if ((this.net -= dt) <= 0) { this.net = 14 + this.rand() * 18; const c = home && this.line(home, 'radio', -1); if (c) this.radio(c); } }
}
