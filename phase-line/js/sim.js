// The battle itself. Fixed 10 Hz steps, seeded random numbers, no rendering:
// the same seed and orders always give the same battle, and state saves to JSON.
import { UNITS, WEAPONS, WORKS, GUNS, RULES, COOK, FAULTS, DIFFICULTY, unitKey } from './data.js'; import { darkness, later, loss } from './daylight.js';
import { mapOf, BASES, HALF, CELL, N, clamp, lerp, rng } from './map.js';
import { findPath, nearestOpen } from './path.js'; import { unpack, pack, wound, scarred } from './scars.js'; import { fortify, unfit } from './forts.js'; import { garrison, siege, calm, domed } from './base.js'; import { squad, flanked, face, aim, rhythm, press, stopLeap, toCover } from './squad.js'; import * as first from './lead.js'; import { takeCover, flak, clearOn, takeOver, fallBack, regroup } from './drills.js';

export const angDiff = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FALL = 6; // ticks a shell can be seen coming down
const DT = RULES.dt, alt = u => UNITS[u.type].alt || 0, role = u => UNITS[u.type].role;
const cool = P => { for (const k in P.strikeCd) if (--P.strikeCd[k] <= 0) delete P.strikeCd[k]; };
export const FOG_N = 80, FOG_CELL = 8;
export const LAND_N = 40, LAND_CELL = 16; // who holds each patch of ground: 1 is team 0, -1 is team 1

