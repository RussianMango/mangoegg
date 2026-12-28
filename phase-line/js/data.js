// All balance numbers live here. Distances are metres, times are seconds,
// armour and penetration are mm of steel equivalent.
import { NATIONS } from './nations.js';
export const WEAPONS = {
  rifle:   { name: 'Rifles',        kind: 'small',   range: 95,  reload: 0.9, acc: 0.64, dmg: 4,   pen: 8,   sup: 6,  ammo: 160 },
  mg:      { name: 'Machine gunner', kind: 'small',  range: 105, reload: 0.9, acc: 0.62, dmg: 3.3, pen: 9,   sup: 11, ammo: 200 },
  // The squad's rocket gunner. The last `keep` rounds are saved for armour, the rest may go at infantry too.
  law:     { name: 'Rocket launcher', kind: 'rocket', range: 80, reload: 8,   acc: 0.62, dmg: 44,  pen: 330, sup: 16, ammo: 6, speed: 85, still: true, antiArmour: true, keep: 3, he: { dmg: 12, radius: 5 } },
  atgm:    { name: 'Guided missile',kind: 'missile', range: 235, min: 30, reload: 11, acc: 0.86, dmg: 68, pen: 620, sup: 18, ammo: 6, speed: 75, still: true, antiArmour: true },
  coax:    { name: 'Machine gun',   kind: 'small',   range: 105, reload: 0.7, acc: 0.55, dmg: 3.6, pen: 9,   sup: 8,  ammo: 300 },
  ac25:    { name: '25 mm cannon',  kind: 'cannon',  range: 140, aa: true, reload: 1.1, acc: 0.62, dmg: 9,   pen: 48,  sup: 9,  ammo: 90, speed: 260, turret: true },
  ac30:    { name: '30 mm cannon',  kind: 'cannon',  range: 155, aa: true, reload: 1.0, acc: 0.64, dmg: 11,  pen: 66,  sup: 11, ammo: 110, speed: 260, turret: true },
  gun120:  { name: '120 mm gun',    kind: 'cannon',  range: 190, reload: 5.5, acc: 0.86, dmg: 48,  pen: 480, sup: 24, ammo: 28, speed: 300, turret: true, big: true, he: { dmg: 26, radius: 8 } },
  hellfire:{ name: 'Air-to-ground missile', kind: 'missile', range: 215, min: 25, reload: 8, acc: 0.86, dmg: 62, pen: 560, sup: 18, ammo: 8, speed: 95, antiArmour: true },
  fpv:     { name: 'Attack drones', kind: 'drone',   range: 270, min: 25, reload: 15, acc: 0.8, dmg: 44, pen: 270, sup: 24, ammo: 6, speed: 30, still: true, top: true, he: { dmg: 30, radius: 6 } },
  chain30: { name: '30 mm chain gun', kind: 'cannon', range: 145, reload: 0.9, acc: 0.55, dmg: 9, pen: 40, sup: 11, ammo: 120, speed: 260 },
  aa35:    { name: 'Twin 35 mm',    kind: 'cannon',  range: 235, reload: 0.7, acc: 0.6, dmg: 7,  pen: 42, sup: 10, ammo: 160, speed: 330, turret: true, aa: true },
  hmg:     { name: 'Heavy machine gun', kind: 'cannon', range: 130, reload: 0.8, acc: 0.6, dmg: 6.5, pen: 26, sup: 10, ammo: 120, speed: 280, turret: true, aa: true },
  gau21:   { name: 'Heavy machine gun', kind: 'cannon', range: 140, reload: 0.6, acc: 0.6, dmg: 8, pen: 30, sup: 13, ammo: 200, speed: 280 },
  tow:     { name: 'Vehicle missile', kind: 'missile', range: 200, min: 30, reload: 14, acc: 0.82, dmg: 60, pen: 560, sup: 16, ammo: 2, speed: 75, still: true, antiArmour: true },
  refleks: { name: 'Gun-launched missile', kind: 'missile', range: 225, min: 70, reload: 20, acc: 0.8, dmg: 52, pen: 580, sup: 18, ammo: 3, speed: 95, turret: true, antiArmour: true },
  gun100:  { name: '100 mm gun',    kind: 'cannon',  range: 150, reload: 9, acc: 0.72, dmg: 20, pen: 60, sup: 20, ammo: 14, speed: 180, turret: true, big: true, he: { dmg: 24, radius: 8 } },
  gun125:  { name: '125 mm gun',    kind: 'cannon',  range: 190, reload: 5.6, acc: 0.84, dmg: 48, pen: 475, sup: 24, ammo: 27, speed: 300, turret: true, big: true, he: { dmg: 27, radius: 8.5 } },
  aa30:    { name: '30 mm cannon',  kind: 'cannon',  range: 200, reload: 0.75, acc: 0.6, dmg: 7, pen: 44, sup: 10, ammo: 160, speed: 330, turret: true, aa: true },
  aa23:    { name: 'Quad 23 mm',    kind: 'cannon',  range: 185, reload: 0.5, acc: 0.52, dmg: 6, pen: 30, sup: 12, ammo: 220, speed: 330, turret: true, aa: true },
  stinger: { name: 'Anti-air missile', kind: 'missile', range: 250, reload: 11, acc: 0.72, dmg: 30, pen: 60, sup: 20, ammo: 4, speed: 130, aa: true, airOnly: true },
  rbs70:   { name: 'Anti-air missile', kind: 'missile', range: 270, reload: 6.5, acc: 0.82, dmg: 34, pen: 60, sup: 20, ammo: 10, speed: 130, aa: true, airOnly: true, still: true },
  mortar:  { name: '120 mm mortar', kind: 'indirect',range: 330, min: 60, reload: 5, acc: 1, dmg: 0, pen: 30, sup: 26, ammo: 30, speed: 65, still: true, scatter: 13, he: { dmg: 24, radius: 10 } },
  // Thrown at men behind cover only. Cover is worth little once one lands in the trench.
  frag:    { name: 'Hand grenades', kind: 'grenade', range: 25, reload: 7, acc: 0.72, dmg: 0, pen: 4, sup: 30, ammo: 6, speed: 13, he: { dmg: 27, radius: 5 } },
};

