// The combat area outside: a themed layout (see arena.js), enemy waves, shots and drops.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { insideBox, blobShadow, canvasTex } from './world.js';
import { buildArena, THEMES, rng } from './arena.js';
import { COMBO_WINDOW, comboMult } from './data.js';
import { makeEnemy as makeEnemyModel, bossModel } from './enemies.js';
import { makeMission, TOWER_FLOORS } from './missions.js';

const BOUNDS = { minX: -15.5, maxX: 15.5, minZ: -11, maxZ: 10.5 };
const HOME = { x: -9, z: -10.2 };      // the apartment door
const SPAWN = { x: -9, z: -7.9 };

// Enemy kinds. hp and speed grow a little every wave.
const KINDS = {
  drone:  { hp: 3,  speed: 2.9, r: 0.38, dmg: 10, chips: [4, 6],   xp: 50,  y: 1.05, scrap: [0.12, 1, 1] },
  gunner: { hp: 6,  speed: 2.1, r: 0.42, dmg: 9,  chips: [9, 13],  xp: 100, y: 0, range: 7.5, fire: 2.3, scrap: [0.3, 1, 2] },
  brute:  { hp: 22, speed: 1.45, r: 0.75, dmg: 22, chips: [30, 40], xp: 500, y: 0, scrap: [0.8, 2, 4] },
  boss:   { hp: 320, speed: 1.7, r: 2.0, dmg: 28, chips: [150, 180], xp: 2500, y: 0, scrap: [1, 14, 20] },
};
const BREAK = 30;          // seconds between waves
const BOSS_EVERY = 5;      // a boss every fifth wave
// Bosses: each has its own model, moves and numbers. The first is always the Warden; after that they rotate at random.
export const BOSSES = [
  { id: 'warden', name: 'WARDEN-9', moves: ['burst', 'volley', 'charge'], hp: 1, speed: 1, r: 2.0, backup: ['drone', 6] },
  { id: 'hive', name: 'HIVE MOTHER', moves: ['spiral', 'spawn', 'dive'], hp: 0.85, speed: 1.15, r: 2.2, fly: true, backup: ['drone', 8] },
  { id: 'jugg', name: 'SCRAPJAW', moves: ['mortar', 'sweep', 'stomp'], hp: 1.35, speed: 0.7, r: 2.2, backup: ['gunner', 3] },
  { id: 'glitch', name: 'GLITCH QUEEN', moves: ['blink', 'fan', 'spiral'], hp: 0.8, speed: 1.35, r: 1.4, fly: true, backup: ['drone', 5] },
  { id: 'razor', name: 'RAZORBACK', moves: ['pounce', 'slash', 'pounce'], hp: 0.95, speed: 1.45, r: 2.0, backup: ['drone:leech', 7], fx: { bleed: true } },
  { id: 'saint', name: 'STATIC SAINT', moves: ['nova', 'chain', 'spiral'], hp: 0.9, speed: 1.0, r: 1.5, fly: true, backup: ['drone:sec', 6], fx: { stun: true } },
  { id: 'aegis', name: 'AEGIS-7', moves: ['grid', 'mortar', 'spawn'], hp: 1.45, speed: 0.75, r: 2.3, backup: ['gunner:guard', 4], spawnKind: 'drone:sec' },
];
// The Net Key's keeper, only met on the fifth floor of Kessler Tower
export const GUILD_BOSS = { id: 'exec', name: 'CHAIRMAN VOSS', full: 'CHAIRMAN VOSS', moves: ['fan', 'charge', 'spawn'], hp: 1.15, speed: 1.05, r: 0.9, backup: ['gunner:guard', 4], spawnKind: 'gunner:guard' };
// Security variants used inside Kessler Tower and on Net Guild jobs: a base kind with its own numbers, paint and behaviour
const VARIANTS = {
  sec: { def: { hp: 5, speed: 3.4, dmg: 12, xp: 70 }, skin: { hull: 0xdfe3ea, glow: 0x3fa8ff } },
  guard: { def: { hp: 8, dmg: 7, fire: 2.7, burst: 3, xp: 140 }, skin: { hull: 0x1e2430, glow: 0x3fe6f0, extra: (e, k) => { k.rb(0.36, 0.07, 0.32, k.glow, 0, 1.77, 0, e.parts.body, 0.02); k.rb(0.3, 0.06, 0.04, k.dark, 0, 1.66, 0.16, e.parts.body, 0.01); } } },
  sniper: { def: { hp: 7, speed: 1.6, dmg: 20, fire: 3.4, range: 13, snipe: true, xp: 160 }, skin: { hull: 0x2a2236, glow: 0xc05cff, extra: (e, k) => { const b = k.cyl(0.028, 0.8, k.dark, 0.42, 1.06, 0.85, e.parts.body, 8); b.rotation.x = Math.PI / 2; k.ball(0.05, k.glow, 0.42, 1.16, 0.4, e.parts.body); } } },
  enforcer: { def: { hp: 30, speed: 1.6, dmg: 26, charge: true, xp: 650 }, skin: { hull: 0xa0a6b2, glow: 0xffd060, extra: (e, k) => { k.rb(0.12, 1.0, 0.8, k.joint, -1.2, 1.3, 0.35, e.parts.body, 0.04); } } },
  turret: { def: { hp: 20, speed: 0, dmg: 8, fire: 0.9, range: 11, xp: 120 }, skin: { hull: 0x30343c, glow: 0xff3050 } },
  // stage enemies: each arcade map has its own
  ganger: { def: { hp: 4, speed: 3.0, dmg: 6, fire: 1.2, range: 6.5, xp: 90 }, skin: { hull: 0x2a1424, glow: 0xff4fa8 } },
  crab: { def: { hp: 20, speed: 1.8, dmg: 20, charge: true, xp: 520 }, skin: { hull: 0xb8642a, glow: 0xffa040 } },
  leech: { def: { hp: 1.6, speed: 5.0, dmg: 6, xp: 40 }, skin: { hull: 0x2e3a22, glow: 0x8cff3a } },
};
// arcade stages: the map, how hard it plays, and the enemy only found there
export const STAGES = [
  { theme: 'downtown', name: 'Neon Downtown', diff: 1, unique: 'gunner:ganger', enemy: 'Neon gangers', blurb: 'Twitchy street gunners who fire fast but fold quickly.' },
  { theme: 'plaza', name: 'Corporate Plaza', diff: 2, unique: 'drone:sec', enemy: 'Security drones', blurb: 'White corporate drones that rush in tight packs.', extra: 'gunner:guard' },
  { theme: 'docks', name: 'Shipyard Docks', diff: 3, unique: 'brute:crab', enemy: 'Dock crawlers', blurb: 'Rusted heavy loaders that wind up and charge.' },
  { theme: 'sewer', name: 'Underground Sewer', diff: 4, unique: 'drone:leech', enemy: 'Sewer leeches', blurb: 'Tiny, very fast drones that swarm from the dark.' },
  { theme: 'rooftop', name: 'Rooftops', diff: 5, unique: 'gunner:sniper', enemy: 'Rooftop snipers', blurb: 'Long-range snipers. Move when you see a red laser.' },
];
const splitKind = raw => { const elite = raw.endsWith('*'), [kind, variant] = raw.replace('*', '').split(':'); return { kind, variant: variant || null, elite }; };
const MK = ['', ' MK II', ' MK III', ' MK IV', ' MK V'];
// Wave types: how the wave's budget is spent. Difficulty still grows with the wave number.
const WAVE_TYPES = {
  mixed: { label: 'Mixed patrol', w: n => 3 },
  swarm: { label: 'Swarm: lots of weak drones', w: n => n >= 2 ? 1.4 : 0 },
  elite: { label: 'Elite squad: few, but tough', w: n => n >= 3 ? 1.2 : 0 },
  gunline: { label: 'Gunner line', w: n => n >= 3 ? 1 : 0 },
  heavy: { label: 'Heavy hitters', w: n => n >= 6 ? 0.9 : 0 },
  rush: { label: 'Rush: they come all at once', w: n => n >= 4 ? 0.8 : 0 },
};
function rollWaveType(n) {
  if (n <= 1) return 'mixed';
  const ks = Object.keys(WAVE_TYPES), ws = ks.map(k => WAVE_TYPES[k].w(n)), sum = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum; for (let i = 0; i < ks.length; i++) { r -= ws[i]; if (r <= 0) return ks[i]; }
  return 'mixed';
}