export class Sim {
  constructor({ seed = 7, difficulty = 'normal', map, saved, players = [], nations = ['nato', 'russia'], setup = null } = {}) {
    map ??= mapOf(saved?.place); this.map = map; this.events = [];
    if (saved) { const { rand, ...s } = saved; Object.assign(this, structuredClone(s)); this.players ??= []; this.full ??= [RULES.tickets, RULES.tickets]; this.wrecks ??= []; this.works ??= []; this.prep ??= null; this.guns ??= [1, 1]; this.began ??= 0; this.grind ??= 0; this.clock ??= null; this.flares ??= []; this.scars = unpack(map, s.scars); map.harm(this.scars); this.rand = rng(rand); for (const P of [...this.teams, ...this.players]) if (typeof P.strikeCd !== 'object') P.strikeCd = {}; for (const k of this.strikes) { k.k ??= 'barrage'; k.fall ??= []; } } /* older saves had one kind of artillery */
    else {
      const Q = setup || {}; Object.assign(this, { place: map.id, full: Q.tickets || [RULES.tickets, RULES.tickets], attacker: Q.attacker ?? null, aid: Q.aid || [1, 1], guns: Q.guns || [1, 1], tick: 0, nextId: 1, difficulty, nations: [...nations], units: [], shots: [], smokes: [], flares: [], strikes: [], wrecks: [], works: [], prep: Q.prep ?? null, began: 0, grind: Q.grind || 0, clock: Q.clock || null, push: Q.push || 0, scars: unpack(map, Q.scars || scarred(map)), winner: null, players: players.map(p => ({ ...p, points: setup?.points?.[0] ?? RULES.startPoints, strikeCd: {}, ack: 0 })) });
      this.rand = rng(seed); map.harm(this.scars); map.works([]);
      this.land = Array.from({ length: LAND_N ** 2 }, (_, k) => (k / LAND_N | 0) * LAND_CELL - HALF + 8 > map.front((k % LAND_N) * LAND_CELL - HALF + 8) + (Q.push || 0) ? 1 : -1);
      this.objectives = map.objectives.map(o => { const back = Q.attacker != null && Math.abs(o.z - map.front(o.x)) > 55 ? (o.z > 0 ? 0 : 1) : Q.attacker === 1 ? 0 : -1; return { ...o, owner: back, prog: back < 0 ? 0 : back ? -100 : 100 }; });
      this.teams = [0, 1].map(t => ({ points: (Q.points?.[t] ?? (t ? RULES.foePoints : RULES.startPoints)) * (t && players.length > 1 ? players.length * .625 : 1), tickets: this.full[t], strikeCd: {}, queue: [], kills: 0, losses: 0, ai: null }));
      this.inherit(Q); // Each side's opening force: the standard one, or whatever a campaign brings. [role, player, experience]
      const n = players.length, std = n > 1 ? players.flatMap((_, p) => [...RULES.coop.start, 'truck'].map(k => [k, p])) : RULES.start.map(k => [k, 0]);
      for (const t of [0, 1]) { const list = Q.forces?.[t]?.map(([k, vet, loan], i) => [k, n > 1 && !t ? i % n : 0, vet, loan]) || std, keep = Q.attacker === 1 - t ? this.objectives.filter(o => o.owner !== 1 - t).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)) : []; let g = 0;
        const wide = list.length > 18 ? 8 : 6; list.forEach(([k, p, vet, loan], i) => { const s = t ? -1 : 1, dug = keep.length && ['rifle', 'at', 'aa'].includes(k) && g < keep.length * 2 ? keep[g++ % keep.length] : null, u = this.spawn(k, t, dug ? dug.x + (g % 2 ? 7 : -7) : BASES[t].x + (i % wide - Math.min(wide - 1, list.length - 1) / 2) * 13 * s, dug ? dug.z + 6 * s : BASES[t].z - (14 - (i / wide | 0) * 14) * s, t ? 0 : p); if (vet) u.vet = vet; if (loan) u.loan = 1; }); }
    }
    if (!this.bases) { this.index(); garrison(this); } this.index(); map.works(this.works); map.holder = this;
  }
  // Maps are shared. Whichever battle is running puts its own damage and field works on the ground.
  hold() { if (this.map.holder === this) return; this.map.harm(this.scars); this.map.works(this.works); this.map.holder = this; }
  toJSON() { const { map, events, byId, rand, scars, dark, ...s } = this; return { ...s, scars: { ...pack(scars), exact: scars.h, n: scars.n }, rand: rand.s }; }
  // What earlier battles left here: burnt-out hulls and field works. A position serves whoever's side of the line it stands on.
  inherit(Q) { for (const [type, x, z, a, ta, k = 0] of Q.wrecks || []) if (UNITS[type]) this.wrecks.push({ id: this.nextId++, type, x, z, a, ta, k, old: 1, r: UNITS[type].radius * .8 });
    const add = (k, x, z, a, hp, left) => { const team = z > this.line(x) ? 0 : 1; if ((Math.sin(a) < 0) !== (team === 0)) a += Math.PI; this.works.push({ id: this.nextId++, k, x, z, a, team, owner: 0, t: 1, ...(WORKS[k].hp && { hp: hp || WORKS[k].hp }), ...(WORKS[k].charges && { left: left || WORKS[k].charges }) }); };
    for (const [k, x, z, a, hp, left] of Q.works || []) if (WORKS[k] && !this.works.some(w => Math.hypot(w.x - x, w.z - z) < 3)) add(k, x, z, a, hp, left);
    this.map.works(this.works); if (Q.fort) { fortify(this.map, this.works, Q.fort, this.objectives.filter(o => o.owner === 0), 0, 77 + Q.fort, (k, x, z, a) => { add(k, x, z, a); this.map.works(this.works); }); } }
  // The front as it stood when the battle began. Until the invasion starts, everyone stays on their own side of it.
  line(x) { return this.map.front(x) + (this.push || 0); }
  march() { if (this.prep == null) return; this.prep = null; this.began = this.tick; for (const w of this.works) { if (w.t < 1) { w.t = 1; delete w.busy; } delete w.now; } this.map.works(this.works); for (const u of this.units) if (u.team === 0) u.dug = 1; this.emit('march', {}); }
  undo() { const i = this.prep == null ? -1 : this.works.findLastIndex(w => w.now); if (i < 0) return false; this.prep += WORKS[this.works[i].k].cost; const [w] = this.works.splice(i, 1); for (const u of this.units) if (u.def?.w === w.id) u.def = null; this.map.works(this.works); return true; }
  index() { this.byId = new Map(this.units.map(u => [u.id, u])); }
  emit(t, d) { this.events.push({ t, ...d }); }
  // The time of day, or null in a battle without a clock, which stays in daylight. It stands still while the defenders set up.
  get hour() { return this.clock && later(this.clock, this.prep != null ? 0 : Math.max(0, this.time) / 60); }
  // How far a unit sees now. A flash in the dark gives away whoever fired.
  sight(u, t) { const D = UNITS[u.type]; if (!this.dark) return D.vision; return D.vision * (1 - this.dark * loss(u.type) * (t && this.tick - t.fired < 30 ? .3 : 1) * (t ? 1 - this.glow(t.x, t.z) : 1)); }
  // How brightly a flare lights this spot: 1 under it, fading out towards the edge of its circle.
  glow(x, z) { let g = 0; for (const f of this.flares) g = Math.max(g, clamp((1 - Math.hypot(x - f.x, z - f.z) / f.r) * 4, 0, 1)); return g; }
  get time() { return (this.tick - (this.began || 0)) * DT; }

  nationOf(team, owner) { return (team === 0 && this.players[owner]?.nation) || this.nations[team]; }
  spawn(type, team, x, z, owner = 0) {
    if (!UNITS[type].nation) type = unitKey(type, this.nationOf(team, owner));
    const d = UNITS[type], a = team ? Math.PI / 2 : -Math.PI / 2;
    [x, z] = nearestOpen(this.map.cost[d.move], x, z);
    const u = { id: this.nextId++, type, team, x, z, a, px: x, pz: z, pa: a, ta: a, pta: a, hp: d.hp, sup: 0, broken: false, moving: false, speed: 0,
      orders: [], owner, path: null, pi: 0, stuck: 0, hold: false, dug: 0, seen: 0, fired: -99, halt: 0, smoke: d.smoke || 0, supply: d.supply || 0, kills: 0,
      w: d.weapons.map(id => ({ id, ammo: WEAPONS[id].ammo, cd: this.rand() * 1.5, target: 0 })) };
    this.units.push(u); this.byId?.set(u.id, u); return u;
  }

  // ---- orders ------------------------------------------------------------
  own(team, ids, owner) { return ids.map(i => this.byId.get(i)).filter(u => u && u.team === team && u.hp > 0 && !UNITS[u.type].fixed && (owner == null || u.owner === owner)); }
  order(team, ids, { type, x, z, face, target, queue }, owner) {
    // Riders stay aboard when their vehicle gets the same order; ordered on their own, they jump off first.
    const all = this.own(team, ids, owner).filter(u => !u.broken), us = all.filter(u => !u.in || !ids.includes(u.in)); if (!us.length) return; for (const u of us) if (u.in && !(type === 'mount' && target === u.in)) this.alight(u);
    const put = (u, o) => { u.post = u.def = u.guard = null; if (queue) u.orders.push(o); else { u.orders = [o]; u.path = null; u.halt = 0; } };
    if (type === 'stop') { for (const u of us) { u.post = u.guard = null; u.orders = []; u.path = null; u.speed = 0; } return; }
    if (type === 'mount') { const v = this.byId.get(target); if (!v || v.team !== team || v.hp <= 0) return; let room = this.room(v, true); for (const u of us) { const m = UNITS[u.type].men; if (!m || u.in || m > room) continue; room -= m; put(u, { type, target }); } return; }
    if (type === 'attack') { for (const u of us) if (u.w.length) put(u, { type, target }); return; }
    const mx = us.reduce((s, u) => s + u.x, 0) / us.length, mz = us.reduce((s, u) => s + u.z, 0) / us.length;
    let dir = face ?? Math.atan2(z - mz, x - mx); if (type === 'reverse' && face == null) dir += Math.PI;
    // Sent to a trench, building or trees: infantry disperse into firing positions, vehicles stay behind them.
    let rest = us; const men = us.filter(u => UNITS[u.type].move === 'foot'), side = face ?? (team ? Math.PI / 2 : -Math.PI / 2), D = men.length && type !== 'reverse' ? this.map.defence(x, z, men.map(u => UNITS[u.type].men), side) : null;
    if (D) { const free = [...men]; for (const p of D.posts) { const u = free.sort((a, b) => dist(a, p) - dist(b, p) || a.id - b.id).shift(), [ox, oz] = nearestOpen(this.map.cost.foot, p.x, p.z); put(u, { type, x: ox, z: oz, face: p.a, def: p.def }); }
      rest = us.filter(u => !men.includes(u) || free.includes(u)); if (!rest.length) return; dir = side; x -= Math.cos(side) * 15; z -= Math.sin(side) * 15; }
    if (type === 'assault') { type = 'amove'; if (men.length && men.length < us.length && !D) for (const u of men) put(u, { type: 'assault', x, z, face: face ?? null }); for (const u of D ? rest.filter(u => men.includes(u)) : []) put(u, { type: 'assault', x, z, face: face ?? null }); rest = rest.filter(u => !D && men.length === us.length || !men.includes(u)); if (!rest.length) return; if (!D && men.length === us.length) { rest = us; type = 'assault'; } else { x -= Math.cos(dir) * 45; z -= Math.sin(dir) * 45; } } // the vehicles stay back and shoot them in
    // Line up abreast, facing the way we are going; heavier armour takes the front rank.
    const fx = Math.cos(dir), fz = Math.sin(dir), per = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(rest.length * 2)))), gap = 11;
    const ranked = [...rest].sort((a, b) => UNITS[b.type].armour[0] - UNITS[a.type].armour[0] || a.id - b.id);
    const banks = this.works.filter(w => w.k === 'berm' && w.t >= 1 && dist(w, { x, z }) < 34 && !this.units.some(u => !us.includes(u) && UNITS[u.type].move !== 'foot' && dist(u, w) < 5)).sort((a, b) => dist(a, { x, z }) - dist(b, { x, z })).map(w => [...this.map.lay(w, 0, -1), w.a]);
    const hide = banks.length && Math.hypot(banks[0][0] - x, banks[0][1] - z) < 9 ? banks : this.map.brush[this.map.cell(x, z)] && !D ? this.map.thicket(x, z, rest.filter(u => UNITS[u.type].move !== 'foot' && !alt(u)).length) : [];
    for (let r = 0; r * per < ranked.length; r++) {
      const row = ranked.slice(r * per, r * per + per).sort((a, b) => (-a.x * fz + a.z * fx) - (-b.x * fz + b.z * fx));
      row.forEach((u, i) => { const s = (i - (row.length - 1) / 2) * gap, bx = clamp(x - fz * s - fx * r * gap, -HALF + 6, HALF - 6), bz = clamp(z + fx * s - fz * r * gap, -HALF + 6, HALF - 6);
        const [ox, oz] = nearestOpen(this.map.cost[UNITS[u.type].move], bx, bz), h = UNITS[u.type].move !== 'foot' && !alt(u) && hide.shift(); put(u, { type, x: h ? h[0] : ox, z: h ? h[1] : oz, face: face ?? (h ? h[2] : null) ?? null }); });
    }
  }
  setHold(team, ids, hold, owner) { for (const u of this.own(team, ids, owner)) u.hold = hold; }
  popSmoke(team, ids, owner) { for (const u of this.own(team, ids, owner)) if (u.smoke > 0) { u.smoke--;
    for (const k of [-.55, 0, .55]) this.smokes.push({ x: u.x + Math.cos(u.ta + k) * 17, z: u.z + Math.sin(u.ta + k) * 17, r: 8.5, until: this.tick + 200 });
    this.emit('smoke', { x: u.x, z: u.z, a: u.ta }); } }
  // Co-op: every player has a purse and a share of the unit limit, and the enemy grows to match.
  get crew() { return this.players.reduce((n, p) => n + !p.gone, 0) || 1; }
  get crewScale() { const n = this.crew; return n > 1 ? RULES.coop.income * n : 1; }
  purse(team, owner) { return (team === 0 && this.players[owner ?? 0]) || this.teams[team]; }
  cap(owner) { const n = this.crew, all = n > 1 ? Math.min(RULES.coop.capMax, RULES.cap + RULES.coop.extraCap * (n - 1)) : RULES.cap; return owner == null ? all : Math.floor(all / n); }
  count(team, owner) { const f = u => owner == null || u.owner === owner; return this.units.reduce((n, u) => n + (u.team === team && !UNITS[u.type].fixed && f(u)), 0) + this.teams[team].queue.filter(f).length; }
  addPlayer(p) { const i = this.players.push({ ...p, points: RULES.startPoints, strikeCd: {}, ack: 0 }) - 1; RULES.coop.join.forEach((k, j) => { this.spawn(k, 0, BASES[0].x + (j * 2 - 1) * 14, BASES[0].z, i); }); return i; }
  dropPlayer(i) { const p = this.players[i], to = this.players.findIndex((q, j) => j !== i && !q.gone); if (!p || p.gone || to < 0) return; p.gone = true; this.players[to].points += p.points; p.points = 0; for (const u of [...this.units, ...this.teams[0].queue]) if (u.owner === i && (u.team ?? 0) === 0) u.owner = to; }
  // Orders from a player, possibly over the network: only known commands with sane values get through.
  command(player, name, a) { const num = v => typeof v === 'number' && Number.isFinite(v), own = this.players.length ? player : null, ids = Array.isArray(a?.[0]) ? a[0].filter(num).slice(0, 40) : [];
    if (first.MESSAGES.has(name)) return first.orders(this, name, a, own);
    if (name === 'order') { const o = a[1]; if (!o || !['move', 'amove', 'assault', 'reverse', 'attack', 'stop', 'mount'].includes(o.type)) return false; if (o.type === 'attack' || o.type === 'mount' ? !num(o.target) : o.type !== 'stop' && !(num(o.x) && num(o.z))) return false; const x = clamp(o.x ?? 0, -HALF, HALF), z = clamp(o.z ?? 0, this.prep == null ? -HALF : this.line(x) + RULES.prep.margin, HALF); this.order(0, ids, { type: o.type, x, z, target: o.target, queue: !!o.queue, face: num(o.face) ? o.face : undefined }, own); return true; }
    if (name === 'dismount') { this.dismount(0, ids, own); return true; } if (name === 'hold') { this.setHold(0, ids, !!a[1], own); return true; } if (name === 'smoke') { if (this.prep == null) this.popSmoke(0, ids, own); return true; } if (name === 'undo') return this.undo();
    if (name === 'build') return num(a[1]) && num(a[2]) && num(a[3]) && this.build(0, String(a[0]), clamp(a[1], -HALF, HALF), clamp(a[2], -HALF, HALF), a[3], player || 0); if (name === 'buy') return Object.hasOwn(UNITS, a[0]) && this.buy(0, a[0], own); if (name === 'strike') return num(a[0]) && num(a[1]) && typeof a[2] === 'string' && this.strike(0, a[2], clamp(a[0], -HALF, HALF), clamp(a[1], -HALF, HALF), own); return false; }
  buy(team, type, owner) { const T = this.teams[team], P = this.purse(team, owner), key = unitKey(UNITS[type]?.role || type, this.nationOf(team, owner ?? 0)), d = UNITS[key]; if (!d || P.points < d.cost || this.count(team, owner) >= this.cap(owner)) return false;
    P.points -= d.cost; T.queue.push({ type: key, owner: owner ?? 0, at: this.tick + RULES.arrive / DT }); return true; }
  // Artillery. `ready` says whether a kind can be paid for and has reloaded.
  // Batteries and lookouts in nearby towns make the player's guns cheaper and quicker: `guns` is [cost, wait].
  fee(k, t = 0) { return t ? GUNS[k].cost : Math.round(GUNS[k].cost * this.guns[0] / 5) * 5; }
  ready(P, k) { return this.prep == null && Object.hasOwn(GUNS, k) && (!GUNS[k].burn || darkness(this.hour) > .15) && P.points >= this.fee(k, P === this.teams[1] ? 1 : 0) && !(P.strikeCd[k] > 0); }
  strike(team, k, x, z, owner) { const P = this.purse(team, owner); if (!this.ready(P, k)) return false; const S = GUNS[k];
    P.points -= this.fee(k, team); P.strikeCd[k] = S.cooldown * (team ? 1 : this.guns[1]); this.strikes.push({ team, k, x, z, at: this.tick + (team ? S.delay / DT : S.call / DT - FALL), left: S.shells, fall: [], owner: owner ?? 0 }); this.emit('strike', { team, k, x, z, owner: owner ?? 0 }); return true; }
  // Shells are aimed one at a time and seen falling for a moment before they land.
  shell(q) { const S = GUNS[q.k], done = (S.shells - q.left) / Math.max(1, S.shells - 1), side = q.team ? 1 : -1; let x, z; if (S.scatter) { const a = this.rand() * 6.283, r = S.scatter * Math.sqrt(this.rand()); x = q.x + Math.cos(a) * r; z = q.z + Math.sin(a) * r; } else { x = q.x + (S.screen ? (done * 2 - 1) * S.wide : (this.rand() * 2 - 1) * S.wide); z = q.z + (this.rand() * 2 - 1) * S.deep + side * (S.march || 0) * done; }
    q.left--; q.at += S.over / S.shells / DT; q.fall.push([x, z, this.tick + FALL]); this.emit('fall', { x, z, k: q.k, team: q.team }); }
  burst(q, x, z) { const S = GUNS[q.k]; if (S.burn) { this.flares.push({ x, z, r: S.radius, until: this.tick + S.burn / DT }); return this.emit('flare', { x, z }); } if (!S.screen) return this.blast(x, z, S, S.pen, 40, 0, -1, .8, true, q.k, this.nationOf(q.team, q.owner ?? 0)); this.smokes.push({ x, z, r: S.radius, until: this.tick + S.screen / DT }); this.emit('screen', { x, z }); }

  // ---- riding ------------------------------------------------------------
  riders(v) { return UNITS[v.type].seats ? this.units.filter(u => u.in === v.id && u.hp > 0) : []; }
  room(v, coming = false) { return (UNITS[v.type].seats || 0) - this.units.reduce((n, u) => n + (u.in === v.id || coming && u.orders[0]?.type === 'mount' && u.orders[0].target === v.id ? UNITS[u.type].men || 0 : 0), 0); }
  board(u, v) { Object.assign(u, { in: v.id, x: v.x, z: v.z, speed: 0, moving: false, dug: 0, def: null, guard: null, post: null, path: null, seen: 0 }); for (const s of u.w) s.target = 0; this.emit('mount', { id: u.id, by: v.id, team: u.team, x: v.x, z: v.z }); }
  // Off the back of the vehicle, fanned out, whichever way the ground allows.
  alight(u, n = 0) { const v = this.byId.get(u.in); u.in = 0; if (!v) return; const r = UNITS[v.type].radius + 3.5, a = v.a + Math.PI + (n % 2 ? -.8 : .8) * (n ? 1 : .3); [u.x, u.z] = nearestOpen(this.map.cost.foot, v.x + Math.cos(a) * r, v.z + Math.sin(a) * r); u.px = u.x; u.pz = u.z; u.a = u.pa = v.a; u.speed = 0; }
  unload(v, fire = false) { const list = this.riders(v); list.forEach((u, i) => { this.alight(u, i); u.orders = []; if (fire && v.hit) u.hit = { ...v.hit }; }); if (list.length) this.emit('dismount', { id: v.id, team: v.team, x: v.x, z: v.z, fire, owner: list[0].owner }); return list; }
  dismount(team, ids, owner) { for (const u of this.own(team, ids, owner)) { if (u.in) { this.alight(u); u.orders = []; } else this.unload(u); } }

  // ---- senses ------------------------------------------------------------
  los(x0, z0, h0, x1, z1, h1) {
    const m = this.map, y0 = m.surface(x0, z0) + h0, y1 = m.surface(x1, z1) + h1, d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / CELL); let wood = 0;
    for (let i = 1; i < n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), over = lerp(y0, y1, t) - m.ground(x, z);
      if (over < 0) return false; const k = m.cell(x, z);
      if (m.forest[k] && over < 9 && (wood += CELL) > 10) return false;
      if (m.built[k] && over < m.built[k] && t * d > 5 && (1 - t) * d > 5) return false; }
    for (const s of this.smokes) { const t = clamp(((s.x - x0) * (x1 - x0) + (s.z - z0) * (z1 - z0)) / (d * d || 1), 0, 1); if (Math.hypot(lerp(x0, x1, t) - s.x, lerp(z0, z1, t) - s.z) < s.r) return false; }
    return true;
  }
  // Under leaves or inside a house nothing can be seen from outside, by troops or by drones. Men may move about in there, vehicles must stand still.
  sheltered(u) { if (alt(u)) return false; const k = this.map.cell(u.x, u.z), foot = UNITS[u.type].move === 'foot'; return !!(this.map.brush[k] || this.map.forest[k]) && (foot || !u.moving) || foot && u.def?.k === 'house' && this.settled(u); }
  // Only firing for a long time from the same place gives a hidden unit away.
  concealed(u) { return (u.tell || 0) < RULES.hide.seconds && this.sheltered(u); }
  tellTale(u) { const H = RULES.hide; if (!this.sheltered(u)) { u.tell = 0; u.nest = null; return; } if (!u.nest || Math.hypot(u.x - u.nest[0], u.z - u.nest[1]) > 15) { u.nest = [u.x, u.z]; u.tell = 0; }
    if (this.tick - u.fired < H.linger) { const was = u.tell || 0; u.tell = Math.min(H.seconds + 10, was + DT); if (was < H.seconds && u.tell >= H.seconds) { u.tell = H.seconds + 10; this.emit('exposed', { id: u.id, team: u.team, x: u.x, z: u.z }); } } else u.tell = Math.max(0, (u.tell || 0) - DT * 1.5); }
  // A vehicle standing behind its earth bank, as seen by whoever is shooting from (x, z).
  banked(u, x, z) { if (alt(u) || u.moving || UNITS[u.type].move === 'foot') return false; return this.works.some(w => w.k === 'berm' && w.t >= 1 && Math.hypot(w.x - u.x, w.z - u.z) < 5 && Math.abs(angDiff(w.a, Math.atan2(z - u.z, x - u.x))) < 1.15); }
  visible(u, team) { return u.team === team || u.seen > this.tick; }
  cover(u) { if (UNITS[u.type].move !== 'foot') return 0; const k = this.map.cell(u.x, u.z), c = Math.max(this.settled(u) ? { trench: .7, house: .68, wood: .5, bags: .56, bunker: .84 }[u.def.k] : 0, this.map.trench[k] ? .7 : this.map.urban[k] ? .6 : this.map.forest[k] ? .45 : 0, u.dug * .4, this.wrecks.some(w => Math.abs(w.x - u.x) < 7 && Math.abs(w.z - u.z) < 7) ? .5 : 0) + (this.settled(u) ? .08 : 0); return u.down > this.tick ? c + (1 - c) * RULES.drill.flat : first.cover(u, c); }
  signature(u) { if (alt(u)) return role(u) === 'uav' ? .6 : 1.35; const foot = UNITS[u.type].move === 'foot', k = this.map.cell(u.x, u.z);
    let s = foot ? (this.map.forest[k] ? .42 : this.map.urban[k] || this.map.trench[k] ? .5 : .8 - .2 * u.dug) : 1.05; if (this.map.brush[k]) s *= foot ? .7 : .55;
    if (!u.moving) s *= .85; if (this.tick - u.fired < 30) s *= 1.7; return Math.min(s, 1.25); }
  eye(u) { if (u.def?.k === 'house' && this.settled(u)) return clamp((this.map.buildings[u.def.i]?.h || 5) * .6, 2.6, 9); if (role(u) === 'tower') return 6.5; return alt(u) || (UNITS[u.type].move === 'foot' ? 1.9 : 3); }

  chance(w, u, t, d) { // probability that one shot lands
    const men = w.kind === 'small' && UNITS[u.type].men && UNITS[t.type].move === 'foot'; let p = men ? aim(w, d) : w.acc * (1 - .45 * (d / w.range)); if (u.moving) p *= u.leap ? .62 : .5; if (t.moving) p *= t.leap ? .7 : .82; if (this.banked(t, u.x, u.z)) p *= .5; if (this.concealed(u)) p *= RULES.hide.aim;
    return p * (1 - .6 * u.sup / 100) * (1 + .06 * Math.min(u.kills + (u.vet || 0), 5)); }
  plate(t, x, z) { const off = Math.abs(angDiff(t.a, Math.atan2(z - t.z, x - t.x))), A = UNITS[t.type].armour; return off < .9 ? A[0] : off < 2.3 ? A[1] : A[2]; }
  penChance(pen, plate) { return plate <= 0 ? 1 : clamp((pen * 1.15 / plate - 1) / .3, 0, 1); } // roll is pen x 0.85..1.15
  value(w, u, t, d) { if (w.kind === 'grenade') return UNITS[t.type].move === 'foot' && this.cover(t) > .45 && !this.units.some(f => f.team === u.team && !f.in && dist(f, t) < 6) ? 4 : 0; if (w.kind === 'drone') return this.concealed(t) || domed(t.team, t.x, t.z) ? 0 : (t.moving && t.speed > 9 ? .3 : .8) * (UNITS[t.type].move === 'foot' ? .35 : this.penChance(w.pen, UNITS[t.type].armour[1]) * w.dmg / Math.max(20, t.hp)) * UNITS[t.type].cost ** .5; const foot = UNITS[t.type].move === 'foot'; if (foot && w.antiArmour && (!w.keep || this.cover(t) < .4)) return 0;
    const dmg = foot && w.he ? w.he.dmg * 1.6 : w.dmg, pen = foot ? 1 : this.penChance(w.he && w.kind === 'indirect' ? w.pen * 1.3 : w.pen, this.plate(t, u.x, u.z));
    const p = w.kind === 'indirect' ? .35 : this.chance(w, u, t, d); return p * pen * (w.kind === 'indirect' ? w.he.dmg : dmg) / Math.max(12, t.hp) * (UNITS[t.type].cost ** .5); }

  usable(s, t) { const w = WEAPONS[s.id]; return s.ammo > 0 && !(alt(t) ? !(w.aa || w.kind === 'small') : w.airOnly) && !(w.antiArmour && w.kind !== 'drone' && UNITS[t.type].move === 'foot' && !(s.ammo > w.keep)); }
  // The distances an attacker should fight this target from: [closest, furthest].
  standoff(u, t) { const can = u.w.filter(s => this.usable(s, t)).map(s => WEAPONS[s.id]); if (!can.length) return null; const soft = UNITS[t.type].move === 'foot', good = can.filter(w => soft || this.penChance(w.pen, UNITS[t.type].armour[1]) > 0);
    const w = (good.length ? good : can).reduce((a, b) => b.range > a.range ? b : a); return [Math.max(w.min || 0, 24), w.range * .9]; }

  // An ordered target is fired on even when the weapon can only suppress it.
  senseAndTarget(u) {
    const D = UNITS[u.type], eye = this.eye(u), focus = u.orders[0]?.type === 'attack' ? u.orders[0].target : 0, best = u.w.map(() => 0), pick = u.w.map(() => 0);
    for (const t of this.units) {
      if (t.team === u.team || t.hp <= 0 || t.in) continue; const d = dist(u, t); if (d > 340) continue;
      let clear = null; const see = () => clear ??= this.los(u.x, u.z, eye, t.x, t.z, alt(t) || 1.7);
      const H = RULES.hide, found = this.concealed(t) ? (D.alt ? 0 : D.role === 'recon' ? H.scout : H.near) : Math.max(14, this.sight(u, t) * this.signature(t)); if (d < found && see()) t.seen = this.tick + 14;
      if (t.seen <= this.tick || (u.hold && t.id !== focus) || u.broken && u.orders.length) continue;
      if (u.lurk) { if (d < u.lurk || u.hit && this.tick - u.hit.at < 30) u.lurk = 0; else continue; } // lying in wait: let them come closer
      u.w.forEach((s, i) => { const w = WEAPONS[s.id]; if (!s.ammo || (alt(t) ? !(w.aa || w.kind === 'small') : w.airOnly) || d > w.range || d < (w.min || 0)) return; if (w.keep && s.ammo <= w.keep && UNITS[t.type].move === 'foot') return;
        if (w.kind !== 'indirect' && w.kind !== 'drone' && !see()) return; if (w.kind === 'indirect' && t.moving && t.speed > 8) return;
        let v = this.value(w, u, t, d); if (v <= 0 && t.id === focus && this.usable(s, t)) v = .001; if (v <= 0) return; if (t.id === focus) v += 100; if (t.id === s.target) v *= 1.25; if (v > best[i]) { best[i] = v; pick[i] = t.id; } });
    }
    u.w.forEach((s, i) => s.target = pick[i]);
  }

  // ---- looking after themselves --------------------------------------------
  alarm(t, by, x, z) { const b = this.byId.get(by); if (b && b.team === t.team) return; const riding = UNITS[t.type].seats && this.riders(t).length; const remote = !b || ['indirect', 'drone'].includes(WEAPONS[b.w[0]?.id]?.kind); t.hit = { at: this.tick, by, remote, x: remote ? x : b.x, z: remote ? z : b.z }; if (!remote && !this.concealed(b)) b.seen = Math.max(b.seen, this.tick + 30); if (riding) this.unload(t, true); }
  canHurt(u, t) { return u.w.some(s => this.usable(s, t) && (UNITS[t.type].move === 'foot' || this.penChance(WEAPONS[s.id].pen, UNITS[t.type].armour[1]) > 0)); }
  // Our fighting strength near a unit against theirs near its enemy, as far as our side can see.
  odds(u, foe) { let us = 0, them = 0; for (const v of this.units) { if (v.in || v.broken || !v.w.length) continue; const n = UNITS[v.type].cost * v.hp / UNITS[v.type].hp; if (v.team === u.team) { if (dist(v, u) < 45) us += n; } else if (this.visible(v, u.team) && dist(v, foe) < 45) them += n; } return us / Math.max(1, them); }
  // Idle units that are being shot at fight back, with help from friends nearby. If they cannot win they pull back.
  react(u) { if (UNITS[u.type].fixed) return; const R = RULES.react, o = u.orders[0], h = u.hit;
    if (o?.auto === 'attack' && u.guard && Math.hypot(u.x - u.guard.x, u.z - u.guard.z) > R.leash) { this.finishOrder(u); return; }
    if (o || u.broken) return; if (u.peril > this.tick) return; const recent = h && this.tick - h.at < 30, busy = u.w.some(s => s.target);
    if (!recent) { if (u.guard && !busy && (!h || this.tick - h.at > 60)) { const g = u.guard; u.guard = null; if (Math.hypot(u.x - g.x, u.z - g.z) > 4) u.orders = [{ type: 'move', x: g.x, z: g.z, face: g.a, def: g.def, auto: 'return' }]; else u.def ??= g.def; } return; }
    if (u.hold || busy || this.settled(u) || u.calm > this.tick) return;
    const foe = h.remote ? null : this.byId.get(h.by), home = v => v.guard ??= { x: v.x, z: v.z, a: v.a, def: v.def || null };
    if (foe && this.visible(foe, u.team)) { let any = false; for (const v of this.units) { if (v.in || UNITS[v.type].fixed || v.team !== u.team || v.broken || v.hold || v.orders.length || this.settled(v) || v.w.some(s => s.target) || dist(v, u) > R.help || !this.canHurt(v, foe) || dist(v, foe) - this.standoff(v, foe)[1] > (UNITS[v.type].move === 'foot' ? this.odds(v, foe) > 1 ? 22 : 4 : 90)) continue; home(v); v.orders = [{ type: 'attack', target: foe.id, auto: 'attack' }]; v.path = null; if (v === u) any = true; } if (any) return; }
    if (this.stranded(u)) { if (foe && u.smoke) this.popSmoke(u.team, [u.id]); u.calm = this.tick + 80; return; }
    const D = UNITS[u.type], cost = this.map.cost[D.move], away = Math.hypot(u.x - h.x, u.z - h.z) > 1 ? Math.atan2(u.z - h.z, u.x - h.x) : u.id * 2.4; let best = null, bv = -1;
    for (const k of [0, .5, -.5, 1, -1, 1.5, -1.5]) for (const r of [1, .6]) { const x = u.x + Math.cos(away + k) * R.retreat * r, z = u.z + Math.sin(away + k) * R.retreat * r; if (Math.abs(x) > HALF - 8 || Math.abs(z) > HALF - 8) continue; const c = this.map.cell(x, z); if (!cost[c]) continue; const v = 1 - Math.abs(k) * .3 + r * .3 + (D.move === 'foot' && (this.map.trench[c] || this.map.forest[c] || this.map.urban[c]) ? 1 : D.move !== 'foot' && this.map.brush[c] ? .7 : 0) + (foe && !this.los(foe.x, foe.z, 3, x, z, 1.7) ? .8 : 0); if (v > bv) { bv = v; best = [x, z]; } }
    u.calm = this.tick + 80; if (!best) return; home(u); if (foe && u.smoke && u.hp < D.hp * .6) this.popSmoke(u.team, [u.id]);
    u.orders = [{ type: foe && D.move !== 'foot' && !alt(u) ? 'reverse' : 'move', x: best[0], z: best[1], face: foe ? away + Math.PI : null, auto: 'evade' }]; u.path = null; }

  // ---- field works -------------------------------------------------------
  // The nearest supply truck that could build here, and what stands in the way if anything does.
  site(team, k, x, z, a, own) { const W = WORKS[k], eve = this.prep != null && team === 0; if (eve) { if (z < this.line(x) + 4) return { why: 'Behind your own lines only' }; if (this.prep < W.cost) return { why: 'Out of materials' }; } const reach = eve ? [this] : this.units.filter(u => u.team === team && role(u) === 'truck' && u.hp > 0 && !u.broken && Math.hypot(u.x - x, u.z - z) < RULES.build.reach).sort((p, q) => q.supply - p.supply); if (!reach.length) return { why: 'Bring a supply truck closer' }; if (!eve && reach[0].supply < W.cost) return { why: 'The truck is out of material' };
    if (this.works.filter(w => w.team === team && !w.base).length >= RULES.build.max) return { why: 'No more positions can be built' }; const no = unfit(this.map, this.works, k, x, z, a); if (no) return { why: no };
    return { truck: reach[0] }; }
  build(team, k, x, z, a, owner = 0) { if (!Object.hasOwn(WORKS, k)) return false; const s = this.site(team, k, x, z, a), W = WORKS[k]; if (!s.truck) return false; const eve = s.truck === this; if (eve) this.prep -= W.cost; else s.truck.supply -= W.cost; this.works.push({ id: this.nextId++, k, x, z, a, team, owner, t: 0, ...(eve && { now: 1 }), ...(W.hp && { hp: W.hp }), ...(W.charges && { left: W.charges }) }); this.emit('dig', { x, z, k, team }); return true; }
  construct() { for (const w of this.works) { if (w.t >= 1) continue; const eve = this.prep != null; w.busy = eve || w.base && calm(this, w.team) || this.units.some(u => u.team === w.team && role(u) === 'truck' && !u.broken && Math.hypot(u.x - w.x, u.z - w.z) < RULES.build.reach + 6); if (!w.busy) continue; w.t = Math.min(1, w.t + (eve ? RULES.prep.quick : 1) / WORKS[w.k].time); if (w.t > .999) { w.t = 1; delete w.busy; this.map.works(this.works); this.emit('built', { id: w.id, k: w.k, x: w.x, z: w.z, team: w.team }); for (const u of this.units) if (UNITS[u.type].move !== 'foot') u.path = null; } } }
  raze() { for (const w of this.works) if (w.hp <= 0) { if (w.base) this.bases[w.team].lost.push({ k: w.k, x: w.x, z: w.z, a: w.a }); this.emit('razed', { k: w.k, x: w.x, z: w.z, team: w.team }); for (const u of this.units) if (u.def?.w === w.id) u.def = null; } this.works = this.works.filter(w => !(w.hp <= 0)); this.map.works(this.works); }

  // ---- harm --------------------------------------------------------------
  // Men below ground level, in a trench or a bunker.
  below(u) { return UNITS[u.type].move === 'foot' && !u.in && (!!this.map.trench[this.map.cell(u.x, u.z)] || this.settled(u) && (u.def?.k === 'trench' || u.def?.k === 'bunker')); }
  suppress(u, s, stay = false) { const foot = UNITS[u.type].move === 'foot'; u.sup = Math.min(100, u.sup + s * (foot ? 1 - this.cover(u) * RULES.nerve : .3));
    const left = u.hp / UNITS[u.type].hp, nerve = foot ? 96 - Math.max(0, .55 - left) * RULES.fight.shaken + (this.settled(u) ? 12 : 0) : 96; // the more they have lost, the less it takes
    if (u.sup >= Math.min(96, nerve) && !stay && !u.broken && !u.lead && !UNITS[u.type].fixed && left < .55) { u.broken = true; fallBack(this, u); this.emit('broken', { id: u.id, team: u.team, x: u.x, z: u.z }); }
    else if (u.broken && u.sup >= 96 && !stay && !u.orders.length && this.tick - u.fled > RULES.rally.again) fallBack(this, u); } // found again: on to other cover
  hurt(t, dmg, by) { if (t.hp <= 0) return; if (alt(t) && WEAPONS[this.byId.get(by)?.w[0]?.id]?.kind === 'small') dmg *= .5; t.hp -= dmg;
    if (t.hp <= 0) { t.hp = 0; const D = UNITS[t.type]; if (D.seats) for (const r of this.unload(t, true)) { r.hp = Math.max(1, r.hp * (D.role === 'tank' ? .7 : .5)); r.sup = 80; } /* whoever was aboard crawls out */ if (!D.fixed) { this.teams[t.team].losses++; this.teams[t.team].tickets -= D.cost / 40; } const k = this.byId.get(by); if (k && k.team !== t.team) { k.kills++; this.teams[k.team].kills++; }
      const end = this.ending(t, dmg); this.emit('death', { id: t.id, type: t.type, team: t.team, x: t.x, z: t.z, a: t.a, ta: t.ta, owner: t.owner, k: end }); if (UNITS[t.type].move !== 'foot' && !alt(t)) { this.wrecks.push({ id: t.id, type: t.type, x: t.x, z: t.z, a: t.a, ta: t.ta, k: end, r: UNITS[t.type].radius * .8 }); if (this.wrecks.length > 40) this.wrecks.shift(); } } }
  // What is left of a vehicle: 0 burnt out, 1 turret thrown off, 2 blown apart, 3 knocked out without burning.
  ending(t, dmg) { const D = UNITS[t.type]; if (D.move === 'foot' || D.alt) return 0; const big = dmg >= 15, q = this.rand(); if (this.rand() < (COOK[D.look] || 0) * (big ? 1 : .35)) return 1; return big ? (q < .16 ? 2 : q < .28 ? 3 : 0) : q < .4 ? 3 : 0; }
  // A hit that does not kill can still break something: tracks from the side, the engine from behind, the gun from in front.
  cripple(t, p, x, z, mine = false) { const D = UNITS[t.type]; if (D.move === 'foot' || D.fixed || D.alt || t.hp <= 0 || this.rand() >= p) return; const off = angDiff(t.a, Math.atan2(z - t.z, x - t.x)), far = Math.abs(off), r = this.rand(), gun = t.w.length > 1 && WEAPONS[t.w[0].id].turret;
    const bit = mine ? 1 : far > 2.3 ? (r < .7 ? 2 : 1) : far > .9 ? (r < .65 ? 1 : r < .85 || !gun ? 2 : 4) : r < .4 && gun ? 4 : 1; if (t.fault & bit) return; t.fault = (t.fault || 0) | bit; if (bit === 1) t.lost = off < 0 ? -1 : 1; t.fix = 0; this.emit('fault', { id: t.id, k: bit, team: t.team, owner: t.owner, x: t.x, z: t.z }); }
  stranded(u) { return !!(u.fault & 1) && UNITS[u.type].move === 'track'; }
  mend(u) { if (!u.fault || u.moving || u.sup > 30 || u.hit && this.tick - u.hit.at < 50) return; const F = FAULTS.find(f => u.fault & f.bit); u.fix = (u.fix || 0) + DT * (u.aid > this.tick ? 3 : 1) / F.time; if (u.fix >= 1) { u.fault &= ~F.bit; u.fix = 0; this.emit('mended', { id: u.id, k: F.bit, team: u.team, owner: u.owner, x: u.x, z: u.z }); } }
  strikePlate(t, w, from, by) { // a direct hit on a vehicle
    this.alarm(t, by, t.x, t.z);
    const plate = w.top ? UNITS[t.type].armour[1] : this.plate(t, from.x, from.z), roll = w.pen * lerp(.85, 1.15, this.rand());
    const a = Math.atan2(from.z - t.z, from.x - t.x), top = w.top ? 1 : 0;
    if (roll >= plate) { const dmg = w.dmg * lerp(.8, 1.2, this.rand()); this.emit('hit', { x: t.x, z: t.z, big: w.dmg > 30, id: t.id, a, top, k: from.w }); this.hurt(t, dmg, by); if (dmg > 1) this.cripple(t, Math.min(.5, dmg / UNITS[t.type].hp), from.x, from.z); }
    else { this.hurt(t, w.dmg * .02, by); this.emit('bounce', { x: t.x, z: t.z, id: t.id, a, top }); if (w.pen > 200) this.cripple(t, .12, from.x, from.z); } this.suppress(t, w.sup); }
  blast(x, z, he, pen, sup, by, spare = -1, grip = .8, shell = false, k, n) { // k: what went off, n: the army it came from
    for (const t of this.units) { if (t.hp <= 0 || t.in || t.team === spare || alt(t)) continue; const d = Math.hypot(t.x - x, t.z - z), R = he.radius + 3; if (d > R * 1.8) continue; const low = shell && this.below(t); /* nobody climbs out into falling shells */
      this.suppress(t, sup * (1 - d / (R * 1.8)), low); this.alarm(t, by, x, z); if (d > R) continue; const f = 1 - .75 * d / R;
      if (low) { const B = RULES.dugIn; this.hurt(t, Math.min(he.dmg * f * (1 - this.cover(t) * grip) * (d > B.near ? B.splash : 1), Math.max(0, t.hp - UNITS[t.type].hp * B.last)), by); }
      else if (UNITS[t.type].move === 'foot') this.hurt(t, he.dmg * f * (1 - this.cover(t) * grip), by);
      else this.hurt(t, he.dmg * f * this.penChance(pen, UNITS[t.type].armour[2]) * (this.banked(t, x, z) ? .5 : 1), by), d < 5 && he.dmg > 20 && this.cripple(t, .16, x, z); }
    for (const w of this.works) if (w.hp != null) { const d = Math.hypot(w.x - x, w.z - z) - 3; if (d < he.radius) w.hp -= he.dmg * (1 - .7 * Math.max(0, d) / he.radius); } if (this.works.some(w => w.hp <= 0)) this.raze();
    this.emit('boom', { x, z, r: he.radius, k, n }); this.mark(x, z, he.radius);
  }
  // Remembers what a shell has done to the houses and woods.
  mark(x, z, r) { if (wound(this.map, this.scars, x, z, r)) { this.map.harm(this.scars); this.map.works(this.works); } }
  // Mines go off once under each unit that strays in. Wire holds up men, and vehicles roll it flat.
  snares() { let gone = false; for (const w of this.works) { if (w.t < 1 || w.k !== 'mines' && w.k !== 'wire') continue; const W = WORKS[w.k], c = Math.cos(w.a), s = Math.sin(w.a); for (const u of this.units) { if (alt(u) || u.in || u.hp <= 0 || u.team === w.team && w.k === 'mines') continue; const dx = u.x - w.x, dz = u.z - w.z; if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue; const foot = UNITS[u.type].move === 'foot'; if (Math.abs(dx * c + dz * s) > W.d / 2 + 1 || Math.abs(dz * c - dx * s) > W.w / 2 + 1) continue;
      if (w.k === 'wire') { if (foot) u.held = this.tick + 6; else if (u.moving) { w.hp = 0; gone = true; } continue; }
      if (!u.moving || u.mine === w.id || !(w.left > 0)) continue; u.mine = w.id; w.left--; u.speed = 0; this.hurt(u, UNITS[u.type].hp * (foot ? .38 : UNITS[u.type].armour[0] > 60 ? .42 : .6), 0); if (!foot) this.cripple(u, 1, u.x + Math.cos(u.a + 1.5 * (u.id % 2 ? 1 : -1)), u.z + Math.sin(u.a + 1.5 * (u.id % 2 ? 1 : -1)), true); this.suppress(u, 60); this.emit('boom', { x: u.x, z: u.z, r: 4.5, k: 'mine' }); this.mark(u.x, u.z, 4.5); if (!w.left) { w.hp = 0; gone = true; } } } if (gone) this.raze(); }
  fire(u, s, w, t, d) {
    if (UNITS[t.type].seats && w.kind !== 'indirect') { const g = this.riders(t); if (g.length) { t.hit = { at: this.tick, by: u.id, remote: w.kind === 'drone', x: u.x, z: u.z }; this.unload(t, true); } } // shot at: everybody out
    s.ammo--; s.cd = w.reload * lerp(.88, 1.12, this.rand()) * (1 + u.sup / 160) * (w.kind === 'small' && UNITS[u.type].men ? rhythm(this, u) : 1); u.fired = this.tick;
    const quiet = this.concealed(u) ? RULES.hide.shock : 1, foot = UNITS[t.type].move === 'foot', hit = this.rand() < this.chance(w, u, t, d);
    if (w.kind === 'small') { const G = RULES.fight, side = flanked(t, u.x, u.z), men = foot && UNITS[u.type].men; if (side) { if (this.tick - (t.side ?? -999) > 120) this.emit('flanked', { id: t.id, s: angDiff(t.front, Math.atan2(u.z - t.z, u.x - t.x)) > 0 ? 1 : -1 }); t.side = this.tick; } if (hit) { if (foot) this.alarm(t, u.id, t.x, t.z); if (foot) this.hurt(t, w.dmg * (role(u) === 'at' ? .5 : UNITS[u.type].men ? s.id === 'mg' ? 1 : .4 + .6 * u.hp / UNITS[u.type].hp : 1) * (men ? G.kill : 1) * (1 - this.cover(t) * (d < RULES.drill.close ? RULES.drill.inside : 1) * (side ? G.open : 1)), u.id); else this.strikePlate(t, w, u, u.id); }
      if (foot) this.suppress(t, w.sup * quiet * (hit ? 1 : .55) * (side ? G.shock : 1) * (1 - t.sup / G.numb)); this.emit('shot', { k: 'small', id: u.id, to: t.id, hit, w: s.id }); return; }
    const miss = hit ? 0 : 4 + 7 * this.rand(), ang = this.rand() * 6.283, sc = w.scatter ? w.scatter * Math.sqrt(this.rand()) * (.5 + .5 * d / w.range) : miss;
    const shot = { id: this.nextId++, w: s.id, by: u.id, team: u.team, to: t.id, hit, x: u.x, z: u.z, tx: t.x + Math.cos(ang) * sc, tz: t.z + Math.sin(ang) * sc, t: 0, T: Math.max(.1, d / w.speed) };
    this.shots.push(shot); this.emit('shot', { k: w.kind, id: u.id, to: t.id, hit, w: s.id, sid: shot.id });
  }
  impact(s) { const w = WEAPONS[s.w], n = UNITS[this.byId.get(s.by)?.type]?.nation || this.nations[s.team], t = this.byId.get(s.to), alive = t && t.hp > 0 && !t.in;
    if (w.kind === 'indirect') return this.blast(s.tx, s.tz, w.he, w.pen, w.sup, s.by, -1, .8, true, s.w, n);
    if (w.kind === 'grenade') return this.blast(s.tx, s.tz, w.he, w.pen, w.sup, s.by, s.team, .3, false, s.w, n);
    if (w.kind === 'drone' && alive && s.hit && this.concealed(t) && this.rand() < .5) { s.hit = false; s.tx += 9 * (this.rand() - .5) + 5; s.tz += 9 * (this.rand() - .5) + 5; } // lost sight of them under the trees
    const foot = alive && UNITS[t.type].move === 'foot';
    if (foot && w.he) return this.blast(s.hit ? t.x : s.tx, s.hit ? t.z : s.tz, w.he, 5, w.sup, s.by, s.team, .8, false, s.w, n);
    if (s.hit && alive) { if (foot) { this.alarm(t, s.by, s.tx, s.tz); this.hurt(t, w.dmg * .8 * (1 - this.cover(t)), s.by); this.suppress(t, w.sup); this.emit('puff', { x: t.x, z: t.z }); } else this.strikePlate(t, w, s, s.by); }
    else if (s.free) this.blast(s.tx, s.tz, w.he || { dmg: 14, radius: 4 }, 5, w.sup, s.by, s.team, .8, false, s.w, n); // a player's rocket goes off wherever it lands
    else { if (alive) this.suppress(t, w.sup * .4); this.emit('puff', { x: s.tx, z: s.tz }); } }

  // ---- movement ----------------------------------------------------------
  // Infantry clear the road for friendly vehicles, then walk back to where they were.
  giveWay() { const G = RULES.giveWay, foot = this.units.filter(u => UNITS[u.type].move === 'foot' && !u.in); for (const u of this.units) u.slow = 1; if (!foot.length) return;
    for (const v of this.units) { const D = UNITS[v.type]; if (D.move === 'foot' || alt(v) || v.speed < 1) continue;
      const back = v.orders[0]?.type === 'reverse' ? Math.PI : 0, cx = Math.cos(v.a + back), cz = Math.sin(v.a + back), look = G.ahead + v.speed * G.seconds;
      for (const f of foot) { if (f.team !== v.team || f.orders[0]?.target === v.id) continue; const dx = f.x - v.x, dz = f.z - v.z, along = dx * cx + dz * cz, lat = dz * cx - dx * cz; if (along < -6 || along > look || Math.abs(lat) > G.side) continue;
        if (!f.orders.length && !f.post) f.post = [f.x, f.z, f.a];
        const cost = this.map.cost.foot, open = s => [3, 6].every(k => cost[this.map.cell(f.x - cz * s * k, f.z + cx * s * k)] > 0);
        let s = f.give > this.tick ? f.side : Math.abs(lat) > 1 ? Math.sign(lat) : f.id % 2 ? 1 : -1; if (!open(s) && open(-s) && Math.abs(lat) < 4) s = -s;
        f.side = s; f.give = this.tick + 3; f.clear = this.tick + G.wait / DT; f.gx = -cz * s; f.gz = cx * s;
        if (along > 0 && along < 13 && Math.abs(lat) < 4.2) v.slow = Math.min(v.slow, .4); } }
    for (const f of foot) if (f.post && !(f.clear > this.tick)) { if (!f.orders.length && !f.broken) f.orders = [{ type: 'move', x: f.post[0], z: f.post[1], face: f.post[2], auto: 'return' }]; f.post = null; } }
  settled(u) { return !!u.def && !u.orders.length && !u.moving; }
  finishOrder(u) { const o = u.orders.shift(); if (o?.def) u.def = o.def; u.path = null; u.stuck = 0; if (o?.type === 'assault') clearOn(this, u, o); }
  drive(u) { if (u.lead && first.follow(this, u, DT)) return;
    const D = UNITS[u.type], cost = this.map.cost[D.move], foot = D.move === 'foot', o = u.orders[0]; let gx, gz, go = false, reverse = false, rush = false; if (u.leap && o?.type !== 'amove') stopLeap(u);
    if (o) {
      if (o.type === 'attack') { const t = this.byId.get(o.target);
        if (!t || t.hp <= 0 || !this.visible(t, u.team)) { this.finishOrder(u); }
        else { const S = this.standoff(u, t), d = dist(u, t), aimed = u.w.some(s => s.target === t.id); if (!S) this.finishOrder(u); // nothing that can hit it
          else if (d < S[0] * 1.06 && WEAPONS[u.w[0].id].min > 40) { const k = S[0] * 1.25 / d; gx = clamp(t.x + (u.x - t.x) * k, -HALF + 8, HALF - 8); gz = clamp(t.z + (u.z - t.z) * k, -HALF + 8, HALF - 8); go = true; if (!u.path || Math.hypot(gx - o.lx, gz - o.lz) > 15) { u.path = null; o.lx = gx; o.lz = gz; } } // too close for this weapon
          else if (d > S[0] && (!aimed || d > S[1])) { go = true; if (!u.path || Math.hypot(t.x - o.lx, t.z - o.lz) > 15) { o.lx = t.x; o.lz = t.z; u.path = null; } gx = t.x; gz = t.z; } else u.path = null; } }
      else if (o.type === 'mount') { const v = this.byId.get(o.target), d = v ? dist(u, v) : 999; if (!v || v.hp <= 0 || d > 220 || this.room(v) < D.men) this.finishOrder(u); else if (d < UNITS[v.type].radius + 4.5) { this.finishOrder(u); this.board(u, v); return; } else { go = true; gx = v.x; gz = v.z; if (!u.path || Math.hypot(v.x - o.lx, v.z - o.lz) > 6) { o.lx = v.x; o.lz = v.z; u.path = null; } } }
      else { gx = o.x; gz = o.z; go = true; reverse = o.type === 'reverse' && !foot;
        if (o.type === 'amove' && squad(u)) { const p = u.path?.[u.pi]; if (press(this, u, o, p && Math.hypot(p[0] - u.x, p[1] - u.z) > 4 ? Math.atan2(p[1] - u.z, p[0] - u.x) : undefined)) go = false; else if (u.leap) { go = false; rush = true; u.path = null; } }
        else if (o.type === 'amove') { const main = u.w.some((s, i) => s.target && (i === 0 || WEAPONS[s.id].antiArmour || foot)); if (main) u.halt = 12; if (u.halt > 0) { u.halt--; go = false; } } }
    }
    if (this.stranded(u)) go = false; let want = 0, dir = null; // a tank without its track goes nowhere, but keeps its orders
    if (rush) { dir = Math.atan2(u.leapTo[1] - u.z, u.leapTo[0] - u.x); want = D.speed * RULES.fight.sprint / 2; }
    if (go) {
      if (!u.path) { if (this.budget <= 0) go = false; else { this.budget--; u.path = findPath(cost, u.x, u.z, gx, gz); u.pi = 0; } }
      if (go) { let p = u.path[u.pi], last = u.pi === u.path.length - 1, d = Math.hypot(p[0] - u.x, p[1] - u.z);
        if (d < (last ? 1.8 : foot ? 2.5 : 5)) { if (last) { if (o.type !== 'attack' && o.type !== 'mount') { if (o.face != null && Math.abs(angDiff(u.a, o.face)) > .1) dir = { face: o.face }; else this.finishOrder(u); } else u.path = null; } else { u.pi++; p = u.path[u.pi]; } }
        if (u.path && !dir) { dir = Math.atan2(p[1] - u.z, p[0] - u.x); if (reverse) dir += Math.PI;
          const k = this.map.cell(u.x, u.z), sl = (this.map.surface(u.x + Math.cos(u.a) * 3, u.z + Math.sin(u.a) * 3) - this.map.surface(u.x, u.z)) / 3;
          want = alt(u) ? D.speed : D.speed * (this.map.road[k] ? (D.move === 'wheel' ? 1.35 : 1.15) : D.move === 'wheel' ? .75 : 1) * (this.map.forest[k] ? .7 : 1) * clamp(1 - sl * 1.3, .5, 1.1) * (reverse ? .55 : 1);
          if (foot) want *= u.broken ? 1.2 : o.type === 'assault' ? (u.sup > 75 ? .7 : 1.2) : u.sup > 50 && o.auto !== 'evade' && o.auto !== 'cover' ? .35 : o.auto === 'evade' ? 1.15 : 1; if (last && !foot) want = Math.min(want, 2 + d); } }
    }
    want *= (u.slow ?? 1) * (u.held > this.tick ? .28 : 1) * (u.fault & 1 ? .45 : 1) * (u.fault & 2 ? .4 : 1); if (foot && u.down > this.tick && !u.broken && o?.auto !== 'evade') want = 0;
    if (foot && u.give > this.tick) { // hurry sideways, still drifting along any route we were on
      const wx = dir != null && dir.face == null && want ? Math.cos(dir) * .5 : 0, wz = dir != null && dir.face == null && want ? Math.sin(dir) * .5 : 0; dir = Math.atan2(u.gz + wz, u.gx + wx); want = D.speed * 1.25; }
    if (dir?.face != null) dir = dir.face;
    else if (dir == null && !foot) { const t = this.byId.get(u.w[0]?.target); if (t && D.armour[0] > 60 && !u.hold) dir = Math.atan2(t.z - u.z, t.x - u.x); } // show the thick plate
    else if (dir == null && foot && u.watch && this.shots.some(s => s.id === u.watch)) { const s = this.shots.find(s => s.id === u.watch), k = s.t / s.T; dir = Math.atan2(lerp(s.z, s.tz, k) - u.z, lerp(s.x, s.tx, k) - u.x); }
    else if (dir == null && foot) { const t = this.byId.get(u.w.find(s => s.target)?.target); if (t) dir = Math.atan2(t.z - u.z, t.x - u.x); }
    if (dir != null && !this.stranded(u)) { const e = angDiff(u.a, dir), step = (foot ? 7 : D.turn) * DT; u.a += clamp(e, -step, step); if (!foot) want *= Math.max(0, Math.cos(clamp(e * 1.6, -1.57, 1.57))); }
    const acc = foot ? 30 : 9; u.speed += clamp(want - u.speed, -acc * 1.8 * DT, acc * DT); u.moving = u.speed > .4;
    if (u.speed > .01) { const m = foot && dir != null ? dir : u.a + (reverse ? Math.PI : 0); this.shift(u, Math.cos(m) * u.speed * DT, Math.sin(m) * u.speed * DT, cost); }
    if (go && u.path) { if (Math.hypot(u.x - u.px, u.z - u.pz) < Math.max(.04, want * DT * .25) && want > 0 || want === 0 && u.stuck > 30) u.stuck++; else u.stuck = Math.max(0, u.stuck - 1);
      if (u.stuck > 15 && Math.hypot(gx - u.x, gz - u.z) < 14 && o.type !== 'attack') this.finishOrder(u); else if (u.stuck > 35) { u.path = null; u.stuck = 0; } }
    // Turret follows its target, otherwise returns to the front.
    const t = u.w.length ? this.byId.get(u.w[0].target) : null, aim = t ? Math.atan2(t.z - u.z, t.x - u.x) : u.a, slew = 1.9 * DT; u.ta += clamp(angDiff(u.ta, aim), -slew, slew);
  }
  shift(u, dx, dz, cost) { if (u.type && UNITS[u.type].fixed) return; const ok = (x, z) => Math.abs(x) < HALF - 4 && Math.abs(z) < HALF - 4 && cost[this.map.cell(x, z)] > 0;
    if (ok(u.x + dx, u.z + dz) || !ok(u.x, u.z)) { u.x += dx; u.z += dz; } else if (ok(u.x + dx, u.z)) u.x += dx; else if (ok(u.x, u.z + dz)) u.z += dz; }
  separate() { const U = this.units.filter(u => !u.in);
    for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) { const a = U[i], b = U[j]; if (!alt(a) !== !alt(b)) continue; const r = UNITS[a.type].radius + UNITS[b.type].radius, dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      const d = Math.hypot(dx, dz) || .01; if (d >= r) continue; const push = (r - d) * .22, nx = dx / d, nz = dz / d, sx = -nz * .35, sz = nx * .35, fa = UNITS[a.type].move === 'foot', fb = UNITS[b.type].move === 'foot', wa = fa !== fb ? (fa ? 1 : 0) : a.moving === b.moving ? .5 : a.moving ? .3 : .7;
      this.shift(a, -(nx + sx) * push * wa, -(nz + sz) * push * wa, this.map.cost[UNITS[a.type].move]); this.shift(b, (nx + sx) * push * (1 - wa), (nz + sz) * push * (1 - wa), this.map.cost[UNITS[b.type].move]); } }

  // Burnt-out hulls stay where they died. Men walk round them, vehicles squeeze past and shove them aside.
  skirt() { for (const w of this.wrecks) for (const u of this.units) { if (alt(u) || u.in) continue; const foot = role(u) && UNITS[u.type].move === 'foot', r = foot ? w.r + .6 : w.r + UNITS[u.type].radius * .7, dx = u.x - w.x, dz = u.z - w.z; if (Math.abs(dx) > r || Math.abs(dz) > r) continue; const d = Math.hypot(dx, dz) || .01; if (d >= r) continue; const p = (r - d) * .2, nx = dx / d, nz = dz / d; this.shift(u, (nx - nz * .8) * p, (nz + nx * .8) * p, this.map.cost[UNITS[u.type].move]); if (!foot && u.moving) this.shift(w, -nx * p * .6, -nz * p * .6, this.map.cost.track); } }

  // ---- one tenth of a second ----------------------------------------------
  step() {
    if (this.winner != null) return; this.hold(); this.tick++; this.dark = darkness(this.hour); this.budget = 6; if (this.prep != null) return this.muster(); this.giveWay(); if (this.tick % 3 === 0) this.snares(); if (this.tick % 2 === 0) takeCover(this);
    for (const u of this.units) { u.px = u.x; u.pz = u.z; u.pa = u.a; u.pta = u.ta; if (!u.in && (this.tick + u.id) % 5 === 0) { this.senseAndTarget(u); if (!u.lead) { toCover(this, u); this.react(u); } } }
    for (const u of this.units) {
      if (u.in) { u.sup = Math.max(0, u.sup - 6 * DT); continue; } this.drive(u); this.mend(u); this.tellTale(u); if (UNITS[u.type].move === 'foot') u.dug = u.moving ? 0 : Math.min(1, u.dug + DT / RULES.digTime); u.sup = Math.max(0, u.sup - ((this.tick - u.fired > 40 && !u.moving || u.broken && !u.orders.length ? 6 : 4) + (UNITS[u.type].move === 'foot' ? u.sup * RULES.fight.steady : 0)) * DT); face(u, DT); if (u.broken || u.mend) regroup(this, u, DT);
      for (const s of u.w) { const w = WEAPONS[s.id]; s.cd -= DT; if (first.alone(u) || u.down > this.tick && UNITS[u.type].move === 'foot' || u.fault & 4 && s === u.w[0]) continue; if (s.cd > 0 || !s.target || !s.ammo || u.hp <= 0) continue; const t = this.byId.get(s.target); if (!t || t.hp <= 0 || t.in) { s.target = 0; continue; }
        if (w.still && u.moving) continue; const d = dist(u, t); if (d > w.range || d < (w.min || 0)) continue; if (w.turret && Math.abs(angDiff(u.ta, Math.atan2(t.z - u.z, t.x - u.x))) > .1) continue; this.fire(u, s, w, t, d); }
    }
    this.separate(); this.skirt(); for (const u of this.units) if (u.in) { const v = this.byId.get(u.in); if (!v || v.hp <= 0) { u.in = 0; continue; } Object.assign(u, { x: v.x, z: v.z, px: v.px, pz: v.pz, a: v.a, pa: v.pa, moving: false }); }
    flak(this); for (const s of this.shots) { s.t += DT; const t = this.byId.get(s.to); if (s.hit && t && t.hp > 0) { s.tx = t.x; s.tz = t.z; } if (s.t >= s.T) { s.done = true; this.impact(s); } }
    this.shots = this.shots.filter(s => !s.done); this.smokes = this.smokes.filter(s => s.until > this.tick); if (this.flares.length) this.flares = this.flares.filter(s => s.until > this.tick);
    for (const q of this.strikes) { while (q.left > 0 && this.tick >= q.at) this.shell(q); for (const [x, z, at] of q.fall) if (at <= this.tick) this.burst(q, x, z); q.fall = q.fall.filter(f => f[2] > this.tick); }
    this.strikes = this.strikes.filter(q => q.left > 0 || q.fall.length);
    if (this.units.some(u => u.hp <= 0)) { this.units = this.units.filter(u => u.hp > 0); this.index(); }
    if (this.tick % 10 === 0) this.second();
  }
  // Before the invasion: your side digs in at speed, the enemy waits, and nobody fires.
  muster() { this.budget = 12; for (const u of this.units) { u.px = u.x; u.pz = u.z; u.pa = u.a; u.pta = u.ta; } for (const u of this.units) if (u.team === 0 && !u.in) for (let i = 0; i < RULES.prep.quick && u.hp > 0 && !u.in; i++) this.drive(u); this.separate(); for (const u of this.units) if (u.in) { const v = this.byId.get(u.in); if (!v) { u.in = 0; continue; } Object.assign(u, { x: v.x, z: v.z, px: v.px, pz: v.pz, a: v.a, pa: v.pa, moving: false }); } if (this.tick % 10 === 0) { this.arrivals(); this.resupply(); this.construct(); } }
  // Ground changes hands where one side's fighting troops outweigh the other's. This is the front line.
  advance() { const push = new Float32Array(LAND_N ** 2);
    for (const u of this.units) { if (!u.w.length || alt(u) || u.in || u.broken) continue; const s = u.team ? -1 : 1, R = 52, i0 = (u.x + HALF) / LAND_CELL - .5, j0 = (u.z + HALF) / LAND_CELL - .5, r = R / LAND_CELL;
      for (let j = Math.max(0, Math.ceil(j0 - r)); j <= Math.min(LAND_N - 1, j0 + r); j++) for (let i = Math.max(0, Math.ceil(i0 - r)); i <= Math.min(LAND_N - 1, i0 + r); i++) { const d = Math.hypot(i - i0, j - j0) / r; if (d < 1) push[j * LAND_N + i] += s * (1.15 - d) * (.4 + .6 * u.hp / UNITS[u.type].hp); } }
    for (let k = 0; k < push.length; k++) if (Math.abs(push[k]) > .12) this.land[k] = Math.round(clamp(this.land[k] + clamp(push[k], -1, 1) * .16, -1, 1) * 1e3) / 1e3; }
  share(t) { let n = 0; for (const v of this.land) n += v > 0; n /= this.land.length; return t ? 1 - n : n; }
  second() { this.advance(); takeOver(this);
    for (const o of this.objectives) { const n = [0, 0]; for (const u of this.units) if (u.w.length && !alt(u) && !u.in && !u.broken && Math.hypot(u.x - o.x, u.z - o.z) < o.r) n[u.team]++;
      o.contested = n[0] > 0 && n[1] > 0; if (o.contested || !(n[0] + n[1])) continue; const t = n[0] ? 0 : 1, s = t ? -1 : 1;
      o.prog = clamp(o.prog + s * 5 * Math.min(4, n[t] + 1), -100, 100); if (o.owner === 1 - t && o.prog * s >= 0) { o.owner = -1; this.emit('lost', { id: o.id, team: 1 - t }); }
      if (o.owner !== t && o.prog * s >= 100) { o.owner = t; this.emit('captured', { id: o.id, team: t }); } }
    const held = [0, 1].map(t => this.objectives.filter(o => o.owner === t).length);
    this.teams.forEach((T, t) => { if (t || !this.players.length) T.points += this.income(t); else for (const p of this.players) if (!p.gone) { p.points += this.income(0); cool(p); } cool(T); T.tickets -= Math.max(0, held[1 - t] - held[t]) * RULES.bleed + Math.max(0, .47 - this.share(t)) * RULES.landBleed;
  });
    this.arrivals(); this.resupply(); this.construct(); siege(this); for (const T of this.teams) T.tickets = Math.max(0, T.tickets); if (this.attacker !== 1 || this.winner != null) return;
    // An enemy invasion can also burn itself out. Your own side only ever loses with its base.
    const E = this.teams[1]; E.tickets = Math.max(0, E.tickets - this.grind); if (E.tickets <= 0) { this.winner = 0; this.emit('end', { winner: 0 }); }
  }
  arrivals() {
    this.teams.forEach((T, t) => { for (const q of T.queue) if (q.at <= this.tick || this.prep != null && q.at - this.tick < 40) { q.done = true; const s = t ? -1 : 1, u = this.spawn(q.type, t, BASES[t].x + (this.rand() - .5) * 30, BASES[t].z + 19 * s, q.owner ?? 0); u.orders = [{ type: 'move', x: BASES[t].x + (this.rand() - .5) * 70, z: BASES[t].z - (15 + this.rand() * 18) * s, face: null }]; this.emit('arrived', { id: u.id, team: t, type: q.type }); }
      T.queue = T.queue.filter(q => !q.done); }); }
  income(t) { return (RULES.baseIncome + RULES.landIncome * this.share(t) + RULES.objIncome * this.objectives.filter(o => o.owner === t).length) * (this.aid?.[t] ?? 1) * (t ? DIFFICULTY[this.difficulty] * this.crewScale : this.crew > 1 ? RULES.coop.income : 1); }
  // The zone a unit can recover in: held by its side, with no enemy inside.
  haven(u) { return this.objectives.find(o => o.owner === u.team && !o.contested && dist(o, u) < o.r) || null; }
  resupply() {
    for (const u of this.units) { const D = UNITS[u.type], home = dist(u, BASES[u.team]) < RULES.baseRadius; if (this.tick - u.fired < (home ? 15 : 30)) continue; const boost = home ? RULES.homeRate : 1;
      if (D.supply) { if (home) { u.supply = Math.min(D.supply, u.supply + 40); u.hp = Math.min(D.hp, u.hp + 3); } continue; }
      const src = home ? null : this.units.find(t => role(t) === 'truck' && t.team === u.team && t.supply > 0 && !t.moving && dist(t, u) < RULES.supplyRadius), slow = home || src ? 1 : alt(u) || !this.haven(u) ? 0 : RULES.zoneSupply; if (!slow || this.tick % (10 * slow)) continue; const mark = this.tick + 10 * (slow - 1); let used = 0; if (u.fault) { u.aid = this.tick + 10 * slow + 2; used += 2; }
      for (const s of u.w) { const max = WEAPONS[s.id].ammo; if (s.ammo < max) { const n = Math.min(max - s.ammo, Math.max(1, Math.round(max * .08 * boost))); if (max > 10 || this.tick % (40 * slow / (home ? 2 : 1)) === 0) { s.ammo += n; if (D.move !== 'foot') u.rearm = mark; used += n / max * 60; } } }
      if (u.hp < D.hp && u.sup < (home ? 45 : 20)) { const n = Math.min(D.hp - u.hp, D.hp * (D.move === 'foot' ? .022 : .04) * boost); u.hp += n; used += n / D.hp * 90; u.repair = mark; } if (u.smoke < (D.smoke || 0) && this.tick % (200 * slow) === 0) { u.smoke++; used += 5; }
      if (src) src.supply = Math.max(0, src.supply - used); }
  }
  // What a side can see, as an 80x80 grid. Used only for drawing the fog.
  fog(team, out) { out.fill(0); this.dark = darkness(this.hour); const m = this.map, R = 112;
    for (const u of this.units) { if (u.team !== team || u.in) continue; const near = this.sight(u), V = this.flares.length && this.dark ? UNITS[u.type].vision : near, y0 = m.surface(u.x, u.z) + this.eye(u);
      for (let r = 0; r < R; r++) { const a = r / R * 6.2832, c = Math.cos(a), s = Math.sin(a); let top = -9, wood = 0;
        for (let d = 3; d < V; d += 6) { const x = u.x + c * d, z = u.z + s * d; if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) break; const k = m.cell(x, z), g = m.ground(x, z), sl = (g + 1.7 - y0) / d;
          if (sl >= top - .012) { if (d < near || this.glow(x, z) > .3) out[((z + HALF) / FOG_CELL | 0) * FOG_N + ((x + HALF) / FOG_CELL | 0)] = 255; } else if (wood > 11) break;
          top = Math.max(top, (g - y0) / d); if (m.forest[k] && (wood += 6) > 11) top = Math.max(top, (g + 9 - y0) / d); if (m.built[k]) top = Math.max(top, (g + m.built[k] - y0) / d); } } }
    return out; }
}