// armour: [front, side, rear]; seats: how many men can ride
export const UNITS = {
  rifle:  { name: 'Rifle squad',    short: 'Rifles', sym: 'inf',  move: 'foot',  cost: 45,  men: 8, hp: 112, speed: 6,  vision: 135, radius: 3.2, armour: [0,0,0], weapons: ['rifle','mg','law','frag'],
            hint: 'Holds woods and villages. Its rocket gunner ambushes armour.' },
  at:     { name: 'Missile team',   short: 'Missile', sym: 'at',  move: 'foot',  cost: 80,  men: 4, hp: 56,  speed: 5.4,vision: 165, radius: 2.6, armour: [0,0,0], weapons: ['atgm','rifle'],
            hint: 'Kills tanks at long range. Must stand still to fire.' },
  drone:  { name: 'Drone team',     short: 'Drones', sym: 'drone', move: 'foot', cost: 95, men: 3, hp: 42, speed: 5.4, vision: 110, radius: 2.4, armour: [0,0,0], weapons: ['fpv','rifle'],
            hint: 'Flies attack drones over cover at anything your side can see. The anti-drone guns around a base shoot them all down.' },
  uav:    { name: 'Spotter drone',  short: 'Spotter', sym: 'uav', move: 'air', alt: 30, cost: 45, hp: 9, speed: 17, vision: 205, radius: 1.6, turn: 3, armour: [0,0,0], weapons: [],
            hint: 'Hovers over the front and finds targets for drones and artillery.' },
  recon:  { name: 'Scout car', seats: 4,      short: 'Scout', sym: 'recon', move: 'wheel', cost: 70,  hp: 38,  speed: 17, vision: 225, radius: 3.4, turn: 2.2, armour: [22,14,10], weapons: ['hmg'], smoke: 1,
            hint: 'Sees furthest. Finds targets for everyone else.' },
  ifv:    { name: 'Fighting vehicle', seats: 8, short: 'IFV', sym: 'mech',  move: 'track', cost: 145, hp: 64,  speed: 12, vision: 150, radius: 3.9, turn: 1.5, armour: [62,34,22], weapons: ['ac30','coax'], smoke: 2,
            hint: 'Shreds infantry and light vehicles. Carries one squad.' },
  tank:   { name: 'Battle tank', seats: 8,    short: 'Tank', sym: 'tank',   move: 'track', cost: 240, hp: 110, speed: 11, vision: 145, radius: 4.3, turn: 1.1, armour: [500,200,75], weapons: ['gun120','coax'], smoke: 2,
            hint: 'Keep the front towards the enemy. Weak in the side and rear.' },
  aa:     { name: 'Anti-air vehicle', short: 'Anti-air', sym: 'aa', move: 'track', cost: 120, hp: 50, speed: 12, vision: 185, radius: 3.9, turn: 1.5, armour: [30,20,14], weapons: ['aa35'], smoke: 1,
            hint: 'Tears helicopters apart and scares off infantry.' },
  heli:   { name: 'Attack helicopter', short: 'Helicopter', sym: 'heli', move: 'air', alt: 21, cost: 350, hp: 62, speed: 24, vision: 185, radius: 5, turn: 2.2, armour: [7,7,6], weapons: ['hellfire','chain30'], smoke: 1,
            hint: 'Fast tank hunter. Cannot hold ground, and fears anti-air.' },
  mortar: { name: 'Mortar carrier', short: 'Mortar', sym: 'mortar', move: 'track', cost: 135, hp: 44, speed: 11, vision: 100, radius: 3.8, turn: 1.5, armour: [26,16,12], weapons: ['mortar'], smoke: 1,
            hint: 'Fires over hills at anything your side can see.' },
  truck:  { name: 'Supply truck', seats: 16,   short: 'Supply', sym: 'supply', move: 'wheel', cost: 70, hp: 28, speed: 14, vision: 85, radius: 3.6, turn: 1.8, armour: [4,4,4], weapons: [], supply: 400,
            hint: 'Rearms and repairs units parked nearby, and carries the material for trenches and bunkers.' },
  // Part of every main base. Nobody commands these; they shoot at whatever comes near.
  tower:  { name: 'Guard tower', fixed: true, short: 'Tower', sym: 'recon', move: 'track', cost: 60, hp: 80, speed: 0, vision: 170, radius: 2.6, turn: 0, armour: [24,24,24], weapons: ['hmg'], look: 'tower',
            hint: 'Guards the base. Rebuilt after an attack.' },
  nest:   { name: 'Missile post', fixed: true, short: 'Missile post', sym: 'at', move: 'track', cost: 80, hp: 70, speed: 0, vision: 170, radius: 2.8, turn: 0, armour: [30,30,20], weapons: ['tow','coax'], look: 'nest',
            hint: 'Guards the base against armour. Rebuilt after an attack.' },
};