// enemy level: arcade waves climb about 1.2 levels a wave, and harder stages add 3 a step
export const arcadeLevel = (n, diff = 1) => 1 + Math.round(1.2 * (n - 1)) + 3 * (diff - 1);
// how much tougher and harder-hitting enemies are, from their level, her level and her gear.
// Health follows her firepower and damage follows her toughness, each at the square root,
// so upgrades still pay off but never make her untouchable. Fighting above her level costs extra.
export function enemyScale(Le, Lp, power) {
  const gap = Le - Lp, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  return {
    hp: (1 + 0.08 * (Le - 1)) * Math.sqrt(Math.max(1, power.off)) * cl(1 + 0.035 * gap, 0.85, 1.6),
    dmg: (1 + 0.04 * (Le - 1)) * Math.sqrt(Math.max(1, power.tough)) * cl(1 + 0.045 * gap, 0.75, 1.8),
    level: Le,
  };
}
export function createStreet(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120b22);
  scene.fog = new THREE.Fog(0x120b22, 22, 46);
  const hemi = new THREE.HemisphereLight(0xa59ae0, 0x2c2242, 2.2); scene.add(hemi);
  const amb = new THREE.AmbientLight(0x6c5c90, 0.6); scene.add(amb);
  const moon = new THREE.DirectionalLight(0xc8c0ff, 1.1); moon.position.set(-6, 16, 9); scene.add(moon, moon.target);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, near: 2, far: 50 });
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.03;

  // the apartment door
  const door = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x1a1426 })); slab.position.y = 1.15; door.add(slab);
  const dglow = new THREE.MeshStandardMaterial({ color: 0xa070ff, emissive: 0xa070ff, emissiveIntensity: 1.4 });
  for (const [w, h, x, y] of [[1.8, 0.08, 0, 2.34], [0.08, 2.34, -0.86, 1.17], [0.08, 2.34, 0.86, 1.17]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), dglow); b.position.set(x, y, 0.08); door.add(b);
  }
  const ht = canvasTex(256, 64, (x, w, h) => { x.fillStyle = 'rgba(10,6,18,.9)'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a070ff'; x.lineWidth = 5; x.strokeRect(4, 4, w - 8, h - 8); x.font = '700 40px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#a070ff'; x.shadowBlur = 12; x.fillStyle = '#fff'; x.fillText('HOME', w / 2, h / 2 + 2); });
  const hs = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshStandardMaterial({ map: ht, emissive: 0xffffff, emissiveMap: ht, emissiveIntensity: 1.1, transparent: true })); hs.position.set(0, 2.85, 0.12); door.add(hs);
  door.position.set(HOME.x, 0, -11.9); scene.add(door);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), new THREE.MeshBasicMaterial({ color: 0xa070ff, transparent: true, opacity: 0.8 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(HOME.x, 0.03, HOME.z + 0.5); scene.add(pad);

  // ----- the area itself is rebuilt from a random theme on every trip out -----
  const boxes = [];
  const lampPool = Array.from({ length: 8 }, () => { const l = new THREE.PointLight(0xffffff, 0, 11, 1.4); scene.add(l); return l; });
  let env = null, lastTheme = null, area = null;
  function disposeEnv() {
    if (!env) return;
    scene.remove(env.group);
    env.group.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } });
    env = null;
  }
  function buildArea(fixed, pick) {
    disposeEnv();
    const choices = THEMES.filter(t => t !== lastTheme), theme = fixed ? fixed.theme : pick || choices[Math.floor(Math.random() * choices.length)]; if (!fixed) lastTheme = theme;
    env = buildArena(theme, rng(fixed ? fixed.seed + (fixed.floor || 0) * 97 : Math.floor(Math.random() * 1e9)), { bounds: BOUNDS, home: HOME, spawn: SPAWN, fixed: !!fixed, floor: fixed?.floor });
    door.visible = pad.visible = !(fixed && fixed.hideHome);
    if (fixed) fixed.build(env.kit, env.group);
    env.group.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = o.geometry.type !== 'PlaneGeometry'; o.receiveShadow = true; } });
    scene.add(env.group);
    boxes.length = 0; boxes.push(...env.boxes);
    const A = env.atmo;
    scene.background = new THREE.Color(A.bg); scene.fog = new THREE.Fog(...A.fog);
    hemi.color.set(A.hemi[0]); hemi.groundColor.set(A.hemi[1]); hemi.intensity = A.hemi[2];
    amb.color.set(A.amb[0]); amb.intensity = A.amb[1]; moon.color.set(A.moon[0]); moon.intensity = A.moon[1];
    lampPool.forEach((l, i) => { const L = env.lamps[i]; l.intensity = L ? L.i : 0; l.userData = L || {}; if (L) { l.color.set(L.c); l.position.set(L.x, L.y, L.z); } });
    area = { name: env.name, label: env.label, theme };
  }

  // ----- combat -----
  const enemies = [], shots = [], bolts = [], drops = [], bits = [], marks = [], fx = [], casings = [];
  const geo = {
    bolt: new THREE.SphereGeometry(0.16, 10, 8), bigBolt: new THREE.SphereGeometry(0.26, 12, 8),
    chip: new THREE.OctahedronGeometry(0.16), heal: new THREE.OctahedronGeometry(0.2), bit: new THREE.BoxGeometry(0.08, 0.08, 0.08),
    // a real bullet: a lathe profile (flat base, straight case, rounded tip) pointing along +z
    bullet: (() => {
      const pts = [[0, 0], [0.042, 0], [0.042, 0.13], [0.038, 0.17], [0.026, 0.215], [0.01, 0.24], [0, 0.245]].map(([r, y]) => new THREE.Vector2(r, y));
      const g = new THREE.LatheGeometry(pts, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.12); return g;
    })(),
    tracer: (() => { const g = new THREE.BoxGeometry(0.025, 0.025, 0.9); g.translate(0, 0, -0.55); return g; })(),
    casing: new THREE.CylinderGeometry(0.022, 0.022, 0.07, 6),
    sphere: new THREE.SphereGeometry(1, 16, 12), ring: new THREE.RingGeometry(0.8, 1, 40),
  };
  const bulletMat = new THREE.MeshStandardMaterial({ color: 0xe0ac52, metalness: 0.85, roughness: 0.3, emissive: 0x6a4512, emissiveIntensity: 0.9 });
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const casingMat = new THREE.MeshStandardMaterial({ color: 0xc8963e, metalness: 0.9, roughness: 0.35, emissive: 0x3a2508, emissiveIntensity: 0.6 });
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xff4060 });
  const bossBoltMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
  const stunBoltMat = new THREE.MeshBasicMaterial({ color: 0xffe94a }), bleedBoltMat = new THREE.MeshBasicMaterial({ color: 0xff1030 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x3fe6f0, emissive: 0x3fe6f0, emissiveIntensity: 1.6 });
  // scrap: a small rusty gear with a hot orange edge so it reads apart from chips
  const scrapGeo = (() => {
    const parts = [new THREE.TorusGeometry(0.11, 0.045, 6, 14)];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; parts.push(new THREE.BoxGeometry(0.06, 0.06, 0.07).translate(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0)); }
    return mergeGeometries(parts.map(g => g.toNonIndexed()));
  })();
  const scrapMat = new THREE.MeshStandardMaterial({ color: 0x8a6a52, metalness: 0.85, roughness: 0.45, emissive: 0xff7a2a, emissiveIntensity: 0.55 });
  const healMat = new THREE.MeshStandardMaterial({ color: 0xff6fb0, emissive: 0xff6fb0, emissiveIntensity: 1.6 });
  // lights for explosions are made once, so adding blasts never makes the shaders rebuild
  const boomLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9a40, 0, 9, 1.5); scene.add(l); return { l, t: 0, i: 0 }; });
  let boomIdx = 0;

  const makeEnemy = kind => makeEnemyModel(kind, KINDS);

  function spawnMark(x, z, big) {
    const m = new THREE.Mesh(new THREE.RingGeometry(big ? 1.8 : 0.3, big ? 2.2 : 0.5, 32), new THREE.MeshBasicMaterial({ color: 0xff3050, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, z); scene.add(m);
    return m;
  }

  let W = null; // the current trip out
  const isBossWave = n => !W?.endless && n % BOSS_EVERY === 0;
  function waveSpec(n) { return W?.tutorial ? ['drone', 'drone', 'drone', 'drone', 'drone', 'drone'] : W?.endless ? endlessSpec(n) : stageMix(waveSpec0(n), n); }
  // on an arcade stage, about a third of the matching enemies are swapped for that stage's own
  function stageMix(list, n) {
    if (!stage || W.mission) return list;
    const [base] = stage.unique.split(':'), share = 0.3 + Math.min(0.2, n * 0.02);
    for (let i = 0; i < list.length; i++) { const r = list[i]; if (r === 'boss' || r.includes(':')) continue; const el = r.endsWith('*'), k = r.replace('*', '');
      if (k === base && Math.random() < share) list[i] = stage.unique + (el ? '*' : '');
      else if (stage.extra && k === stage.extra.split(':')[0] && Math.random() < share * 0.6) list[i] = stage.extra + (el ? '*' : ''); }
    if (!list.some(r => r.startsWith(stage.unique))) { const idx = list.findIndex(r => r !== 'boss'); if (idx >= 0) list[idx] = stage.unique; }
    return list;
  }
  function waveSpec0(n) {
    const list = [], type = W.type || 'mixed', budget = 8 + n * 4.2;
    const fill = (k, cost, share) => { let b = budget * share; while (b >= cost) { list.push(k); b -= cost; } };
    if (!isBossWave(n) && type !== 'mixed') {
      if (type === 'swarm') fill('drone', 0.7, 1);
      if (type === 'elite') { const pool = n >= 6 ? ['gunner*', 'brute*', 'gunner*'] : ['gunner*', 'drone*']; let b = budget; while (b > 0) { const k = pool[list.length % pool.length]; list.push(k); b -= k.startsWith('brute') ? 20 : k.startsWith('gunner') ? 8 : 4; } }
      if (type === 'gunline') { fill('gunner', 2.4, 0.85); fill('drone', 1, 0.15); }
      if (type === 'heavy') { fill('brute', 7.5, 0.7); fill('drone', 1, 0.3); }
      if (type === 'rush') { fill('drone', 1, 0.5); fill('gunner', 2.5, 0.35); fill('brute', 8, 0.15); }
      if (n >= 4 && type !== 'elite' && Math.random() < 0.5) list.push(Math.random() < 0.5 ? 'gunner*' : 'drone*'); // a surprise elite
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      return list;
    }
    const total = 5 + n * 2;
    const brutes = n >= 4 ? Math.floor((n - 2) / 2) : 0;
    const gunners = n >= 2 ? Math.round(total * Math.min(0.4, 0.12 * n)) : 0;
    for (let i = 0; i < brutes; i++) list.push('brute');
    for (let i = 0; i < gunners; i++) list.push('gunner');
    while (list.length < total) list.push('drone');
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if (isBossWave(n)) { list.length = Math.min(list.length, 3 + Math.floor(n / BOSS_EVERY)); list.push('boss'); } // boss arrives first (the queue pops from the end)
    return list;
  }
  function announce(n) {
    if (isBossWave(n)) {
      const no = n / BOSS_EVERY, b = no === 1 ? BOSSES[0] : (() => { const c = BOSSES.filter(x => x.id !== W.lastBoss); return c[Math.floor(Math.random() * c.length)]; })();
      W.boss = { ...b, no, full: b.name + MK[Math.min(MK.length - 1, Math.floor((no - 1) / BOSSES.length))] }; W.lastBoss = b.id; W.type = 'boss';
      W.phase = 'cut'; ctx.cutscene('boss', no, () => { if (W) { W.phase = 'intro'; W.t = 1.2; ctx.banner(`Wave ${n}`, `Boss fight: ${W.boss.full}`); } }, W.boss);
    } else if (W.endless) {
      W.type = 'swarm';
      W.phase = 'intro'; W.t = W.first ? 3 : 2; ctx.banner(`Endless · Wave ${n}`, W.first ? `${area.name} · survive as long as you can` : n % 5 === 0 ? 'Elite drones lead this swarm' : 'Here they come'); W.first = false;
    } else {
      W.type = rollWaveType(n);
      W.phase = 'intro'; W.t = 3; ctx.banner(`Wave ${n}: ${WAVE_TYPES[W.type].label}`, W.first ? `${area.name} · ${area.label}` : 'Get ready'); W.first = false;
    }
  }

  // contracts: a fixed map and a goal instead of numbered waves
  // bleed drains 3% of her max health a second for 2 seconds; stun freezes her for 1 second
  function statusFx(kind, variant, elite, L, B) {
    if (B) return B.fx || null;
    const fx = {};
    if (variant === 'leech' && L >= 8) fx.bleed = true;             // leech drones latch on
    if ((kind === 'brute' || variant === 'crab') && L >= 12) fx.bleed = true; // claws and blades
    if (elite && L >= 12) fx.bleed = true;                            // elites carry serrated rounds
    if (variant === 'enforcer') fx.stun = true;                       // riot shields, always
    if (variant === 'crab' && L >= 12) fx.stun = true;
    if (kind === 'brute' && L >= 20) fx.stun = true;
    if (variant === 'sec' && L >= 18) fx.stun = true;                 // shock rams
    return fx.bleed || fx.stun ? fx : null;
  }
  function areaLevel() {
    if (W?.mission) return W.mission.level;
    if (W?.endless) return arcadeLevel(W.n, 1);
    return arcadeLevel(W?.n || 1, stage?.diff || 1);
  }
  const scaleNow = () => enemyScale(areaLevel(), ctx.plevel(), ctx.power());
  function enterMission(def, tier) { stage = null;
    clear(); combo = 0; slowT = 0;
    const M = makeMission(def, tier);
    M.level = Math.max(1, Math.round(def.level ?? (ctx.plevel() + (def.guild ? 2 : [-2, 1, 3][tier - 1] ?? 0))));
    if (def.op) { // a Net Guild op: its own name and the security modifiers it rolled
      M.name = def.name; const m = def.mods || [];
      if (m.includes('ice')) M.eliteBonus = 0.18;
      if (m.includes('swarm')) { M.cap += 3; M.every *= 0.65; }
      if (m.includes('sec')) M.pool = ['drone:sec', 'drone:sec', 'gunner:guard', 'gunner:guard', 'gunner:sniper', 'brute:enforcer'];
      if (m.includes('trace')) M.traceMul = 0.7;
      if (m.includes('hard')) M.hpMul = 1.3;
      if (m.includes('hunter')) M.dmgMul = 1.2;
    }
    buildArea(M);
    const S0 = enemyScale(M.level, ctx.plevel(), ctx.power());
    if (M.core) { M.core.max = M.core.hp = Math.round((M.type === 'defend' ? 260 + tier * 120 : 150 + tier * 60) * S0.dmg); } // her charge takes hits as hard as she does
    for (const c of M.cores || []) c.hp = c.max = Math.round(c.max * Math.sqrt(Math.max(1, ctx.power().off)));
    W = { n: 2 + tier * 3, phase: 'intro', t: 3, queue: [], spawnT: 0, kills: 0, first: false, mission: M, type: 'contract', lastBoss: ctx.save.lastBoss };
    ctx.banner(M.name, M.goal);
  }
  function missionSpawn(M) {
    const r = Math.random(), elite = Math.random() < 0.07 * M.tier + (M.eliteBonus || 0);
    const { kind, variant } = M.pool ? splitKind(M.pool[Math.floor(Math.random() * M.pool.length)]) : { kind: r < 0.5 ? 'drone' : r < 0.84 || M.tier < 2 ? 'gunner' : 'brute', variant: null };
    let [x, z] = spawnPoint(lastP.x, lastP.z, false);
    if (M.flank && M.core) { // escorts: enemies come in from the side ways near the courier
      const ok = M.flank.filter(([fx, fz]) => { const d = Math.hypot(fx - M.core.x, fz - M.core.z); return d > 5 && d < 15 && Math.hypot(fx - lastP.x, fz - lastP.z) > 4; });
      if (ok.length && Math.random() < 0.75) [x, z] = ok[Math.floor(Math.random() * ok.length)];
    }
    marks.push({ m: spawnMark(x, z, false), kind, variant, elite, t: 0.9, t0: 0.9 });
  }
  function missionEnd(win) {
    const M = W.mission; W.phase = win ? 'won' : 'lost'; ctx.bossBar(null);
    for (const k of marks) scene.remove(k.m); marks.length = 0;
    if (win) { for (const e of enemies) { explode(e.g.position.x, e.g.position.z, 0.8); scene.remove(e.g); } enemies.length = 0; for (const b of bolts) scene.remove(b.m); bolts.length = 0; }
    for (const o of drops) if (o.kind === 'chip' || o.kind === 'loot' || o.kind === 'scrap') o.sweep = true;
    ctx.sfx(win ? 'waveClear' : 'hurt');
    ctx.onMission(win, M);
  }
  let stage = null;
  function enter(opts) {
    const endless = !!opts?.endless;
    clear(); stage = !endless && opts && opts.theme ? STAGES.find(t => t.theme === opts.theme) || null : null;
    buildArea(null, endless ? STAGES[Math.floor(Math.random() * STAGES.length)].theme : stage?.theme); combo = 0; slowT = 0;
    W = { n: endless ? 1 : opts?.tutorial ? 1 : ctx.save.wave, phase: 'intro', t: 3, queue: [], spawnT: 0, kills: 0, first: true, lastBoss: ctx.save.lastBoss, endless, tutorial: !!opts?.tutorial };
    if (W.tutorial) { W.type = 'mixed'; W.phase = 'cut'; } else announce(W.n); // the tutorial waits for the controls card, then starts its one wave
  }
  function startTutorial() { if (W?.tutorial && W.phase === 'cut') { W.phase = 'intro'; W.t = 2.5; ctx.banner('Tutorial · Wave 1', 'Shoot every drone to finish'); } }
  // endless mode: the swarm never stops. Every wave is a swarm that grows and gets faster, with new drones mixed in as it goes
  function endlessSpec(n) {
    const list = [], budget = 10 + n * 5;
    let b = budget;
    const add = (k, cost, share) => { let c = budget * share; while (c >= cost && b >= cost) { list.push(k); c -= cost; b -= cost; } };
    if (n >= 3) add('drone:sec', 0.9, Math.min(0.3, 0.06 * n));
    if (n >= 5) add('drone:leech', 0.6, Math.min(0.3, 0.04 * n));
    if (n >= 7) add('gunner', 2.4, Math.min(0.2, 0.02 * n));
    if (n >= 10) add('brute', 7.5, Math.min(0.15, 0.01 * n));
    if (n % 5 === 0) add('drone*', 2.5, 0.12); // every fifth wave a pack of elite drones leads the swarm
    while (b >= 0.7) { list.push('drone'); b -= 0.7; }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  // EMP: a blue shock ring that stuns (and with upgrades, hurts) everything near her and wipes out shots
  const pulses = [];
  const pulseGeo = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
  const empLight = new THREE.PointLight(0x7fe8ff, 0, 10, 1.4); scene.add(empLight);
  function emp(x, z, o) {
    const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 0.25, z); scene.add(m); pulses.push({ m, t: 0, r: o.radius });
    const m2 = new THREE.Mesh(pulseGeo, m.material.clone()); m2.position.set(x, 1.1, z); scene.add(m2); pulses.push({ m: m2, t: -0.06, r: o.radius * 0.8 });
    empLight.color.set(0x7fe8ff); empLight.distance = 10; empLight.position.set(x, 1.4, z); empLight.intensity = 60;
    burst(x, 1, z, 0x9ff4ff, 26, 7, true);
    let n = 0;
    for (const e of enemies) {
      const d = Math.hypot(e.g.position.x - x, e.g.position.z - z);
      if (d > o.radius + e.def.r) continue;
      e.stun = Math.max(e.stun || 0, o.stun * (e.kind === 'boss' ? 0.4 : 1)); e.flash = 1; n++;
      if (o.dmg) { e.hp -= o.dmg; burst(e.g.position.x, 1.1, e.g.position.z, 0x9ff4ff, 6, 4, true); }
    }
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; if (Math.hypot(b.m.position.x - x, b.m.position.z - z) < o.radius) { burst(b.m.position.x, 1.1, b.m.position.z, 0x9ff4ff, 3, 2, true); scene.remove(b.m); bolts.splice(i, 1); } }
    ctx.shake(0.35); ctx.sfx('emp');
    return n;
  }
  // melee: a wide slash in front of her that hits hard and knocks enemies back
  const slashGeo = new THREE.RingGeometry(0.6, 1.9, 24, 1, -1.1, 2.2).rotateX(-Math.PI / 2);
  // o: { reach, arc, bleed: 'minor' | 'major', dismantle, knock, color } for her melee weapons
  function melee(x, z, face, dmg, o = {}) {
    const reach = o.reach || 1.9, arc = o.arc || 1.3;
    const m = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({ color: o.color || 0xffe0f0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 1.0, z); m.rotation.y = face - Math.PI / 2; m.scale.setScalar(reach / 1.9); scene.add(m); pulses.push({ m, t: 0, r: 1.1 * reach / 1.9, slash: true });
    let n = 0;
    for (const e of enemies) {
      const dx = e.g.position.x - x, dz = e.g.position.z - z, d = Math.hypot(dx, dz);
      if (d > reach + e.def.r) continue;
      let da = Math.atan2(dx, dz) - face; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > arc && d > e.def.r + 0.3) continue;
      e.hp -= dmg; e.flash = 1; n++;
      if (o.bleed) { const major = o.bleed === 'major', dps = dmg * (major ? 0.35 : 0.18); e.ebleed = { t: major ? 3 : 2, dps: Math.max(e.ebleed?.t > 0 ? e.ebleed.dps : 0, dps) }; }
      if (o.dismantle) e.dis = { t: e.kind === 'boss' ? 2.5 : 5, k: 0.25, dps: dmg * (e.kind === 'boss' ? 0.08 : 0.2) };
      const push = (e.kind === 'boss' ? 0 : e.kind === 'brute' ? 0.6 : 1.6) * (o.knock || 1);
      e.kbx = (e.kbx || 0) + dx / (d || 1) * push * 9; e.kbz = (e.kbz || 0) + dz / (d || 1) * push * 9; // a shove that slides them back, not a jump
      if (e.kind !== 'boss') e.stun = Math.max(e.stun || 0, 0.35);
      burst(e.g.position.x, 1.1, e.g.position.z, 0xffd0f0, 14, 6, true);
      ctx.pop(`${Math.round(dmg)}`, e.g.position.x, e.g.position.z);
    }
    ctx.sfx(n ? 'melee' : 'swish');
    return n;
  }
  // dismantling: real pieces of an enemy come off, fall and stay on the ground for the rest of the fight
  const debris = [], tmpV = new THREE.Vector3();
  function shed(e, n) {
    const keep = new Set([e.parts?.ring, e.parts?.body, e.parts?.radar, e.parts?.crown].filter(Boolean)), parts = [];
    e.g.traverse(o => { if (o.isMesh && o.geometry && !o.material.transparent && !keep.has(o) && o.material !== e.g.userData.mat) parts.push(o); });
    for (let i = 0; i < n && parts.length > 2; i++) {
      const m = parts.splice(Math.floor(Math.random() * parts.length), 1)[0];
      m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius * m.getWorldScale(tmpV).x > 0.9) continue;
      scene.attach(m); m.material = m.material.clone(); m.material.emissiveIntensity = 0; m.castShadow = true;
      debris.push({ m, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4, sx: (Math.random() - 0.5) * 9, sz: (Math.random() - 0.5) * 9, r: Math.max(0.03, m.geometry.boundingSphere.radius * 0.5), rest: false });
      burst(m.position.x, m.position.y, m.position.z, 0xffb060, 5, 3, true);
    }
    while (debris.length > 140) { const d = debris.shift(); scene.remove(d.m); }
  }
  function debrisTick(dt) {
    for (const d of debris) { if (d.rest) continue; d.vy -= 14 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt; d.m.rotation.x += d.sx * dt; d.m.rotation.z += d.sz * dt;
      if (d.m.position.y <= d.r) { d.m.position.y = d.r; if (Math.abs(d.vy) < 1.5) { d.rest = true; } else { d.vy *= -0.35; d.vx *= 0.5; d.vz *= 0.5; d.sx *= 0.4; d.sz *= 0.4; } } }
  }
  function clear() {
    for (const d of debris) scene.remove(d.m); debris.length = 0;
    for (const p of pulses) scene.remove(p.m); pulses.length = 0;
    for (const s of shells) { scene.remove(s.m); scene.remove(s.ring); } shells.length = 0;
    for (const list of [enemies, shots, bolts, drops, bits, marks, fx, casings]) { for (const o of list) { scene.remove(o.g || o.m || o); if (o.tr) scene.remove(o.tr); } list.length = 0; }
    for (const b of boomLights) b.l.intensity = 0;
    ctx.bossBar(null);
  }
  function startWave() {
    if (W.mission) {
      W.phase = 'fight'; W.queue = []; W.total = 0; ctx.sfx('waveStart');
      if (W.mission.turrets) for (const [x, z] of W.mission.turrets) marks.push({ m: spawnMark(x, z, false), kind: 'gunner', variant: 'turret', elite: false, t: 1, t0: 1 });
      if (W.mission.type === 'hunt') { const L = W.mission.lair; marks.push({ m: spawnMark(L.x, L.z, true), kind: 'brute', elite: true, target: true, t: 1.2, t0: 1.2 }); for (const [dx, dz] of [[-1.5, -1.5], [-1.5, 1.5]]) marks.push({ m: spawnMark(L.x + dx, L.z + dz, false), kind: 'gunner', elite: W.mission.tier >= 2, t: 1, t0: 1 }); }
      return;
    }
    ctx.onWaveStart(W.n); ctx.sfx(isBossWave(W.n) ? 'bossRoar' : 'waveStart');
    W.phase = 'fight'; W.queue = waveSpec(W.n); W.spawnT = 0.4; W.total = W.queue.length; W.kills = 0;
  }
  // ---- navigation: a coarse walk grid over the map, so enemies spawn where they can reach Nyx and steer around barriers ----
  const NAV = { cell: 0.5, w: 0, h: 0, x0: 0, z0: 0, block: null, t: -1, sig: '', flows: new Map() };
  function navGrid() {
    const sig = boxes.length + ':' + boxes.reduce((a, b) => a + b.x0 + b.z1, 0).toFixed(2) + ':' + BOUNDS.minX + BOUNDS.maxZ;
    if (NAV.block && sig === NAV.sig) return NAV;
    NAV.sig = sig; NAV.flows.clear(); NAV.x0 = BOUNDS.minX; NAV.z0 = BOUNDS.minZ;
    NAV.w = Math.max(1, Math.ceil((BOUNDS.maxX - BOUNDS.minX) / NAV.cell)); NAV.h = Math.max(1, Math.ceil((BOUNDS.maxZ - BOUNDS.minZ) / NAV.cell));
    NAV.block = new Uint8Array(NAV.w * NAV.h);
    for (let j = 0; j < NAV.h; j++) for (let i = 0; i < NAV.w; i++) NAV.block[j * NAV.w + i] = insideBox(NAV.x0 + (i + 0.5) * NAV.cell, NAV.z0 + (j + 0.5) * NAV.cell, boxes, 0.4) ? 1 : 0;
    return NAV;
  }
  const navCell = (x, z) => { const N = navGrid(); const i = Math.min(N.w - 1, Math.max(0, Math.floor((x - N.x0) / N.cell))), j = Math.min(N.h - 1, Math.max(0, Math.floor((z - N.z0) / N.cell))); return j * N.w + i; };
  // distance (in steps) from every cell to the target's cell, refreshed when the target moves to a new cell
  function navFlow(tx, tz) {
    const N = navGrid(), tc = navCell(tx, tz);
    let f = N.flows.get(tc); if (f) return f;
    f = new Float32Array(N.w * N.h).fill(1e9); const q = new Int32Array(N.w * N.h); let qh = 0, qt = 0;
    f[tc] = 0; q[qt++] = tc;
    while (qh < qt) { const c = q[qh++], ci = c % N.w, cj = (c / N.w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= N.w || nj >= N.h) continue;
        const n = nj * N.w + ni; if (N.block[n]) continue; if (di && dj && (N.block[cj * N.w + ni] || N.block[nj * N.w + ci])) continue;   // no cutting corners
        const nd = f[c] + (di && dj ? 1.414 : 1); if (nd < f[n]) { f[n] = nd; q[qt++] = n; } } }
    if (N.flows.size > 6) N.flows.clear(); N.flows.set(tc, f); return f;
  }
  const lineClear = (x0, z0, x1, z1, r) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.3); for (let k = 1; k < n; k++) { const t = k / n; if (insideBox(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, boxes, r)) return false; } return true; };
  // the way to go from (x, z) toward the target: straight if nothing is in the way, otherwise down the flow field
  function navDir(x, z, tx, tz, r) {
    if (lineClear(x, z, tx, tz, r)) return null;
    const N = navGrid(), f = navFlow(tx, tz), c = navCell(x, z), ci = c % N.w, cj = (c / N.w) | 0;
    let best = f[c], bi = -1, bj = -1;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= N.w || nj >= N.h) continue; const n = nj * N.w + ni; if (f[n] < best) { best = f[n]; bi = ni; bj = nj; } }
    if (bi < 0) return null;
    const wx = N.x0 + (bi + 0.5) * N.cell - x, wz = N.z0 + (bj + 0.5) * N.cell - z, l = Math.hypot(wx, wz) || 1; return [wx / l, wz / l];
  }
  // a spawn spot must be clear with room to stand, away from Nyx and home, and able to walk to her
  function spawnPoint(px, pz, boss) {
    if (boss) return [px > 0 ? -6 : 6, pz > 0 ? -4 : 4];
    const f = navFlow(px, pz);
    let fallback = null;
    for (let i = 0; i < 40; i++) {
      const side = Math.floor(Math.random() * 4);
      let x = side === 0 ? BOUNDS.minX + 1 : side === 1 ? BOUNDS.maxX - 1 : THREE.MathUtils.randFloat(BOUNDS.minX + 1, BOUNDS.maxX - 1);
      let z = side === 2 ? BOUNDS.minZ + 1.5 : side === 3 ? BOUNDS.maxZ - 1 : THREE.MathUtils.randFloat(BOUNDS.minZ + 1.5, BOUNDS.maxZ - 1);
      if (Math.hypot(x - px, z - pz) <= 7 || insideBox(x, z, boxes, 1.1) || Math.hypot(x - HOME.x, z - HOME.z) <= 4) continue;
      const steps = f[navCell(x, z)]; if (steps >= 1e8) continue;                       // walled in: can't reach her from here
      const straight = Math.hypot(x - px, z - pz) / NAV.cell;
      if (steps < straight * 1.6 + 4) return [x, z];                                     // a fairly direct route, not stuck behind a barrier
      if (!fallback) fallback = [x, z];
    }
    return fallback || [BOUNDS.maxX - 1, BOUNDS.maxZ - 1];
  }

  // ---- effects ----
  function burst(x, y, z, color, n = 10, spd = 4, glow = false) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: glow, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo.bit, mat); m.position.set(x, y, z); scene.add(m);
      const a = Math.random() * Math.PI * 2, u = Math.random();
      bits.push({ m, vx: Math.cos(a) * spd * (0.4 + u), vy: 2 + Math.random() * 3 * (spd / 4), vz: Math.sin(a) * spd * (0.4 + u), life: 0.5 + Math.random() * 0.5 });
    }
  }
  // Nyx's rage: every enemy on the field goes up in a hot red flash. Bosses and mission commanders take a heavy hit instead, so a full bar can't skip a boss fight
  function rage(x, z) {
    let n = 0;
    for (const e of enemies) {
      if (e.hp <= 0) continue; const ex = e.g.position.x, ez = e.g.position.z;
      if (e.kind === 'boss' || e.target) { e.hp -= e.max * 0.3; e.flash = 1; e.stun = Math.max(e.stun || 0, 1.2); }
      else { e.hp = 0; e.rage = true; n++; }
      burst(ex, 1.1, ez, 0xff2a2a, 20, 8, true); burst(ex, 1.1, ez, 0xffd6c0, 8, 4, true);
    }
    for (const b of bolts) scene.remove(b.m); bolts.length = 0;
    empLight.color.set(0xff2a2a); empLight.distance = 40; empLight.position.set(x, 3, z); empLight.intensity = 260;
    ctx.shake(0.8); ctx.sfx('rageBlast');
    return n;
  }
  function explode(x, z, size = 1) {
    const add = (m, o) => { scene.add(m); fx.push({ m, ...o, t: 0 }); };
    // white-hot core, orange fireball, red outer glow
    for (const [c, s0, s1, life, y] of [[0xffffff, 0.15, 0.55, 0.16, 1], [0xffb040, 0.2, 1.05, 0.4, 1.05], [0xff3a20, 0.3, 1.4, 0.55, 1.1]]) {
      const m = new THREE.Mesh(geo.sphere, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(x, y * size, z); m.scale.setScalar(s0 * size);
      add(m, { kind: 'ball', s0: s0 * size, s1: s1 * size, life });
    }
    const ring = new THREE.Mesh(geo.ring, new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.06, z); ring.scale.setScalar(0.3 * size);
    add(ring, { kind: 'ball', s0: 0.3 * size, s1: 2.4 * size, life: 0.5 });
    for (let i = 0; i < 4 + size * 3; i++) {
      const m = new THREE.Mesh(geo.sphere, new THREE.MeshStandardMaterial({ color: 0x2a2430, transparent: true, opacity: 0.7, depthWrite: false, roughness: 1 }));
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.6 * size;
      m.position.set(x + Math.cos(a) * r, (0.6 + Math.random()) * size, z + Math.sin(a) * r); m.scale.setScalar(0.25 * size);
      add(m, { kind: 'smoke', s0: 0.25 * size, s1: (0.7 + Math.random() * 0.5) * size, life: 0.9 + Math.random() * 0.6, vy: 0.8 + Math.random() });
    }
    burst(x, 1 * size, z, 0xffd060, Math.round(14 * size), 6 * Math.sqrt(size), true);
    burst(x, 1 * size, z, 0xff5030, Math.round(8 * size), 4 * Math.sqrt(size), true);
    const b = boomLights[boomIdx++ % boomLights.length];
    b.l.position.set(x, 1.6, z); b.i = 40 * size; b.t = 0.35; b.l.intensity = b.i;
    ctx.shake(Math.min(1.2, 0.25 * size)); ctx.sfx('boom', size);
  }
  function drop(x, z, kind, value = 1) {
    const n = kind === 'heal' ? 1 : kind === 'scrap' ? value : Math.min(kind === 'chip' && value > 500 ? 14 : 8, Math.max(1, Math.ceil(value / 6)));
    for (let i = 0; i < n; i++) {
      const v = kind === 'heal' ? 0 : kind === 'scrap' ? 1 : Math.floor(value / n) + (i < value % n ? 1 : 0);
      const m = new THREE.Mesh(kind === 'heal' ? geo.heal : kind === 'scrap' ? scrapGeo : geo.chip, kind === 'heal' ? healMat : kind === 'scrap' ? scrapMat : chipMat);
      if (kind === 'chip') m.scale.setScalar(0.8 + Math.min(1, v / 12) * 0.7);
      const a = Math.random() * Math.PI * 2, r = n > 1 ? 0.3 + Math.random() * 0.7 : 0;
      m.position.set(x + Math.cos(a) * r, 0.5, z + Math.sin(a) * r); scene.add(m);
      drops.push({ m, kind, value: v, life: kind === 'heal' ? 22 : Infinity, t: Math.random() * 6, sweep: false });
    }
  }

  const ionMat = new THREE.MeshBasicMaterial({ color: 0x9ffcff });
  const ionTrail = new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const pelletGeo = new THREE.SphereGeometry(0.045, 6, 4), ionGeo = new THREE.CapsuleGeometry(0.06, 0.25, 3, 6).rotateX(Math.PI / 2);
  const lootMat = new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffb020, emissiveIntensity: 2, metalness: 0.6, roughness: 0.3 });
  // stim kit: a small injector with a green glow band, carried and used with the heal key
  const stimBody = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 0.3, roughness: 0.35 });
  const stimGlow = new THREE.MeshStandardMaterial({ color: 0x4dff9a, emissive: 0x2dff7a, emissiveIntensity: 2.2 });
  const stimGeo = { body: new THREE.CylinderGeometry(0.07, 0.07, 0.34, 12), band: new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12), cap: new THREE.CylinderGeometry(0.05, 0.07, 0.07, 12), needle: new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), ring: new THREE.TorusGeometry(0.34, 0.025, 6, 28) };
  function dropStim(x, z) {
    const m = new THREE.Group(), inj = new THREE.Group(); m.add(inj);
    inj.add(new THREE.Mesh(stimGeo.body, stimBody));
    const band = new THREE.Mesh(stimGeo.band, stimGlow); inj.add(band);
    const cap = new THREE.Mesh(stimGeo.cap, stimGlow); cap.position.y = 0.2; inj.add(cap);
    const nd = new THREE.Mesh(stimGeo.needle, stimBody); nd.position.y = -0.23; inj.add(nd);
    inj.rotation.z = 0.5; m.scale.setScalar(1.35);
    const ring = new THREE.Mesh(stimGeo.ring, stimGlow); ring.rotation.x = Math.PI / 2; ring.position.y = -0.3; m.add(ring);
    m.position.set(x + (Math.random() - 0.5) * 0.6, 0.5, z + (Math.random() - 0.5) * 0.6); scene.add(m);
    drops.push({ m, kind: 'stim', value: 1, life: Infinity, t: Math.random() * 6, sweep: false, fullT: 0 });
  }
  // green rings and sparks around her when she uses a stim
  function stimFx(x, z) {
    for (const [d, s1] of [[0, 1.2], [0.12, 1.7]]) setTimeout(() => {
      if (!W) return;
      const ring = new THREE.Mesh(geo.ring, new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); ring.scale.setScalar(0.3);
      scene.add(ring); fx.push({ m: ring, kind: 'ball', s0: 0.3, s1, life: 0.55, t: 0 });
    }, d * 1000);
    burst(x, 1.1, z, 0x4dff9a, 16, 2.6, true); burst(x, 1.6, z, 0xd0ffe4, 8, 1.6, true);
  }
  // Kessler Tower: one floor at a time, stairs up once a floor is clear, the net key on the fifth
  function towerTick(M, p) {
    if (!M.floorOn) {
      M.floorOn = true; M.cleared = false; const F = TOWER_FLOORS[M.floor - 1];
      W.queue = F.q(M.tier).slice().reverse(); W.total = W.queue.length; W.spawnT = 1.4;
      ctx.banner(`Floor ${M.floor}: ${F.name}`, F.sub);
      if (M.floor === 5) { W.boss = { ...GUILD_BOSS, no: 1 }; W.phase = 'cut'; ctx.cutscene('boss', 1, () => { if (W) W.phase = 'fight'; }, W.boss); }
      return;
    }
    if (!M.cleared && !W.queue.length && !enemies.length && !marks.length) {
      M.cleared = true; ctx.sfx('waveClear'); ctx.saveNow();
      for (const o of drops) if (o.kind === 'chip' || o.kind === 'loot' || o.kind === 'scrap') o.sweep = true;
      if (M.floor < 5) { M.stairs.pad.visible = true; ctx.banner(`Floor ${M.floor} clear`, 'Take the stairs in the back right corner up'); }
      else { M.key.ready = true; M.key.m.visible = M.key.beam.visible = true; ctx.banner('Voss is down', 'Grab the net key'); }
    }
    if (M.cleared && M.floor < 5 && Math.hypot(p.x - M.stairs.x, p.z - M.stairs.z) < 1.1) nextFloor(M);
    if (M.key?.ready && !M.key.got && Math.hypot(p.x - M.key.x, p.z - M.key.z) < 1.4) { M.key.got = true; M.key.m.visible = M.key.beam.visible = false; ctx.sfx('loot'); }
  }
  function nextFloor(M) {
    let v = 0, sc = 0; for (const o of drops) { if (o.kind === 'chip') v += o.value; if (o.kind === 'scrap') sc += o.value; if (o.kind === 'loot') ctx.loot(o.item); if (o.kind === 'stim') ctx.addStim(); }
    if (sc) ctx.addScrap(sc); if (v) ctx.addChips(v);
    clear(); M.floor++; M.floorOn = false; M.stairs = null;
    buildArea(M); ctx.teleport(SPAWN.x, SPAWN.z); lastP = { x: SPAWN.x, z: SPAWN.z }; ctx.sfx('warp');
  }
  // the vault's server cores on Black Ice: her bullets wear them down
  function hitCore(c, dmg, x, z) {
    c.hp -= dmg; burst(x, 1.4, z, 0x8cffb0, 4, 3, true);
    c.mat.emissiveIntensity = 0.6 + 1.6 * Math.max(0, c.hp / c.max); c.mat.color.lerp(new THREE.Color(0xff4060), 0.04);
    if (c.hp <= 0) {
      c.dead = true; c.g.visible = false; const i = boxes.indexOf(c.box); if (i >= 0) boxes.splice(i, 1);
      explode(c.x, c.z, 1.5); burst(c.x, 1.6, c.z, 0x8cffb0, 26, 6, true);
      const n = W.mission.cores.filter(k => k.dead).length; if (n < 4) ctx.banner(`Server core ${n} of 4 down`, '');
    }
  }
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2050, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  const laserGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
  function laserOn(e, d, on) {
    if (!e.laser) { e.laser = new THREE.Mesh(laserGeo, laserMat); e.g.add(e.laser); }
    e.laser.visible = on; if (!on) return;
    const s = e.g.scale.x || 1, len = Math.max(0.5, d - 0.6) / s;
    e.laser.position.set(0.42, 1.06, len / 2 + 0.3); e.laser.scale.z = len;
  }
  // breakable cover on contract maps: enemy shots and walkers wear it down, then it falls apart
  const mx0 = e => Math.sign(e.vx) * Math.min(1, Math.abs(e.vx) / (e.speed || 1)), mz0 = e => Math.sign(e.vz) * Math.min(1, Math.abs(e.vz) / (e.speed || 1));
  function coverAt(x, z) {
    for (const c of W?.mission?.cover || []) { const b = c.box; if (!c.dead && x > b.x0 - 0.15 && x < b.x1 + 0.15 && z > b.z0 - 0.15 && z < b.z1 + 0.15) return c; }
    return null;
  }
  function hitCover(c, dmg, x, z) {
    if (c.dead) return;
    c.hp -= dmg;
    const col = c.meshes[0].material.color.getHex();
    burst(x, Math.min(c.h, 1.1) * 0.7, z, col, 4, 2.5);
    if (!c.y0) c.y0 = c.meshes.map(m => m.position.y);
    const k = Math.max(0, c.hp / c.max), stage = k < 0.34 ? 2 : k < 0.67 ? 1 : 0;
    if (stage > c.stage) { // it sags and darkens as it takes damage
      c.stage = stage; const sc = stage === 2 ? 0.55 : 0.8;
      c.meshes[0].scale.y = sc; c.meshes[0].position.y = c.y0[0] * sc; c.meshes[0].material.color.multiplyScalar(0.72);
      for (let i = 1; i < c.meshes.length; i++) c.meshes[i].position.y = c.h * sc + 0.02;
      burst(c.x, c.h * sc, c.z, col, 10, 3);
    }
    if (c.hp <= 0) {
      c.dead = true; for (const m of c.meshes) m.visible = false;
      const i = boxes.indexOf(c.box); if (i >= 0) boxes.splice(i, 1);
      explode(c.x, c.z, Math.min(1.2, 0.5 + Math.max(c.w, c.d) * 0.12));
      burst(c.x, 0.6, c.z, col, 22, 5); ctx.pop('Cover destroyed', c.x, c.z);
    }
  }
  function dropLoot(x, z, item) {
    const m = new THREE.Group();
    m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), lootMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.04, 6, 30), lootMat); ring.rotation.x = Math.PI / 2; m.add(ring);
    m.position.set(x, 0.5, z + 1.2); scene.add(m);
    drops.push({ m, kind: 'loot', item, value: 0, life: Infinity, t: 0, sweep: false });
    ctx.banner('Rare drop!', `${item.name}. Walk over the gold relic to take it.`);
  }
  function fire(origin, dir, stats) {
    const G = stats.gun, n = G.pellets + stats.extra;
    const spread = G.spread ? G.spread * (1 + stats.extra * 0.15) : Math.min(0.13, 0.5 / n);
    const base = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < n; i++) {
      const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0) + (Math.random() - 0.5) * G.jitter * 2;
      const m = new THREE.Mesh(G.look === 'pellet' ? pelletGeo : G.look === 'ion' ? ionGeo : geo.bullet, G.look === 'ion' ? ionMat : bulletMat);
      if (G.look === 'slug') m.scale.set(1.4, 1.4, 1.6);
      m.position.set(origin.x, 1.15, origin.z); m.rotation.y = a; scene.add(m);
      const tr = new THREE.Mesh(geo.tracer, G.look === 'ion' ? ionTrail : tracerMat); tr.position.copy(m.position); tr.rotation.y = a;
      if (G.look === 'pellet') tr.scale.set(1, 1, 0.4); scene.add(tr);
      shots.push({ m, tr, vx: Math.sin(a) * G.speed, vz: Math.cos(a) * G.speed, life: G.life, dmg: stats.dmg * G.dmg, pierce: G.pierce, hit: new Set() });
    }
    if (G.look !== 'ion') { // eject a brass casing to her right
      const c = new THREE.Mesh(geo.casing, casingMat);
      const rx = Math.cos(base), rz = -Math.sin(base);
      c.position.set(origin.x - dir.x * 0.1, 1.1, origin.z - dir.z * 0.1); scene.add(c);
      casings.push({ m: c, vx: -rx * (1.5 + Math.random()), vz: -rz * (1.5 + Math.random()), vy: 2 + Math.random(), life: 2.5, spin: 10 + Math.random() * 10 });
      if (casings.length > 40) { scene.remove(casings[0].m); casings.shift(); }
    }
  }

  const missionApi = p => ({ p, enemies, sfx: ctx.sfx, banner: ctx.banner, nearHome, bar: (f, n) => ctx.bossBar(f, n), burst,
    spawnAt: (k, x, z, elite) => { const { kind, variant } = splitKind(k); x = Math.max(BOUNDS.minX + 1, Math.min(BOUNDS.maxX - 1, x)); marks.push({ m: spawnMark(x, z, false), kind, variant, elite: !!elite, t: 1.1, t0: 1.1 }); },
    addBox: (x, z, w, d) => { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; boxes.push(b); return b; },
    removeBox: b => { const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); } });
  function enemyShot(x, z, dx, dz, speed, dmg, big, fx, life) {
    ctx.sfx(big ? 'bossShot' : 'eshot', 1 / (1 + Math.hypot(x - lastP.x, z - lastP.z) * 0.12));
    const m = new THREE.Mesh(big ? geo.bigBolt : geo.bolt, big ? bossBoltMat : boltMat); m.position.set(x, 1.1, z); scene.add(m);
    const d = Math.hypot(dx, dz) || 1;
    if (fx?.stun) m.material = stunBoltMat; else if (fx?.bleed) m.material = bleedBoltMat;
    bolts.push({ m, vx: dx / d * speed, vz: dz / d * speed, life: life || 4, dmg, r: big ? 0.55 : 0.45, fx });
  }

  const shells = [];
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x3a2a20, emissive: 0xff7a2a, emissiveIntensity: 1.4 });
  const shellGeo = new THREE.SphereGeometry(0.22, 10, 8);
  function lob(x, z, dmg, from) {
    x = Math.max(BOUNDS.minX + 0.5, Math.min(BOUNDS.maxX - 0.5, x)); z = Math.max(BOUNDS.minZ + 0.5, Math.min(BOUNDS.maxZ - 0.5, z));
    const ring = spawnMark(x, z, false); ring.scale.setScalar(2.6);
    const m = new THREE.Mesh(shellGeo, shellMat); scene.add(m);
    shells.push({ m, ring, x, z, sx: from.g.position.x, sz: from.g.position.z, t: 0, dur: 1.1, dmg });
    ctx.sfx('bossShot', 0.8);
  }
  function updateShells(dt, p) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i]; s.t += dt; const k = Math.min(1, s.t / s.dur);
      s.m.position.set(s.sx + (s.x - s.sx) * k, 3.2 + Math.sin(k * Math.PI) * 5 - 3 * k, s.sz + (s.z - s.sz) * k);
      s.ring.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(s.t * 14));
      if (k >= 1) {
        explode(s.x, s.z, 1.1);
        if (Math.hypot(p.x - s.x, p.z - s.z) < 1.5) p.hurt(s.dmg, s.x, s.z);
        scene.remove(s.m); scene.remove(s.ring); shells.splice(i, 1);
      }
    }
  }
  function bossAI(e, dt, p, dx, dz, d) {
    const ai = e.ai, hp = e.hp / e.max;
    // three phases: from two thirds health it attacks faster, from one third it's enraged
    const ph = hp < 1 / 3 ? 3 : hp < 2 / 3 ? 2 : 1;
    if (ph > (ai.phase || 1)) {
      ai.phase = ph; ctx.shake(0.7); explode(e.g.position.x, e.g.position.z, 2.2);
      ctx.banner(ph === 3 ? `${e.name} is enraged` : `${e.name} is getting angry`, ph === 3 ? 'Its attacks come even faster now' : 'It attacks faster now'); ctx.sfx('bossRoar');
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; enemyShot(e.g.position.x + Math.sin(a) * 2, e.g.position.z + Math.cos(a) * 2, Math.sin(a), Math.cos(a), 6, e.def.dmg * 0.5, true); }
      e.g.userData.mat.emissive?.setHex(ph === 3 ? 0xff2040 : 0xff8a30); ai.mode = 'walk'; ai.t = 0.6;
    }
    dt *= ph === 3 ? 1.45 : ph === 2 ? 1.2 : 1;
    if (ai.mode === 'walk') ai.t -= dt * (ph - 1) * 0.5; // shorter breaks between attacks in later phases
    ai.t -= dt;
    if (ai.mode === 'walk') {
      const s = e.speed * (hp < 0.5 ? 1.3 : 1);
      e.vx = dx / d * s; e.vz = dz / d * s;
      if (ai.t <= 0) {
        const mv = (e.boss?.moves || BOSSES[0].moves), r = Math.random();
        ai.mode = r < 0.4 ? mv[0] : r < 0.7 ? mv[1] : mv[2];
        ai.t = { charge: 0.8, dive: 0.5, spiral: 2.6, spawn: 1.0, mortar: 1.8, sweep: 1.4, stomp: 0.9, blink: 1.3, fan: 1.5, pounce: 0.75, slash: 1.1, nova: 2.2, chain: 1.5, grid: 2.6 }[ai.mode] || 1.6; ai.k = 0; ai.fire = 0;
        if (['charge', 'dive', 'stomp', 'pounce', 'nova'].includes(ai.mode)) ctx.sfx('charge');
      }
    } else if (ai.mode === 'burst') { // rings of shots in every direction
      e.vx = e.vz = 0; ai.fire -= dt;
      if (ai.fire <= 0) {
        ai.fire = 0.45; const n = hp < 0.5 ? 18 : 14, off = ai.k * 0.2; ai.k++;
        for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; enemyShot(e.g.position.x + Math.sin(a) * 1.8, e.g.position.z + Math.cos(a) * 1.8, Math.sin(a), Math.cos(a), 6, e.def.dmg * 0.6, true); }
      }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'volley') { // aimed triple shots from both arm cannons
      e.vx = dx / d * e.speed * 0.3; e.vz = dz / d * e.speed * 0.3; ai.fire -= dt;
      if (ai.fire <= 0) {
        ai.fire = 0.3;
        for (const s of [-1, 1]) for (const sp of [-0.15, 0, 0.15]) {
          const a = Math.atan2(dx, dz) + sp, ox = Math.cos(e.g.rotation.y) * 1.75 * s, oz = -Math.sin(e.g.rotation.y) * 1.75 * s;
          enemyShot(e.g.position.x + ox, e.g.position.z + oz, Math.sin(a), Math.cos(a), 9, e.def.dmg * 0.5, false);
        }
      }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'charge') { // wind up, then rush at her
      if (ai.t > 0.25) { e.vx = e.vz = 0; e.parts.body.position.x = (Math.random() - 0.5) * 0.15; ai.dir = [dx / d, dz / d]; }
      else { e.parts.body.position.x = 0; e.vx = ai.dir[0] * 13; e.vz = ai.dir[1] * 13; }
      if (ai.t <= -0.55) { ai.mode = 'walk'; ai.t = 1.8; ctx.shake(0.4); }
    }
    else if (ai.mode === 'dive') { // the Hive Mother's quick lunge
      if (ai.t > 0.2) { e.vx = e.vz = 0; ai.dir = [dx / d, dz / d]; } else { e.vx = ai.dir[0] * 16; e.vz = ai.dir[1] * 16; }
      if (ai.t <= -0.4) { ai.mode = 'walk'; ai.t = 1.5; }
    } else if (ai.mode === 'spiral') { // two rotating streams of shots
      e.vx = dx / d * e.speed * 0.2; e.vz = dz / d * e.speed * 0.2; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = hp < 0.5 ? 0.06 : 0.085; ai.k++; for (const off of [0, Math.PI]) { const a = ai.k * 0.33 + off; enemyShot(e.g.position.x + Math.sin(a) * 1.4, e.g.position.z + Math.cos(a) * 1.4, Math.sin(a), Math.cos(a), 6.5, e.def.dmg * 0.45, true); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'spawn') { // opens the hangars: drones drop out around her
      e.vx = e.vz = 0;
      if (!ai.k) { ai.k = 1; const n = hp < 0.5 ? 5 : 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; marks.push({ m: spawnMark(e.g.position.x + Math.sin(a) * 2.6, e.g.position.z + Math.cos(a) * 2.6, false), ...splitKind(e.boss?.spawnKind || 'drone'), elite: false, t: 0.6, t0: 0.6 }); } W.total += n; }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2.4 + Math.random(); }
    } else if (ai.mode === 'mortar') { // lobs shells that land where she's standing
      e.vx = e.vz = 0; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = 0.4; const sp = ai.k++ ? 1.6 : 0; lob(p.x + (Math.random() - 0.5) * sp * 2, p.z + (Math.random() - 0.5) * sp * 2, e.def.dmg * 0.9, e); }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'sweep') { // a wide fan that sweeps across her
      e.vx = e.vz = 0; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = 0.05; const base = Math.atan2(dx, dz), a = base - 1.1 + (1 - ai.t / 1.4) * 2.2; enemyShot(e.g.position.x + Math.sin(a) * 2, e.g.position.z + Math.cos(a) * 2, Math.sin(a), Math.cos(a), 10, e.def.dmg * 0.45, false); }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'stomp') { // winds up, then slams out two rings
      e.vx = e.vz = 0;
      e.poseY = ai.t > 0 ? Math.sin(ai.t * 40) * 0.06 : 0;
      if (ai.t <= 0 && !ai.k) { ai.k = 1; explode(e.g.position.x, e.g.position.z, 1.4); for (const [n, sp, off] of [[20, 7, 0], [20, 5, 0.16]]) for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; enemyShot(e.g.position.x + Math.sin(a) * 2, e.g.position.z + Math.cos(a) * 2, Math.sin(a), Math.cos(a), sp, e.def.dmg * 0.55, true, { stun: true }); } }
      if (ai.t <= -0.6) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'blink') { // the Glitch Queen flickers out and reappears next to her
      e.vx = e.vz = 0;
      if (ai.t > 0.8) e.g.visible = Math.random() < 0.5;
      else if (!ai.k) { ai.k = 1; e.g.visible = true; const a = Math.random() * Math.PI * 2, r = 4.5;
        e.g.position.x = Math.max(BOUNDS.minX + 2, Math.min(BOUNDS.maxX - 2, p.x + Math.sin(a) * r)); e.g.position.z = Math.max(BOUNDS.minZ + 2, Math.min(BOUNDS.maxZ - 2, p.z + Math.cos(a) * r));
        burst(e.g.position.x, 1.5, e.g.position.z, 0xff4fa8, 20, 6, true); ctx.sfx('parry');
        for (let i = 0; i < 12; i++) { const b = i / 12 * Math.PI * 2; enemyShot(e.g.position.x + Math.sin(b), e.g.position.z + Math.cos(b), Math.sin(b), Math.cos(b), 5.5, e.def.dmg * 0.45, true); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 1.6 + Math.random(); e.g.visible = true; }
    } else if (ai.mode === 'fan') { // three fast aimed fans
      e.vx = dx / d * e.speed * 0.3; e.vz = dz / d * e.speed * 0.3; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = 0.45; for (let i = -3; i <= 3; i++) { const a = Math.atan2(dx, dz) + i * 0.12; enemyShot(e.g.position.x + Math.sin(a), e.g.position.z + Math.cos(a), Math.sin(a), Math.cos(a), 11, e.def.dmg * 0.4, false); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    }
    else if (ai.mode === 'pounce') { // Razorback crouches, then leaps through her: the hit stuns and bleeds
      if (ai.t > 0.3) { e.vx = e.vz = 0; e.poseY = -0.15; ai.dir = [dx / d, dz / d]; }
      else { e.poseY = 0.25; e.vx = ai.dir[0] * 17; e.vz = ai.dir[1] * 17; }
      if (ai.t <= -0.45) { e.poseY = 0; ai.mode = 'walk'; ai.t = 1.4 + Math.random() * 0.6; ctx.shake(0.3); }
    } else if (ai.mode === 'slash') { // closes in and rakes the air with blade arcs that make her bleed
      e.vx = dx / d * e.speed * 1.4; e.vz = dz / d * e.speed * 1.4; ai.fire -= dt;
      if (ai.fire <= 0 && d < 6.5) { ai.fire = 0.36; ai.k++; const base = Math.atan2(dx, dz), side = ai.k % 2 ? 1 : -1;
        for (let i = 0; i < 9; i++) { const a = base + side * (i / 8 - 0.5) * 1.6; enemyShot(e.g.position.x + Math.sin(a) * 1.2, e.g.position.z + Math.cos(a) * 1.2, Math.sin(a), Math.cos(a), 12, e.def.dmg * 0.4, false, { bleed: true }, 0.45); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 1.8 + Math.random(); }
    } else if (ai.mode === 'nova') { // the Saint charges up and lets out three slow rings of static that stun
      e.vx = e.vz = 0; ai.fire -= dt;
      if (ai.fire <= 0 && ai.k < 3) { ai.fire = 0.6; const n = 16, off = ai.k * 0.2; ai.k++;
        burst(e.g.position.x, 1.6, e.g.position.z, 0xffe94a, 14, 5, true);
        for (let i = 0; i < n; i++) { if (i % 4 === ai.k % 4) continue; const a = off + i / n * Math.PI * 2; enemyShot(e.g.position.x + Math.sin(a) * 1.6, e.g.position.z + Math.cos(a) * 1.6, Math.sin(a), Math.cos(a), 4.6, e.def.dmg * 0.45, true, { stun: true }); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'chain') { // forked lightning thrown straight at her
      e.vx = dx / d * e.speed * 0.3; e.vz = dz / d * e.speed * 0.3; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = 0.12; ai.k++; const a = Math.atan2(dx, dz) + Math.sin(ai.k * 1.7) * 0.28;
        enemyShot(e.g.position.x + Math.sin(a) * 1.2, e.g.position.z + Math.cos(a) * 1.2, Math.sin(a), Math.cos(a), 13, e.def.dmg * 0.35, false, ai.k % 3 === 0 ? { stun: true } : null); }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2 + Math.random(); }
    } else if (ai.mode === 'grid') { // Aegis-7 locks down the floor with a turning cross of laser fire
      e.vx = e.vz = 0; ai.fire -= dt;
      if (ai.fire <= 0) { ai.fire = hp < 0.5 ? 0.09 : 0.12; ai.k++; for (let q = 0; q < 4; q++) { const a = ai.k * 0.06 + q * Math.PI / 2; enemyShot(e.g.position.x + Math.sin(a) * 2.2, e.g.position.z + Math.cos(a) * 2.2, Math.sin(a), Math.cos(a), 8, e.def.dmg * 0.4, false); } }
      if (ai.t <= 0) { ai.mode = 'walk'; ai.t = 2.2 + Math.random(); }
    }
    if (hp < 0.5 && !ai.called) { ai.called = true; const [bk, bn0] = e.boss?.backup || ['drone', 6], bn = Math.ceil(bn0 / 2); for (let i = 0; i < bn; i++) W.queue.unshift(bk); W.total += bn; ctx.banner('It called for backup', ''); }
    ctx.bossBar(hp, e.name);
  }

  // update everything; p = { x, z, hurt(dmg, fromX, fromZ) }
  let pickN = 0, pickT = 0;
  let combo = 0, lastKill = -9, slowT = 0, lastP = { x: 0, z: 0 };
  function update(dt, p, stats) {
    if (!W) return;
    lastP = p;
    W.time = (W.time || 0) + dt; slowT = Math.max(0, slowT - dt);
    const edt = slowT > 0 ? dt * 0.45 : dt; // enemies and their shots slow down in bullet time
    const t = performance.now() / 1000;
    pad.material.opacity = 0.5 + Math.sin(t * 3) * 0.3;
    if (env) env.update(t, dt);
    for (const l of lampPool) if (l.userData.flicker) l.intensity = l.userData.i * (Math.random() < 0.06 ? 0.2 : 1);
    // wave flow
    if (W.phase === 'intro') { W.t -= dt; if (W.t <= 0) startWave(); }
    else if (W.phase === 'fight') {
      W.spawnT -= dt;
      const maxAlive = W.endless ? Math.min(40, 14 + W.n * 2) : 10 + W.n;
      if (W.queue.length && W.spawnT <= 0 && enemies.length + marks.length < maxAlive) {
        W.spawnT = Math.max(0.3, 1.15 - W.n * 0.06) * ({ swarm: 0.4, rush: 0.25, elite: 1.6, heavy: 1.3 }[W.type] || 1);
        const { kind, variant, elite } = splitKind(W.queue.pop());
        const [x, z] = spawnPoint(p.x, p.z, kind === 'boss');
        marks.push({ m: spawnMark(x, z, kind === 'boss'), kind, variant, elite, t: kind === 'boss' ? 1.6 : 0.9, t0: kind === 'boss' ? 1.6 : 0.9 });
      }
      if (W.mission) {
        const M = W.mission;
        if (M.type === 'tower') towerTick(M, p);
        else { M.spawnT -= dt; if (M.spawnT <= 0 && enemies.length + marks.length < M.cap) { M.spawnT = M.every; missionSpawn(M); } }
        const r = M.tick(dt, missionApi(p)); if (r !== 'run') missionEnd(r === 'win');
      } else if (!W.queue.length && !enemies.length && !marks.length) {
        W.phase = 'clear'; W.t = W.endless ? 6 : BREAK; ctx.onWaveClear(W.n, W.endless); ctx.sfx('waveClear');
        if (W.tutorial) { W.tutorial = false; ctx.onTutorialDone?.(); }
        if (W.endless) ctx.onEndlessWave?.(W.n); else { ctx.save.wave = W.n + 1; ctx.save.best = Math.max(ctx.save.best || 0, W.n); }
        for (const o of drops) if (o.kind === 'chip' || o.kind === 'loot' || o.kind === 'scrap') o.sweep = true;
        ctx.banner(`Wave ${W.n} cleared`, '');
        ctx.saveNow();
      }
    } else if (W.phase === 'clear') {
      W.t -= dt;
      if (W.t <= 0) nextWave();
    }

    debrisTick(dt);
    // spawn marks
    for (let i = marks.length - 1; i >= 0; i--) {
      const k = marks[i]; k.t -= dt; k.m.scale.setScalar(1 + (k.t0 - k.t) * 1.2); k.m.material.opacity = 0.3 + 0.6 * Math.abs(Math.sin(k.t * 12));
      if (k.t <= 0) {
        const B = k.kind === 'boss' ? W.boss || { ...BOSSES[0], no: 1, full: BOSSES[0].name } : null;
        const V = k.variant && VARIANTS[k.variant];
        let def = V ? { ...KINDS[k.kind], ...V.def } : KINDS[k.kind]; const S = scaleNow(); if (W.mission) { S.hp *= W.mission.hpMul || 1; S.dmg *= W.mission.dmgMul || 1; } def = { ...def, dmg: def.dmg * S.dmg };
        if (k.elite) def = { ...def, dmg: def.dmg * 1.4, r: def.r * 1.25, chips: def.chips.map(c => c * 3), xp: def.xp * 2, scrap: [1, def.scrap[1] + 1, def.scrap[2] + 2] };
        if (B) def = { ...def, r: B.r, dmg: def.dmg * 1.35 };
        if (stage && !W.mission) { const D = stage.diff; def = { ...def, chips: def.chips.map(c => Math.round(c * (0.8 + 0.2 * D))), xp: Math.round(def.xp * (0.8 + 0.2 * D)) }; }
        const e = makeEnemyModel(k.kind, KINDS, { elite: k.elite, boss: B?.id, skin: V?.skin }); e.g.position.set(k.m.position.x, 0, k.m.position.z); scene.add(e.g);
        const bossNo = W.n / BOSS_EVERY;
        const hp = Math.ceil(B ? def.hp * B.hp * S.hp * 1.3 * (1 + 0.08 * (bossNo - 1)) : def.hp * S.hp * (k.elite ? 3 : 1));
        enemies.push({ ...e, kind: k.kind, def, hp, max: hp, speed: def.speed * (1 + Math.min(40, S.level) * 0.02), cd: 0.6, fireT: def.fire ? 1 + Math.random() * def.fire : 0, flash: 0, t: Math.random() * 6, strafe: Math.random() < .5 ? 1 : -1, vx: 0, vz: 0, ai: { mode: 'walk', t: 2.5 }, elite: k.elite, boss: B, name: B ? B.full : '', variant: k.variant || null });
        enemies[enemies.length - 1].fx = statusFx(k.kind, k.variant, k.elite, S.level, B);
        if (B) enemies[enemies.length - 1].speed *= B.speed; else if (k.elite) enemies[enemies.length - 1].speed *= 1.1;
        { const en = enemies[enemies.length - 1], M = W.mission;
          if (M?.core) en.tgtObj = Math.random() < 0.55;
          if (k.target) { en.target = true; en.hp = en.max = Math.round(22 * (6 + 4 * M.tier) * Math.sqrt(S.hp)); en.name = 'COMMANDER'; en.g.scale.setScalar(1.6); en.def = { ...en.def, r: en.def.r * 1.3, dmg: en.def.dmg * 1.3 }; } }
        if (k.kind === 'boss') { explode(k.m.position.x, k.m.position.z, 1.3); ctx.shake(0.8); }
        scene.remove(k.m); marks.splice(i, 1);
      }
    }

    // enemies
    for (const e of enemies) {
      e.t += edt; e.cd -= edt;
      if (e.ebleed?.t > 0) { e.ebleed.t -= edt; e.hp -= e.ebleed.dps * edt; if (Math.random() < edt * 10) burst(e.g.position.x, 0.8 + Math.random() * 0.8, e.g.position.z, 0xff2040, 2, 1.5, false); }
      if (e.dis?.t > 0) { e.dis.t -= edt; e.dis.k -= edt; e.hp -= e.dis.dps * edt; e.flash = Math.max(e.flash, 0.2);
        if (e.dis.k <= 0) { e.dis.k = 0.55 + Math.random() * 0.4; shed(e, 1); if (e.kind !== 'boss' && Math.random() < 0.35) drop(e.g.position.x, e.g.position.z, 'scrap', 1); } }
      if (e.stun > 0) { // stunned by the EMP: frozen, twitching, sparking
        e.stun -= edt; e.vx = e.vz = 0;
        e.g.rotation.z = Math.sin(e.t * 60) * 0.04;
        if (Math.random() < edt * 8) burst(e.g.position.x + (Math.random() - 0.5) * e.def.r, 0.6 + Math.random() * 1.2, e.g.position.z + (Math.random() - 0.5) * e.def.r, 0x9ff4ff, 2, 2, true);
        e.flash = Math.max(e.flash, 0.35 + 0.3 * Math.sin(e.t * 30)); e.g.userData.mat.emissiveIntensity = e.flash * 1.5;
        if (e.stun <= 0) e.g.rotation.z = 0;
        continue;
      }
      const O = W.mission?.core, aimObj = e.tgtObj && O && O.hp > 0, T = aimObj ? O : p;
      const dx = T.x - e.g.position.x, dz = T.z - e.g.position.z, d = Math.hypot(dx, dz) || 1;
      if (e.target) ctx.bossBar(e.hp / e.max, 'COMMANDER');
      if (e.kind === 'boss') bossAI(e, edt, p, dx, dz, d);
      else {
        let mx = dx / d, mz = dz / d;
        if (e.kind === 'gunner' && d < e.def.range) {
          const back = d < e.def.range - 2 ? -0.6 : 0;
          mx = mx * back + (-dz / d) * e.strafe * 0.8; mz = mz * back + (dx / d) * e.strafe * 0.8;
          if (Math.random() < dt * 0.3) e.strafe *= -1;
        }
        if (e.kind !== 'drone' && !(e.kind === 'gunner' && d < e.def.range && lineClear(e.g.position.x, e.g.position.z, T.x, T.z, 0.1))) {   // walkers steer around barriers instead of pushing into them
          e.navT = (e.navT || 0) - edt; if (e.navT <= 0) { e.navT = 0.15 + Math.random() * 0.1; e.navD = navDir(e.g.position.x, e.g.position.z, T.x, T.z, e.def.r * 0.9); }
          if (e.navD) { mx = e.navD[0]; mz = e.navD[1]; }
        }
        // ease toward the new heading so they turn smoothly instead of snapping
        const ease = Math.min(1, edt * 7); e.sx = (e.sx ?? mx) + (mx - (e.sx ?? mx)) * ease; e.sz = (e.sz ?? mz) + (mz - (e.sz ?? mz)) * ease;
        const sl = Math.hypot(e.sx, e.sz); const kx = sl > 1 ? e.sx / sl : e.sx, kz = sl > 1 ? e.sz / sl : e.sz;
        e.vx = kx * e.speed; e.vz = kz * e.speed;
        if (e.def.charge) { // enforcers wind up, then charge in a straight line
          e.chT = (e.chT ?? 2.5 + Math.random() * 2) - edt;
          if (e.ch > 0) { e.ch -= edt; if (e.ch > 0.5) { e.vx = e.vz = 0; e.chDir = [dx / d, dz / d]; e.parts.body.position.x = (Math.random() - 0.5) * 0.08; } else { e.parts.body.position.x = 0; e.vx = e.chDir[0] * 9; e.vz = e.chDir[1] * 9; } }
          else if (e.chT <= 0 && d > 2.5 && d < 10) { e.ch = 1.0; e.chT = 4 + Math.random() * 2; ctx.sfx('charge'); }
        }
        if (e.aimT > 0 || !e.speed) e.vx = e.vz = 0; // snipers hold still while aiming
      }
      const px0 = e.g.position.x, pz0 = e.g.position.z;
      let nx = px0 + (e.vx + (e.kbx || 0)) * edt, nz = pz0 + (e.vz + (e.kbz || 0)) * edt;
      if (e.kbx || e.kbz) { const kd = Math.exp(-edt * 9); e.kbx *= kd; e.kbz *= kd; if (Math.abs(e.kbx) + Math.abs(e.kbz) < 0.05) e.kbx = e.kbz = 0; }
      for (const o of enemies) {
        if (o === e || o.kind === 'boss') continue;
        const ox = nx - o.g.position.x, oz = nz - o.g.position.z, od = Math.hypot(ox, oz), min = e.def.r + o.def.r;
        if (od > 0 && od < min) { nx += ox / od * (min - od) * 0.5; nz += oz / od * (min - od) * 0.5; }
      }
      e.bump = null;
      if (e.kind !== 'drone' && e.kind !== 'boss') { // walkers bump into walls; drones and bosses float over
        for (const b of boxes) {
          const cx = Math.max(b.x0, Math.min(nx, b.x1)), cz = Math.max(b.z0, Math.min(nz, b.z1));
          const ox = nx - cx, oz = nz - cz, od = Math.hypot(ox, oz);
          if (od < e.def.r && od > 1e-6) { nx += ox / od * (e.def.r - od); nz += oz / od * (e.def.r - od); if (b.cover) e.bump = b.cover; }
        }
      }
      // the data core is solid for everything, drones included: they stop at its edge and attack it there
      if (O && O.hp > 0 && W.mission.type === 'defend') {
        const ox = nx - O.x, oz = nz - O.z, od = Math.hypot(ox, oz), min = O.r + e.def.r;
        if (od < min) { const k = od > 1e-6 ? od : 1; nx = O.x + (od > 1e-6 ? ox / k : 1) * min; nz = O.z + (od > 1e-6 ? oz / k : 0) * min; }
      }
      const pad2 = e.kind === 'boss' ? 2 : 0;
      e.g.position.x = Math.min(BOUNDS.maxX - pad2, Math.max(BOUNDS.minX + pad2, nx));
      e.g.position.z = Math.min(BOUNDS.maxZ - pad2, Math.max(BOUNDS.minZ + pad2, nz));
      // fluid motion: everything turns smoothly toward its target, legs step with real speed, drones bank into their turns
      const want = Math.atan2(dx, dz), spd = edt > 0 ? Math.hypot(e.g.position.x - px0, e.g.position.z - pz0) / edt : 0;
      e.spd = (e.spd ?? spd) + (spd - (e.spd ?? spd)) * Math.min(1, edt * 10);
      { let df = want - e.g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); const turn = e.kind === 'boss' ? 2.5 : e.kind === 'brute' ? 5 : e.kind === 'drone' ? 9 : 8; e.yawV = df * Math.min(1, edt * turn); e.g.rotation.y += e.yawV; }
      if (e.kind === 'boss') { e.parts.ring.rotation.z += dt * 1.5; if (e.ai?.mode === 'walk') e.poseY = 0; e.poseS = (e.poseS ?? 0) + ((e.poseY || 0) - (e.poseS ?? 0)) * Math.min(1, edt * 14); e.parts.body.position.y = (e.boss?.fly ? 0.5 : 0) + Math.sin(e.t * 2) * (e.boss?.fly ? 0.2 : 0.08) + e.poseS; } // the pounce crouch and leap now show instead of being overwritten
      if (e.parts.crown) e.parts.crown.rotation.y += edt * 3;
      if (e.s0 == null) { e.s0 = e.g.scale.x; e.popT = 0; }
      if (e.popT < 1) { e.popT = Math.min(1, e.popT + edt * 3.5); const k = e.popT, b = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); e.g.scale.setScalar(e.s0 * b); } // spawn in with a little overshoot
      const fwd = e.vx * Math.sin(e.g.rotation.y) + e.vz * Math.cos(e.g.rotation.y), side = e.vx * Math.cos(e.g.rotation.y) - e.vz * Math.sin(e.g.rotation.y);
      if (e.kind === 'drone') { e.parts.body.position.y = e.def.y + Math.sin(e.t * 4) * 0.12; e.parts.ring.rotation.z += edt * 4; for (const r of e.parts.rotors) r.rotation.z += edt * 40;
        const k = Math.min(1, edt * 6); e.parts.body.rotation.x += (Math.max(-0.35, Math.min(0.35, fwd * 0.08)) - e.parts.body.rotation.x) * k; e.parts.body.rotation.z += (Math.max(-0.4, Math.min(0.4, -side * 0.08 - e.yawV * 4)) - e.parts.body.rotation.z) * k; }
      if (e.parts.radar) e.parts.radar.rotation.y += edt * 2;
      if (e.parts.legs) { const mv = Math.min(1, e.spd / Math.max(0.5, e.speed || 1)); e.gait = (e.gait || 0) + e.spd * edt * (e.kind === 'brute' ? 2.2 : 3.4); e.legA = (e.legA ?? 0) + (mv - (e.legA ?? 0)) * Math.min(1, edt * 8);
        const s = Math.sin(e.gait) * 0.55 * e.legA; e.parts.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? s : -s; });
        if (e.parts.body && e.kind !== 'boss' && !(e.ch > 0.5)) { if (e.by0 == null) e.by0 = e.parts.body.position.y; e.parts.body.position.y = e.by0 + Math.abs(Math.cos(e.gait)) * (e.kind === 'brute' ? 0.07 : 0.045) * e.legA; e.parts.body.rotation.z = Math.sin(e.gait) * (e.kind === 'brute' ? 0.06 : 0.03) * e.legA; } }
      e.flash = Math.max(0, e.flash - dt * 8); e.g.userData.mat.emissiveIntensity = e.flash * 1.5;
      // walkers stuck against breakable cover smash at it
      if (e.bump && !e.bump.dead && e.cd <= 0 && !(d < e.def.r + (aimObj ? O.r + 0.25 : 0.35))) { e.cd = 0.8; hitCover(e.bump, e.def.dmg, e.g.position.x + mx0(e) * e.def.r, e.g.position.z + mz0(e) * e.def.r); }
      if (d < e.def.r + (aimObj ? O.r + 0.25 : 0.35) && e.cd <= 0) { e.cd = 0.8; if (aimObj) { if (O.shield) burst(O.x, 1.2, O.z, 0x7fe8ff, 6, 3, true); else { O.hp -= e.def.dmg; burst(O.x, 1.2, O.z, 0xff4060, 6, 3); } } else p.hurt(e.def.dmg, e.g.position.x, e.g.position.z, e.ai?.mode === 'pounce' ? { stun: true, bleed: true } : e.fx); }
      if (e.def.snipe) { // a red laser locks on for a moment, then one fast, hard shot
        if (e.aimT > 0) {
          e.aimT -= edt; laserOn(e, d, true);
          if (e.aimT <= 0) { laserOn(e, d, false); enemyShot(e.g.position.x + dx / d * 0.6, e.g.position.z + dz / d * 0.6, dx, dz, 16, e.def.dmg, false, e.fx?.bleed ? { bleed: true } : null); e.fireT = e.def.fire * (0.8 + Math.random() * 0.4); }
        } else { e.fireT -= edt; if (e.fireT <= 0 && d < e.def.range + 2) { e.aimT = 0.85; ctx.sfx('charge'); } }
      } else if (e.def.fire) {
        e.fireT -= edt;
        if (e.fireT <= 0 && d < e.def.range + 3) {
          e.fireT = e.def.fire * (0.8 + Math.random() * 0.4);
          enemyShot(e.g.position.x + dx / d * 0.5, e.g.position.z + dz / d * 0.5, dx, dz, 7.5, e.def.dmg, false, e.fx?.bleed ? { bleed: true } : null);
          if (e.def.burst) { e.burstLeft = e.def.burst - 1; e.burstT = 0.13; }
        }
        if (e.burstLeft > 0) { e.burstT -= edt; if (e.burstT <= 0) { e.burstT = 0.13; e.burstLeft--; enemyShot(e.g.position.x + dx / d * 0.5, e.g.position.z + dz / d * 0.5, dx + (Math.random() - 0.5) * d * 0.08, dz + (Math.random() - 0.5) * d * 0.08, 8, e.def.dmg, false); } }
      }
    }

    // player bullets
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.life -= dt;
      s.m.position.x += s.vx * dt; s.m.position.z += s.vz * dt; if (s.tr) s.tr.position.copy(s.m.position);
      for (const c of W?.mission?.cores || []) if (!c.dead && s.life > 0 && Math.hypot(s.m.position.x - c.x, s.m.position.z - c.z) < c.r + 0.15) { hitCore(c, s.dmg, s.m.position.x, s.m.position.z); s.life = 0; }
      let dead = s.life <= 0 || insideBox(s.m.position.x, s.m.position.z, boxes) ||
        s.m.position.x < BOUNDS.minX - 2 || s.m.position.x > BOUNDS.maxX + 2 || s.m.position.z < BOUNDS.minZ - 2 || s.m.position.z > BOUNDS.maxZ + 2;
      if (!dead) for (const e of enemies) {
        if (s.hit.has(e)) continue;
        if (Math.hypot(s.m.position.x - e.g.position.x, s.m.position.z - e.g.position.z) < e.def.r + 0.12) {
          e.hp -= s.dmg; e.flash = 1; s.hit.add(e);
          if (s.pierce > 0) s.pierce--; else dead = true;
          const push = e.kind === 'boss' ? 0 : e.kind === 'brute' ? 0.0012 : 0.006;
          e.g.position.x += s.vx * push; e.g.position.z += s.vz * push;
          burst(s.m.position.x, 1.1, s.m.position.z, 0xffe0a0, 4, 3, true); ctx.sfx('hit'); ctx.onHit?.(e.g.position.x, e.g.position.z, s.dmg);
          if (dead) break;
        }
      }
      if (dead) { if (s.life > 0) burst(s.m.position.x, 1.1, s.m.position.z, 0xffd080, 2, 2, true); scene.remove(s.m); if (s.tr) scene.remove(s.tr); shots.splice(i, 1); }
    }
    // deaths
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp > 0) continue;
      const { x, z } = e.g.position;
      if (e.dis) shed(e, e.kind === 'boss' ? 6 : 4);
      const size = { drone: 0.8, gunner: 1, brute: 1.6, boss: 2.4 }[e.kind];
      explode(x, z, e.rage ? size * 1.5 : size);
      if (e.kind === 'boss') { setTimeout(() => W && explode(x + 1.5, z - 1, 1.6), 180); setTimeout(() => W && explode(x - 1.2, z + 1.2, 1.8), 380); }
      burst(x, 1, z, 0x3a3546, 8, 3);
      // combos: kills less than COMBO_WINDOW seconds apart chain together and multiply the rewards
      combo = W.time - lastKill <= COMBO_WINDOW ? combo + 1 : 1; lastKill = W.time;
      const mult = comboMult(combo); ctx.onCombo(combo, mult);
      if (stats.slowmo && combo === 5) { slowT = 3; ctx.banner('Bullet time', ''); }
      const [a, b] = e.def.chips; let val = a + Math.floor(Math.random() * (b - a + 1));
      if (e.kind === 'boss') val = 1000 + 250 * (W.n / BOSS_EVERY - 1) + Math.floor(Math.random() * 200);
      if (stats.lucky && Math.random() < 0.2) { val *= 2; ctx.pop('Double chips', x, z); }
      drop(x, z, 'chip', Math.round(val * stats.chipMul * mult));
      if (e.kind === 'boss') { const r = ctx.rollRare(); if (r) dropLoot(x, z, r); }
      { const [ch, lo, hi] = e.def.scrap; if (Math.random() < Math.min(1, ch * stats.scrapMul)) drop(x, z, 'scrap', Math.round((lo + Math.floor(Math.random() * (hi - lo + 1))) * (e.kind === 'boss' ? stats.bossScrap : 1))); }
      if (stats.chain) for (const o of enemies) { if (o !== e && o.hp > 0 && Math.hypot(o.g.position.x - x, o.g.position.z - z) < 2.8) { o.hp -= 3 * stats.dmg; o.flash = 1; } }
      if (Math.random() < (e.kind === 'brute' || e.kind === 'boss' ? 1 : W.endless ? 0.2 : 0.09)) drop(x, z, 'heal'); // endless: health drops much more often
      // stim kits: elites and bosses always drop one, brutes and gunners sometimes
      if (e.elite || e.kind === 'boss' || Math.random() < (e.kind === 'brute' ? 0.25 : e.kind === 'gunner' ? 0.12 : 0)) dropStim(x, z);
      scene.remove(e.g); enemies.splice(i, 1); W.kills++;
      ctx.addXp(Math.round(e.def.xp * mult), x, z); ctx.onKill(e.kind);
      if (e.kind === 'boss') { ctx.bossBar(null); ctx.save.lastBoss = e.boss?.id; ctx.onBossDown(W.n / BOSS_EVERY, e.boss);
        for (const o of enemies) if (o !== e) o.hp = 0; // its army falls with it
        W.queue.length = 0; for (const k of marks) scene.remove(k.m); marks.length = 0; for (const b of bolts) scene.remove(b.m); bolts.length = 0; }
      if (e.elite) ctx.pop('Elite down', x, z + 0.8);
      if (e.target) { W.mission.targetDown = true; explode(x, z, 2); ctx.bossBar(null); }
    }
    // enemy shots
    for (let i = bolts.length - 1; i >= 0; i--) {
      const s = bolts[i]; s.life -= edt;
      s.m.position.x += s.vx * edt; s.m.position.z += s.vz * edt;
      let dead = s.life <= 0 || s.m.position.x < BOUNDS.minX - 3 || s.m.position.x > BOUNDS.maxX + 3 || s.m.position.z < BOUNDS.minZ - 3 || s.m.position.z > BOUNDS.maxZ + 3;
      const pd = Math.hypot(s.m.position.x - p.x, s.m.position.z - p.z);
      let swept = false; // a heavy swing deflects every shot inside its long, wide arc
      if (!dead && p.sweep && pd < s.r + p.sweep.r) { let da = Math.atan2(s.m.position.x - p.x, s.m.position.z - p.z) - p.sweep.face; da = Math.atan2(Math.sin(da), Math.cos(da)); swept = Math.abs(da) < p.sweep.arc; }
      if (!dead && ((p.parry > 0 && pd < s.r + 1.0) || swept)) { // parried: send it back harder, aimed at the nearest enemy
        let tx = -s.vx, tz = -s.vz, best = Infinity;
        for (const e of enemies) { const d = Math.hypot(e.g.position.x - s.m.position.x, e.g.position.z - s.m.position.z); if (d < best) { best = d; tx = e.g.position.x - s.m.position.x; tz = e.g.position.z - s.m.position.z; } }
        const l = Math.hypot(tx, tz) || 1;
        s.m.material = ionMat;
        shots.push({ m: s.m, tr: null, vx: tx / l * 20, vz: tz / l * 20, life: 1.2, dmg: Math.max(3, s.dmg * 0.4) * stats.dmg, pierce: 1, hit: new Set() });
        bolts.splice(i, 1); burst(s.m.position.x, 1.1, s.m.position.z, 0x9ffcff, 8, 4, true); ctx.onParry(s.m.position.x, s.m.position.z);
        continue;
      }
      if (!dead && insideBox(s.m.position.x, s.m.position.z, boxes)) { dead = true; const c = coverAt(s.m.position.x, s.m.position.z); if (c) hitCover(c, s.dmg, s.m.position.x, s.m.position.z); }
      if (!dead && pd < s.r) { p.hurt(s.dmg, s.m.position.x - s.vx, s.m.position.z - s.vz, s.fx); dead = true; }
      { const O = W?.mission?.core; if (!dead && O && O.hp > 0 && Math.hypot(s.m.position.x - O.x, s.m.position.z - O.z) < O.r + 0.3) { if (O.shield) burst(s.m.position.x, s.m.position.y, s.m.position.z, 0x7fe8ff, 4, 2, true); else O.hp -= s.dmg; dead = true; } }
      if (dead) { burst(s.m.position.x, 1.1, s.m.position.z, 0xff4060, 4, 2); scene.remove(s.m); bolts.splice(i, 1); }
    }
    pickT -= dt; if (pickT <= 0) pickN = 0;
    // drops: chips never disappear; after a wave they fly to her
    for (let i = drops.length - 1; i >= 0; i--) {
      const o = drops[i]; o.life -= dt; o.t += dt;
      o.m.rotation.y += dt * 3; o.m.position.y = 0.45 + Math.sin(o.t * 4) * 0.08;
      const dx = p.x - o.m.position.x, dz = p.z - o.m.position.z, d = Math.hypot(dx, dz);
      // health and stims stay put until she walks over them; chips, scrap and loot drift to her
      if (o.kind === 'stim') { o.m.children[1].scale.setScalar(1 + Math.sin(o.t * 5) * 0.12); o.fullT -= dt; }
      if ((d < stats.magnet && o.kind !== 'heal' && o.kind !== 'stim') || o.sweep) { const k = Math.min(1, dt * ((o.sweep ? 22 : 14) / Math.max(0.4, d))); o.m.position.x += dx * k; o.m.position.z += dz * k; }
      if (d < 0.55 && o.kind === 'stim') {
        if (ctx.addStim()) { ctx.sfx('stimPick'); scene.remove(o.m); drops.splice(i, 1); }
        else if (o.fullT <= 0) { ctx.pop('Stims full', o.m.position.x, o.m.position.z); o.fullT = 3; }
        continue;
      }
      if (d < 0.55) {
        if (o.kind === 'chip') { ctx.addChips(o.value); ctx.sfx('chip', pickN++); pickT = 0.4; } else if (o.kind === 'scrap') { ctx.addScrap(o.value); ctx.sfx('scrap'); } else if (o.kind === 'loot') { ctx.loot(o.item); ctx.sfx('loot'); } else { ctx.heal(25); ctx.sfx('heal'); }
        scene.remove(o.m); drops.splice(i, 1); continue;
      }
      if (o.life <= 0) { scene.remove(o.m); drops.splice(i, 1); } else if (o.life < 4) o.m.visible = Math.floor(o.life * 8) % 2 === 0;
    }
    // particles, casings, blasts
    updateShells(edt, p);
    for (let i = pulses.length - 1; i >= 0; i--) {
      const q = pulses[i]; q.t += dt; if (q.t < 0) { q.m.visible = false; continue; } q.m.visible = true;
      const k = Math.min(1, q.t / (q.slash ? 0.2 : 0.42)); q.m.scale.setScalar(q.slash ? 0.8 + k * 0.3 : 0.2 + k * q.r); q.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1) { scene.remove(q.m); pulses.splice(i, 1); }
    }
    empLight.intensity = Math.max(0, empLight.intensity - dt * 160);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life -= dt; b.vy -= 12 * dt;
      b.m.position.x += b.vx * dt; b.m.position.y = Math.max(0.04, b.m.position.y + b.vy * dt); b.m.position.z += b.vz * dt;
      if (b.life <= 0) { scene.remove(b.m); bits.splice(i, 1); }
    }
    for (let i = casings.length - 1; i >= 0; i--) {
      const c = casings[i]; c.life -= dt;
      if (c.m.position.y > 0.03 || c.vy > 0) {
        c.vy -= 14 * dt; c.m.position.x += c.vx * dt; c.m.position.z += c.vz * dt; c.m.position.y += c.vy * dt;
        c.m.rotation.x += c.spin * dt; c.m.rotation.z += c.spin * 0.6 * dt;
        if (c.m.position.y < 0.03) { c.m.position.y = 0.03; if (Math.abs(c.vy) > 1.5) { c.vy = -c.vy * 0.35; c.vx *= 0.5; c.vz *= 0.5; } else { c.vy = 0; c.m.rotation.x = Math.PI / 2; } }
      }
      if (c.life <= 0) { scene.remove(c.m); casings.splice(i, 1); }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.life), e = 1 - Math.pow(1 - k, 3);
      f.m.scale.setScalar(f.s0 + (f.s1 - f.s0) * e);
      f.m.material.opacity = (f.kind === 'smoke' ? 0.7 : 1) * (1 - k);
      if (f.vy) f.m.position.y += f.vy * dt;
      if (k >= 1) { scene.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); }
    }
    for (const b of boomLights) { if (b.t > 0) { b.t -= dt; b.l.intensity = Math.max(0, b.i * b.t / 0.35); } else b.l.intensity = 0; }
  }

  function nextWave() { if (!W || W.phase !== 'clear') return; W.n++; announce(W.n); }
  function status() {
    if (!W) return null;
    if (W.mission) { const M = W.mission; return { mission: true, name: M.name, obj: M.status(), n: W.n, phase: W.phase, left: enemies.length, t: W.t, boss: false, type: 'Contract', lvl: areaLevel() }; }
    const left = W.phase === 'fight' ? W.queue.length + enemies.length + marks.length : 0;
    if (W.time - lastKill > COMBO_WINDOW && combo) { combo = 0; ctx.onCombo(0, 1); }
    return { n: W.n, endless: !!W.endless, phase: W.phase, left, total: W.total || 0, t: W.t, boss: isBossWave(W.n), slow: slowT > 0, type: W.type === 'boss' ? 'Boss' : WAVE_TYPES[W.type]?.label.split(':')[0] || '', lvl: areaLevel() };
  }
  function nearHome(x, z) { return Math.hypot(x - HOME.x, z - (HOME.z + 0.5)) < 1.3; }
  function leave() {
    let v = 0, sc = 0; for (const o of drops) { if (o.kind === 'chip') v += o.value; if (o.kind === 'scrap') sc += o.value; if (o.kind === 'loot') ctx.loot(o.item); if (o.kind === 'stim') ctx.addStim(); }
    if (sc) ctx.addScrap(sc); // nothing on the ground is lost
    if (v) ctx.addChips(v);
    clear(); W = null;
  }

  const enemyList = () => enemies.map(e => ({ x: e.g.position.x, z: e.g.position.z, kind: e.kind, target: !!e.target }));
  function setShadows(on) { moon.castShadow = on; }
  return { startTutorial, tutorial: () => !!W?.tutorial, stage: () => stage, enterMission, mission: () => W?.mission || null, theme: () => area?.theme, emp, rage, melee, stimFx, dropStim, setShadows, area: () => area, enemyList, scene, bounds: BOUNDS, boxes, spawn: SPAWN, home: HOME, enter, clear, update, fire, status, nearHome, leave, nextWave, bossModel };
}