// How likely each vehicle's own ammunition is to throw its turret off when it is destroyed. Tanks that carry
// their shells in a ring under the crew are the worst; the Abrams and the K2 keep most of theirs behind panels that vent the blast.
export const COOK = { t64: .72, t72: .72, t90m: .6, bmp3: .6, nona: .5, rak: .3, btr4: .25, btr82: .25, tunguska: .25, shilka: .25, shilkaKz: .25, leo2a4m: .22, leo2a7: .15, bradley: .15, gepard: .15, gepardUa: .15, rosomak: .15, lav6: .12, k2: .08, puma: .08, abrams: .03 };
export const VENTS = new Set(['abrams', 'k2', 'leo2a7', 'leo2a4m']);
// Parts that can be knocked out. The crew mend them in this many seconds once it is quiet, or three times as fast with a truck, a held zone or the base.
export const FAULTS = [{ bit: 1, name: 'Track thrown', wheel: 'Wheel shot out', time: 24 }, { bit: 2, name: 'Engine hit', time: 20 }, { bit: 4, name: 'Gun knocked out', time: 16 }];
export const RULES = {
  dt: 0.1, cap: 30, tickets: 500, startPoints: 1000, foePoints: 700,
  baseIncome: 3.6, objIncome: 0.9, landIncome: 3.3, bleed: 0.16, landBleed: 3.2, arrive: 5,
  coop: { max: 4, income: 0.7, extraCap: 6, capMax: 38, start: ['tank', 'ifv', 'rifle', 'rifle'], join: ['tank', 'rifle', 'rifle'] }, // each co-op player's share
  start: ['tank', 'ifv', 'recon', 'rifle', 'rifle', 'rifle', 'rifle', 'at', 'truck'],
  giveWay: { side: 7.5, ahead: 9, seconds: 1.9, wait: 2 }, // how far infantry clear a vehicle's path, how early, and how long before they return
  react: { leash: 100, help: 55, retreat: 38 }, // how far units chase an attacker, how near friends must be to join in, how far they fall back
  // Units that break: how far men, vehicles and helicopters look for cover, how much distance counts against a place, how near the enemy is too near,
  // ticks before they may move on or give up, and how much of its strength a squad gets back by regrouping, over how many seconds.
  rally: { men: 68, reach: 92, air: 150, far: 75, clear: 45, again: 60, limit: 260, mend: .6, time: 45 },
  hide: { seconds: 18, linger: 60, near: 15, scout: 34, aim: 1.2, shock: 1.5 }, // firing time that gives a hidden unit away, ticks a shot counts for, how close it is found on foot and by scouts, ambush bonus
  build: { reach: 60, max: 36 },
  prep: { margin: 16, quick: 3, grind: .22 }, // setting up before an invasion: how far behind the line you must stay, how much faster everyone works, and what the attack costs the enemy each second
  // Squad drills: ticks of warning before shells land, how far along a trench men go on clearing, how much cover is worth within `close` metres, what lying flat adds,
  // and fire at attack drones: how near, how many ticks to spot one, ticks between bursts, and the chance per burst for a full squad, a vehicle's guns and an anti-air vehicle.
  drill: { whistle: 10, clear: 42, close: 13, inside: .35, flat: .45, flak: { reach: 58, aa: 115, wake: 4, every: 5, squad: .11, turret: .07, guns: .13 } },
  // Shelling against men below ground: a shell within `near` metres came in with them, the rest lose all but `splash` of their force to the earth, and `last` of a squad always lives through it.
  dugIn: { near: 3, splash: .4, last: .25 },
  homeRate: 2.2, // the main base repairs and rearms this many times faster than a supply truck
  zoneSupply: 2, // a zone you hold repairs and rearms like a supply truck, this many times slower
  // Gunfights between squads. fade: how much of a rifle's accuracy is lost by its full range. side: how far off their front counts as the flank, in radians,
  // wheel: how fast they turn to meet it, open and shock: cover lost and extra suppression from there. pinned: suppression that stops them getting up.
  // pause: ticks of shooting between rushes, react: ticks to take in a new enemy, patience: ticks before they go anyway, sprint: how much faster than walking, lull: chance of a pause after each burst.
  // steady: how fast fear passes, as a share of itself each second. lurk: how near an ambush lets you come. shaken: how much sooner a squad that has lost men gives way. numb: each burst adds less to men already under fire, so one squad harasses, two pin, three break.
  // Leading a squad in first person. limit: ticks without word from the player before the squad looks after itself. pace: top speed. burst and rate: the most rounds at once and per tick.
  // per: rounds that count as one of the squad's. dmg and sup: for a near miss, a body and a head; a man is 14. heavy: how much more a machine gun pins. goal: ticks the others keep to the place the player pointed out. low: how much of him standing, kneeling or lying flat hides. arms: seconds between shots, and reach.
  lead: { limit: 30, pace: 8.5, burst: 16, rate: 1.5, per: 5, range: 175, dmg: [0, 8, 14], sup: [2.5, 7], heavy: 1.7, goal: 1200, low: [0, .15, .35], arms: { law: { wait: 5, reach: 140 }, atgm: { wait: 9, reach: 235 }, frag: { wait: 2.5, reach: 36 } } },
  fight: { fade: .84, side: 1.05, wheel: .3, open: .5, shock: 1.7, kill: 1.55, pinned: 58, pause: [22, 55], react: 12, patience: 70, sprint: 1.25, lull: .13, steady: .085, lurk: 46, shaken: 190, numb: 125 },
  digTime: 11, nerve: .62, supplyRadius: 42, baseRadius: 62,
};
// Field works. A supply truck within RULES.build.reach is all they need: the material comes off its load.
// w and d are the footprint in metres, time is seconds of work, hp is how much shelling it stands (none: it cannot be knocked out).
export const WORKS = {
  trench: { name: 'Trench',        cost: 70,  time: 14, w: 26, d: 5,  hint: 'Two teams fight from it. Shelling alone cannot wipe them out.' },
  bags:   { name: 'Sandbags',      cost: 35,  time: 6,  w: 14, d: 3,  hp: 90,  hint: 'Quick cover for one squad.' },
  bunker: { name: 'Bunker',        cost: 130, time: 22, w: 9,  d: 7,  hp: 320, hint: 'One squad behind logs and earth. Very hard to dig out.' },
  berm:   { name: 'Tank position', cost: 60,  time: 12, w: 9,  d: 10, hp: 260, hint: 'Earth bank for one vehicle. Much harder to hit from the front.' },
  traps:  { name: 'Tank traps',    cost: 50,  time: 8,  w: 18, d: 3,  hp: 150, hint: 'No vehicle gets through. Men can.' },
  mines:  { name: 'Minefield',     cost: 60,  time: 10, w: 16, d: 8,  charges: 7, hint: 'Seven mines. Cripples vehicles and hurts squads that walk in. Your own troops know the way through.' },
  wire:   { name: 'Barbed wire',   cost: 25,  time: 5,  w: 20, d: 3,  hp: 60, hint: 'Slows infantry to a crawl under your guns. Vehicles crush it.' },
};
// Fire support called in from off the map. Each kind reloads on its own.
// delay is how many seconds the enemy waits for the first shell to be fired; call is how many seconds after a player asks that the first one lands.
// wide and deep are half the size of the target area in metres; march is how far the fire walks towards the enemy; screen is seconds of smoke. burn is seconds of light from a flare, and its radius is the circle it lights.
export const GUNS = {
  mortar:  { name: 'Mortars',         cost: 60,  cooldown: 20, delay: 4, call: 2,  shells: 10, over: 5,   scatter: 14,  dmg: 26,  radius: 7,  pen: 40,  hint: 'Quick and cheap. Good against infantry in the open.' },
  barrage: { name: 'Howitzers',       cost: 120, cooldown: 45, delay: 8, call: 4,  shells: 12, over: 6,   scatter: 26,  dmg: 42,  radius: 10, pen: 90,  hint: 'Heavy shells for groups and bunkers. Pins men in trenches, so storm behind it.' },
  guided:  { name: 'Guided shells',   cost: 170, cooldown: 40, delay: 6, call: 2,  shells: 2,  over: 1.2, scatter: 1.5, dmg: 150, radius: 7,  pen: 260, hint: 'Two shells on one exact spot. Destroys a parked tank or a bunker, misses anything that drives off.' },
  rolling: { name: 'Rolling barrage', cost: 220, cooldown: 70, delay: 8, call: 4,  shells: 30, over: 15,  wide: 34, deep: 10, march: 110, dmg: 38, radius: 9, pen: 70, hint: 'A wall of shells that walks towards the enemy. Advance behind it.' },
  rockets: { name: 'Rocket salvo',    cost: 280, cooldown: 90, delay: 10, call: 5, shells: 40, over: 6,   scatter: 46,  dmg: 36,  radius: 9,  pen: 70,  hint: 'Forty rockets over a wide area. Keep your own troops well clear.' },
  smoke:   { name: 'Smoke screen',    cost: 40,  cooldown: 25, delay: 4, call: 2,  shells: 9,  over: 2.5, wide: 44, deep: 4, screen: 30, radius: 11, hint: 'A wall of smoke that blocks the enemy\u2019s view for 30 seconds. Harmless.' },
  flare:   { name: 'Flare',           cost: 30,  cooldown: 30, delay: 3, call: 2,  shells: 1,  over: 1,   scatter: 6, burn: 40, radius: 62, hint: 'Lights up a wide circle for 40 seconds. Everyone in it can be seen from as far as by day, and that includes your own troops. Only at night.' },
};
export const DIFFICULTY = { easy: 0.7, normal: 1, hard: 1.35 };

// Every nation's version of every role becomes a unit of its own, e.g. UNITS['usa.tank'].
for (const [k, u] of Object.entries(UNITS)) u.role = k;
for (const [id, n] of Object.entries(NATIONS)) for (const role of Object.keys(n.units)) { const o = n.units[role]; UNITS[`${id}.${role}`] = { ...UNITS[role], short: o.tag, ...o, role, nation: id }; for (const k of ['tower', 'nest']) UNITS[`${id}.${k}`] = { ...UNITS[k], nation: id, arms: { hmg: 'Heavy machine gun', tow: n.units.at.arms.atgm, coax: n.units.tank.arms.coax } }; }
export const unitKey = (role, nation) => UNITS[`${nation}.${role}`] ? `${nation}.${role}` : role;
export const armName = (unit, w) => unit.arms?.[w] || WEAPONS[w].name;

// Experience: units that survive a campaign battle remember what they have destroyed.
export const rank = kills => kills >= 9 ? 3 : kills >= 5 ? 2 : kills >= 2 ? 1 : 0;
export const RANKS = ['Fresh', 'Tested', 'Veteran', 'Elite'];
