// Contracts: special missions taken from the Contracts tab on her PC. Each one has its own
// hand-built map (set dressing from a combat theme, plus a fixed layout) and its own goal.
import * as THREE from 'three';
import { canvasTex } from './world.js';

export const MISSIONS = {
  hack: { name: 'Ghost in the Grid', theme: 'downtown', seed: 7071, goal: 'Stand by the terminal while it hacks in',
    brief: 'Plug into a corporate terminal and keep the drones off you while it cracks the vault.' },
  defend: { name: 'Hold the Line', theme: 'docks', seed: 3141, goal: 'Keep the data core alive',
    brief: 'A smuggled data core is cooling at Pier 9. Keep it in one piece until the boat comes.' },
  hunt: { name: 'Cut the Head Off', theme: 'rooftop', seed: 2718, goal: 'Take down the target',
    brief: 'A drone commander is running the swarms from a rooftop bunker. End it.' },
  heist: { name: 'Data Heist', theme: 'sewer', seed: 1618, goal: 'Grab 3 data shards, then get back to the pad',
    brief: 'Three data shards were dumped in the old sewer. Find them and bring them out.' },
  escort: { name: 'Courier Run', theme: 'courier', seed: 9090, goal: 'Get the courier bot from the alley to the dock, then hold the drop while it unloads',
    brief: 'A courier bot is crossing Helix Square with something everyone wants. Make sure it arrives.' },
};
// the Net Guild's three entry jobs, offered by Dex once she's done all his work. They aren't on the regular board.
Object.assign(MISSIONS, {
  tower: { name: 'The Net Key', theme: 'tower', seed: 5150, guild: true, hideHome: true, goal: 'Climb the 5 floors of Kessler Tower and take the net key',
    brief: 'The guild wants the net key kept on the top floor of Kessler Tower. Every floor has its own security, and Chairman Voss guards the key himself.' },
  relay: { name: 'Ghost Signal', theme: 'rooftop', seed: 6060, guild: true, hideHome: true, goal: 'Upload the guild worm at 3 relay dishes before the trace finds you',
    brief: 'Stand at each relay dish on the Skyline Roofs until the worm uploads. The city traces you the whole time, so keep moving.' },
  breach: { name: 'Black Ice', theme: 'sewer', seed: 4242, guild: true, goal: 'Destroy 4 server cores, then get out before the vault seals',
    brief: 'A corporate data vault hides under the old drains. Shoot out its 4 server cores, then run for the door before it locks you in.' },
});
export const MISSION_IDS = Object.keys(MISSIONS).filter(k => !MISSIONS[k].guild);
export const GUILD_JOBS = ['tower', 'relay', 'breach'];

// Procedural Net Guild ops from Dex, once she's a member: a goal type from the contract set,
// a corporate target, a codename, a difficulty and some security modifiers
export const OP_DIFFS = [
  { name: 'Routine', lv: -1, tier: 1, mods: 0, pay: 1, color: '#8cff3a' },
  { name: 'Risky', lv: 1, tier: 2, mods: 1, pay: 1.35, color: '#3fe6f0' },
  { name: 'Dangerous', lv: 4, tier: 2, mods: 1, pay: 1.9, color: '#ffbf2e' },
  { name: 'Black ICE', lv: 8, tier: 3, mods: 2, pay: 2.8, color: '#ff4fa8' },
  { name: 'Zero Day', lv: 13, tier: 3, mods: 3, pay: 4, color: '#ff3050' },
];
export const OP_MODS = {
  ice: { name: 'Black ICE', desc: 'Many more elite enemies' },
  swarm: { name: 'Swarm protocol', desc: 'Enemies arrive faster and in bigger numbers' },
  sec: { name: 'Corporate security', desc: 'Security drones, guards, snipers and enforcers' },
  trace: { name: 'Fast trace', desc: 'Less time on every timer' },
  hard: { name: 'Hardened shells', desc: 'Enemies have 30% more health' },
  hunter: { name: 'Hunter-killers', desc: 'Enemies hit 20% harder' },
};
const OP_CORPS = ['Kessler Dynamics', 'Helix Corp', 'Axiom Systems', 'Vanta Biotech', 'Orbital Media', 'Nakamura Grid', 'Sable Bank', 'Ironveil Security'];
const OP_A = ['Glass', 'Hollow', 'Silent', 'Cold', 'Neon', 'Broken', 'Velvet', 'Paper', 'Static', 'Midnight', 'Rust', 'Quiet'];
const OP_B = ['Viper', 'Lotus', 'Lantern', 'Halo', 'Cipher', 'Orchid', 'Wolf', 'Tide', 'Moth', 'Needle', 'Crown', 'Echo'];
const OP_TYPES = {
  hack: c => `Jack into a ${c} terminal and hold the ring while Dex's crack eats through their firewall.`,
  heist: c => `${c} dumped three encrypted shards in the drains. Grab them before their cleaners do.`,
  relay: c => `Plant guild worms on three ${c} relay dishes before their trace lands on you.`,
  breach: c => `A ${c} data vault sits under the old drains. Kill its four server cores and get out before it seals.`,
  escort: c => `Walk a guild courier bot full of stolen ${c} code across the plaza to the drop.`,
  defend: c => `Dex is pulling ${c} files through a portable uplink. Keep it alive until the download finishes.`,
  hunt: c => `A ${c} sysadmin runs their drone swarms from a rooftop bunker. Pull the plug on them, permanently.`,
};
export function makeOp(plevel, diff, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const D = OP_DIFFS[diff], type = pick(Object.keys(OP_TYPES)), corp = pick(OP_CORPS);
  const pool = Object.keys(OP_MODS).filter(k => !(k === 'trace' && !['relay', 'breach'].includes(type)));
  const mods = []; while (mods.length < D.mods && pool.length) mods.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  const level = Math.max(1, plevel + D.lv);
  const chips = Math.round((450 + 55 * level) * D.pay / 10) * 10;
  return { id: 'op' + Date.now().toString(36) + Math.floor(rnd() * 1e5), type, corp, name: `Op ${pick(OP_A)} ${pick(OP_B)}`, brief: OP_TYPES[type](corp), diff, level, tier: D.tier, mods,
    pay: { chips, scrap: Math.round((8 + level * 0.6) * D.pay), inf: Math.round((10 + level * 0.4) * D.pay), xp: Math.round((300 + level * 60) * D.pay), rare: diff >= 3 ? 1 : diff >= 2 ? 0.4 : 0 } };
}
// three on offer: a mix of easier and harder jobs, always with at least one of the two hardest
export function opBoard(plevel, rnd = Math.random) {
  const hard = rnd() < 0.4 ? 4 : 3, a = rnd() < 0.5 ? 0 : 1, b = Math.min(hard - 1, a + 1 + Math.floor(rnd() * 2));
  return [a, b, hard].sort((x, y) => x - y).map(d => makeOp(plevel, d, rnd));
}
const rep = (k, n) => Array.from({ length: n }, () => k);
// Kessler Tower: what each floor throws at her (spawn order is first to last)
export const TOWER_FLOORS = [
  { name: 'Lobby', sub: 'White security drones', q: t => rep('drone:sec', 8 + t * 2) },
  { name: 'Open-plan offices', sub: 'Corporate guards with burst rifles', q: t => [...rep('gunner:guard', 6 + t), ...rep('drone:sec', 2)] },
  { name: 'Server farm', sub: 'Snipers in the dark. Move when you see a red laser', q: t => [...rep('gunner:sniper', 4 + t), ...rep('gunner:guard', 3)] },
  { name: 'Executive floor', sub: 'Chrome enforcers that charge at you', q: t => [...rep('brute:enforcer', 2 + Math.floor(t / 2)), ...rep('gunner:guard', 3), ...rep('gunner:sniper', 2)] },
  { name: 'Penthouse', sub: 'Chairman Voss keeps the net key here', q: () => ['boss'] },
];
const TIER_NAMES = ['Easy', 'Risky', 'Deadly'];
export const tierName = t => TIER_NAMES[t - 1] || 'Deadly';

// ---- the layouts ----
function labelTex(text, c) {
  return canvasTex(256, 64, (x, w, h) => { x.fillStyle = 'rgba(6,4,12,.85)'; x.fillRect(0, 0, w, h); x.strokeStyle = c; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6); x.font = '700 30px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, w / 2, h / 2 + 2); });
}
function floatLabel(g, text, c, x, y, z) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(text, c), transparent: true, depthTest: false })); s.scale.set(2, 0.5, 1); s.position.set(x, y, z); s.renderOrder = 9; g.add(s); return s;
}
function barrier(K, x, z, w, d, h = 1.1, c = 0x3a3a48, trim = 0xffbf2e) {
  const a = K.box(w, h, d, K.std({ color: c, roughness: 0.6, metalness: 0.4 }), x, h / 2, z);
  const b = K.box(w * 1.01, 0.08, d * 1.01, K.glow(trim, 1.2), x, h + 0.02, z);
  return { box: K.solid(x, z, w, d), meshes: [a, b], x, z, w, d, h };
}
// cover that enemies can shoot and smash apart: the street tracks its health
function breakable(M, piece, hp) { (M.cover ||= []).push({ ...piece, hp, max: hp, stage: 0 }); piece.box.cover = M.cover[M.cover.length - 1]; }
function crate(K, x, z, s = 1.2, c = 0x6a4a30) {
  K.box(s, s, s, K.std({ color: c, roughness: 0.8 }), x, s / 2, z);
  K.box(s * 1.02, 0.08, s * 0.3, K.std({ color: 0x2a2a30, metalness: 0.6 }), x, s * 0.75, z);
  K.solid(x, z, s, s);
}
function pillar(K, x, z, h = 6, c = 0x4a4a44) { K.box(1.1, h, 1.1, K.std({ color: c, roughness: 0.85 }), x, h / 2, z); K.box(1.3, 0.3, 1.3, K.std({ color: c }), x, 0.15, z); K.solid(x, z, 1.1, 1.1); }

function stairs(K, M, g, c) { // the way up: a lit stairwell in the back right corner, with a pad that lights up once the floor is clear
  K.box(3.2, 4, 0.6, K.std({ color: 0x1a1c24, metalness: 0.5 }), 12.5, 2, -11.6);
  for (let i = 0; i < 5; i++) K.box(2.6, 0.12, 0.5, K.std({ color: 0x4a4e5a, metalness: 0.4 }), 12.5, 0.35 + i * 0.6, -11.35 + i * 0.02);
  K.sign('STAIRS UP', c, 12.5, 4.6, -11.25, 3);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.05, 40), new THREE.MeshBasicMaterial({ color: 0x8cff3a, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(12.5, 0.04, -9.6); pad.visible = false; g.add(pad);
  M.stairs = { x: 12.5, z: -9.6, pad };
  K.anims.push(t => { if (pad.visible) pad.material.opacity = 0.5 + Math.sin(t * 6) * 0.35; });
}
const BUILD = {
  tower(K, M, g) {
    const F = M.floor || 1, wood = K.std({ color: 0x3a2a20, roughness: 0.6 }), white = K.std({ color: 0xe4e6ee, roughness: 0.35 }), metal = K.std({ color: 0x2a2e38, metalness: 0.7, roughness: 0.35 });
    const trims = [0, 0x3fe6f0, 0xe8ecff, 0x3fe6f0, 0xffc860, 0xff2040], tr = trims[F];
    if (F < 5) stairs(K, M, g, '#' + tr.toString(16).padStart(6, '0'));
    if (F === 1) { // lobby: reception desk, marble pillars, waiting sofas, planters
      K.box(6, 1.1, 1.2, white, 2, 0.55, -5.5); K.box(6.05, 0.08, 1.25, K.glow(tr, 1.4), 2, 1.12, -5.5); K.solid(2, -5.5, 6, 1.2);
      K.sign('KESSLER', '#3fe6f0', 2, 2.4, -5.9, 3.2);
      for (const [x, z] of [[-6, -1], [8, -1], [-6, 5.5], [8, 5.5]]) pillar(K, x, z, 6, 0xd8d8e0);
      for (const [x, z] of [[-11, 2], [12, 3.5]]) { K.box(3, 0.8, 1, K.std({ color: 0x5a6a80, roughness: 0.8 }), x, 0.4, z); K.solid(x, z, 3, 1); }
      for (const [x, z] of [[-1.5, 2], [4.5, 2], [1.5, 7.5]]) crate(K, x, z, 1.1, 0xd0d4dc);
    }
    if (F === 2) { // offices: rows of desks with low dividers
      for (const x of [-10, -4.5, 1, 6.5, 12]) for (const z of [-4.5, 1.5, 7]) {
        if (Math.hypot(x + 9, z + 7.9) < 4) continue;
        K.box(2.6, 0.75, 1.3, white, x, 0.38, z); K.box(2.6, 1.3, 0.1, K.std({ color: 0x4a5060, roughness: 0.9 }), x, 0.65, z - 0.65); K.box(0.6, 0.4, 0.05, K.glow(0x7ad8ff, 1), x, 0.98, z - 0.3); K.solid(x, z, 2.6, 1.4);
      }
    }
    if (F === 3) { // server farm: long racks with blinking lights
      for (const x of [-10.5, -5.5, -0.5, 4.5, 9.5]) for (const z of [-3, 5]) {
        if (Math.hypot(x + 9, z + 7.9) < 4.5) continue;
        K.box(1.2, 2.4, 4, metal, x, 1.2, z); K.solid(x, z, 1.2, 4);
        for (let i = 0; i < 6; i++) K.box(0.04, 0.05, 3.4, K.glow(i % 2 ? 0x3fe6f0 : 0x8cff3a, 1.6), x + 0.61, 0.4 + i * 0.35, z);
      }
    }
    if (F === 4) { // executive floor: a long boardroom table, leather sofas and gold statues
      K.box(7, 0.8, 2.2, wood, 1, 0.4, 0); K.box(7.05, 0.06, 2.25, K.glow(0xffc860, 1.1), 1, 0.82, 0); K.solid(1, 0, 7, 2.2);
      for (const [x, z, w, d] of [[-10, 4, 3, 1.1], [11, -4, 1.1, 3], [-4, 7.5, 3, 1.1]]) { K.box(w, 0.9, d, K.std({ color: 0x2a1a14, roughness: 0.4 }), x, 0.45, z); K.solid(x, z, w, d); }
      for (const [x, z] of [[-7, -4], [8, 5]]) { K.box(1, 0.6, 1, K.std({ color: 0x1a1a1e }), x, 0.3, z); K.cyl(0.3, 1.6, K.std({ color: 0xd8a830, metalness: 1, roughness: 0.25 }), x, 1.4, z, 10); K.solid(x, z, 1, 1); }
    }
    if (F === 5) { // penthouse: an open floor, a few black pillars and the vault pedestal with the key
      for (const [x, z] of [[-8, -3], [8, -3], [-8, 5], [8, 5]]) pillar(K, x, z, 6, 0x1e1a22);
      K.box(1.4, 1, 1.4, metal, 0, 0.5, -9); K.box(1.45, 0.06, 1.45, K.glow(0xff2040, 1.6), 0, 1.02, -9); K.solid(0, -9, 1.4, 1.4);
      const key = new THREE.Group(); key.position.set(0, 1.6, -9); g.add(key);
      const km = K.glow(0x3fe6f0, 2.6); key.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 24), km)); const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), km); shaft.position.y = -0.42; key.add(shaft);
      for (const y of [-0.55, -0.66]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.06), km); t.position.set(0.08, y, 0); key.add(t); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(0, 3.5, -9); g.add(beam);
      key.visible = beam.visible = false; M.key = { x: 0, z: -7.9, m: key, beam, got: false };
      K.anims.push((t, dt) => { key.rotation.y += dt * 2; key.position.y = 1.6 + Math.sin(t * 3) * 0.12; });
      floatLabel(g, 'NET KEY', '#3fe6f0', 0, 3.2, -9);
    }
    const lc = [0, 0xe8f0ff, 0xd8e0ff, 0x3fe6f0, 0xffc890, 0xff4060][F];
    for (const [x, z] of [[-15.5, -6], [15.5, -6], [-15.5, 6], [15.5, 6]]) K.lamp(x, z, lc, 4.5, F === 3 ? 10 : 15);
  },
  relay(K, M, g) {
    M.limit = Math.round((150 - M.tier * 10) * (M.traceMul || 1));
    M.relays = [[-11, 4], [11, -6], [2, 7.5]].map(([x, z], i) => {
      const base = K.std({ color: 0x3a3e4a, metalness: 0.6, roughness: 0.4 });
      K.box(1.2, 0.6, 1.2, base, x, 0.3, z); K.cyl(0.12, 2.4, base, x, 1.5, z, 8); K.solid(x, z, 1.2, 1.2);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), K.std({ color: 0xd0d4de, metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide })); dish.position.set(x, 2.7, z); dish.rotation.x = -1.1; g.add(dish);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), K.glow(0xff4fa8, 2.4)); tip.position.set(x, 3.2, z + 0.4); g.add(tip);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.15, 48), new THREE.MeshBasicMaterial({ color: 0x5a5a6a, transparent: true, opacity: 0.6, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.04, z); g.add(ring);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.18, side: THREE.DoubleSide })); fill.rotation.x = -Math.PI / 2; fill.position.set(x, 0.03, z); fill.scale.setScalar(0.001); g.add(fill);
      floatLabel(g, `RELAY ${i + 1}`, '#ff4fa8', x, 4.2, z);
      return { x, z, r: 2.0, need: 7 + M.tier, prog: 0, done: false, ring, fill, tip };
    });
    for (const [x, z] of [[-4, -3], [6, 2], [-8, -6], [12, 5], [-1, 3]]) crate(K, x, z, 1.3, 0x4a4e5a);
    for (const [x, z, c] of [[-14.6, 0, 0xff6fc0], [14.8, 2, 0x70e8ff], [4, -9.5, 0xa070ff], [-8, 9, 0xff6fc0]]) K.lamp(x, z, c, 4, 13);
  },
  breach(K, M, g) {
    M.cores = [[-11, -5], [11, -5], [-8, 6], [9, 6]].map(([x, z]) => {
      const grp = new THREE.Group(); grp.position.set(x, 0, z); g.add(grp);
      const metal = K.std({ color: 0x24282e, metalness: 0.8, roughness: 0.3 });
      { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.5, 16), metal); m.position.y = 0.25; grp.add(m); }
      const mat = new THREE.MeshStandardMaterial({ color: 0x60ff90, emissive: 0x40ff80, emissiveIntensity: 1.4, transparent: true, opacity: 0.6 });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 16, 1, true), mat); glass.position.y = 1.6; grp.add(glass);
      const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), K.glow(0xc0ffd0, 3)); heart.position.y = 1.6; grp.add(heart);
      { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 16), metal); m.position.y = 2.8; grp.add(m); }
      K.anims.push((t, dt) => { heart.rotation.y += dt * 2.5; });
      const box = K.solid(x, z, 1.6, 1.6);
      return { x, z, r: 1.0, hp: 60 + M.tier * 25, max: 60 + M.tier * 25, g: grp, mat, box, dead: false };
    });
    M.turrets = M.cores.map(c => [c.x + (c.x < 0 ? 2.2 : -2.2), c.z + (c.z < 0 ? 1.8 : -1.8)]);
    for (const [x, z] of [[-2, -2], [3, 3], [-4, 8], [5, -7]]) pillar(K, x, z, 6, 0x3a403a);
    floatLabel(g, 'EXIT', '#a070ff', -9, 3, -9.6);
    for (const [x, z, c] of [[-14.8, 0, 0x60ff70], [14.8, 0, 0x60ff70], [0, -9.5, 0xffb060], [0, 9.5, 0x60ff70]]) K.lamp(x, z, c, 3.2, 10);
  },
  hack(K, M, g) {
    const T = M.terminal = { x: 3, z: -1, r: 2.4 };
    // the terminal: a console with a big angled screen and a server rack wired to it
    K.box(1.4, 1.0, 0.8, K.std({ color: 0x20242e, metalness: 0.6, roughness: 0.4 }), T.x, 0.5, T.z);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(T.x, 1.45, T.z + 0.2); scr.rotation.x = -0.35; g.add(scr);
    K.box(1.4, 0.75, 0.1, K.std({ color: 0x14161c }), T.x, 1.45, T.z + 0.12).rotation.x = -0.35;
    K.box(0.9, 2.2, 0.8, K.std({ color: 0x1a1d26, metalness: 0.7 }), T.x + 1.7, 1.1, T.z - 0.4); K.solid(T.x + 1.7, T.z - 0.4, 0.9, 0.8);
    for (let i = 0; i < 6; i++) K.box(0.7, 0.05, 0.02, K.glow(i % 2 ? 0x3fe6f0 : 0x8cff3a, 1.6), T.x + 1.7, 0.4 + i * 0.3, T.z + 0.01);
    K.solid(T.x, T.z, 1.4, 0.8);
    const ring = new THREE.Mesh(new THREE.RingGeometry(T.r - 0.08, T.r, 48), new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(T.x, 0.03, T.z); g.add(ring);
    T.draw = (k, on) => { const c = cv.getContext('2d'); c.fillStyle = '#04060a'; c.fillRect(0, 0, 128, 64); c.fillStyle = on ? '#8cff3a' : '#ffbf2e'; c.font = '700 12px monospace'; c.fillText(on ? 'HACKING...' : 'STAND CLOSE', 8, 16); c.strokeStyle = '#3fe6f0'; c.strokeRect(8, 30, 112, 14); c.fillStyle = '#3fe6f0'; c.fillRect(10, 32, 108 * k, 10); c.fillStyle = '#fff'; c.fillText(Math.floor(k * 100) + '%', 54, 58); tex.needsUpdate = true; ring.material.color.set(on ? 0x8cff3a : 0x3fe6f0); };
    T.draw(0, false);
    floatLabel(g, 'TERMINAL', '#3fe6f0', T.x, 3.0, T.z);
    // a broken ring of low walls around it, with gaps to move through
    for (const [a, w] of [[0.3, 2.6], [1.9, 2.6], [3.4, 2.6], [4.9, 2.6]]) { const x = T.x + Math.sin(a) * 4.2, z = T.z + Math.cos(a) * 4.2, along = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)); barrier(K, x, z, along ? w : 0.5, along ? 0.5 : w); }
    for (const [x, z] of [[-6, 3], [-6.6, 4.2], [10, 4.5], [-3, -7], [11, -6.5], [11.8, -5.3]]) crate(K, x, z);
    for (const [x, z, c] of [[-1.5, -5.5, 0x70e8ff], [8, -5.5, 0xff6fc0], [-14.6, 2, 0xa070ff], [14.6, 2, 0x70e8ff]]) K.lamp(x, z, c, 4.2, 14);
  },
  defend(K, M, g) {
    const C = M.core = { x: 2, z: -8.4, r: 1.3, hp: 1, max: 1 };
    const core = new THREE.Group(); core.position.set(C.x, 0, C.z); g.add(core);
    const metal = K.std({ color: 0x2a3038, metalness: 0.8, roughness: 0.3 });
    { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 20), metal); m.position.y = 0.25; core.add(m); }
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.0, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x3fe6f0, emissive: 0x3fe6f0, emissiveIntensity: 1.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); glass.position.y = 1.5; core.add(glass);
    const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), K.glow(0x9ff4ff, 3)); heart.position.y = 1.5; core.add(heart);
    for (const y of [0.55, 2.5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 8, 28), metal); r.rotation.x = Math.PI / 2; r.position.y = y; core.add(r); }
    K.anims.push((t, dt) => { heart.rotation.y += dt * 2; heart.rotation.x += dt; glass.material.emissiveIntensity = 0.8 + Math.sin(t * 4) * 0.3 * (1.5 - C.hp / C.max); });
    C.mesh = core; K.solid(C.x, C.z, 2.2, 2.2);
    floatLabel(g, 'DATA CORE', '#3fe6f0', C.x, 3.6, C.z);
    // sandbag walls in an arc in front of the core
    // (enemies can shoot and smash all of this cover apart)
    for (const [x, z, w, d] of [[-3.5, -5.2, 3, 0.7], [2, -4.6, 2.4, 0.7], [7.5, -5.2, 3, 0.7], [-6, -8, 0.7, 2.4], [10, -8, 0.7, 2.4]]) breakable(M, barrier(K, x, z, w, d, 0.9, 0x6a5a40, 0xffa040), 120 + M.tier * 30);
    const cc = [0xa83a32, 0x2a5a9a, 0x3a7a4a];
    for (const [x, z, w, d, i] of [[-11, 2, 6, 2.5, 0], [12, 1, 2.5, 6, 1], [4, 5.5, 6, 2.5, 2]]) { const m = K.box(w, 2.6, d, K.std({ color: cc[i], roughness: 0.6, metalness: 0.5 }), x, 1.3, z); breakable(M, { box: K.solid(x, z, w, d), meshes: [m], x, z, w, d, h: 2.6 }, 260 + M.tier * 60); }
    for (const [x, z, c] of [[-5, -9, 0xffa040], [9, -9, 0xffa040], [14.6, -2, 0x70e8ff], [-14.6, -2, 0x70e8ff]]) K.lamp(x, z, c, 5, 16);
  },
  hunt(K, M, g) {
    M.lair = { x: 10.2, z: -6 };
    const wall = (x, z, w, d) => { K.box(w, 1.5, d, K.std({ color: 0x3a3646, roughness: 0.7 }), x, 0.75, z); K.box(w + 0.05, 0.08, d + 0.05, K.glow(0xff3050, 1.2), x, 1.52, z); K.solid(x, z, w, d); };
    // the commander's bunker: walls on three sides, a doorway facing west
    wall(9.5, -9.6, 8, 0.5); wall(9.5, -2.4, 8, 0.5); wall(13.5, -6, 0.5, 7.7);
    wall(5.5, -8.9, 0.5, 1.0); wall(5.5, -3.1, 0.5, 1.0); // a wide doorway, so the commander can come out after her instead of getting stuck inside
    K.box(1.6, 1.2, 1.6, K.std({ color: 0x5a5a66, metalness: 0.6 }), 10.5, 0.6, -8.3); K.solid(10.5, -8.3, 1.6, 1.6);
    K.box(1.6, 1.2, 1.6, K.std({ color: 0x5a5a66, metalness: 0.6 }), 10.5, 0.6, -3.7); K.solid(10.5, -3.7, 1.6, 1.6);
    K.sign('COMMAND', '#ff3050', 9.5, 3.2, -9.3, 3.2);
    for (const [x, z] of [[-3, -3], [0.5, 4.5], [-8, 3], [3.5, -6.5], [-11, -4]]) { K.box(1.4, 1.4, 1.4, K.std({ color: 0x4a4e5a, metalness: 0.5 }), x, 0.7, z); K.box(1.0, 0.1, 1.0, K.std({ color: 0x20222a }), x, 1.45, z); K.solid(x, z, 1.4, 1.4); }
    for (const [x, z, c] of [[2, -8.5, 0xff6fc0], [-14.6, 0, 0x70e8ff], [14.8, 6, 0xa070ff], [12.8, -6, 0xff3050]]) K.lamp(x, z, c, 3, 12);
  },
  heist(K, M, g) {
    // the drains are now a maze: a start room, a long main tunnel, side rooms and two locked security doors.
    // Order: shard in the west cistern, red keycard in the south pump room, red door to the north vault (shard + blue card), blue door to the east vault (last shard).
    const H = 2.4, T = 0.5;
    const wallT = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#5a5c54'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = `hsl(80,${5 + Math.random() * 6}%,${46 + Math.random() * 12}%)`; x.fillRect(c * 64 + (r % 2) * 32 - 32, r * 32 + 1, 62, 30); }
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .08})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      const gr = x.createLinearGradient(0, h * 0.7, 0, h); gr.addColorStop(0, 'rgba(30,50,20,0)'); gr.addColorStop(1, 'rgba(30,60,20,.55)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }, { repeat: [2, 1] });
    const conc = K.std({ color: 0xc8cabc, roughness: 0.85, map: wallT, emissive: 0xffffff, emissiveMap: wallT, emissiveIntensity: 0.1 });
    // the tops: a steel grating with a lit edge, so the solid parts read as solid from above
    const capT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#3a3e3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#20231f'; for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) x.fillRect(i * 16 + 3, k * 16 + 3, 10, 10); }, { repeat: [3, 3] });
    const trim = K.glow(0x60ff70, 0.9), capM = K.std({ color: 0x9aa098, map: capT, roughness: 0.6, metalness: 0.5 });
    M.walls = [];
    const wall = (x0, z0, x1, z1) => { // axis-aligned wall segment from (x0,z0) to (x1,z1)
      const ew = Math.abs(z1 - z0) < 0.01, w = ew ? Math.abs(x1 - x0) : T, d = ew ? T : Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      if (w < 0.05 || d < 0.05) return;
      const mats = [conc.clone(), capM.clone(), trim.clone()];
      const a = K.box(w, H, d, mats[0], x, H / 2, z), b = K.box(w + 0.06, 0.12, d + 0.06, mats[1], x, H + 0.06, z), c = K.box(ew ? w : 0.04, 0.05, ew ? 0.04 : d, mats[2], x, H - 0.25, ew ? z + T / 2 + 0.01 : z);
      K.solid(x, z, w, d);
      if (ew) M.walls.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z, mats, op: 1 });
    };
    const block = (x0, z0, x1, z1) => { // solid fill where there's no room: rock under a grimy cap
      const w = x1 - x0, d = z1 - z0; K.box(w, H, d, conc, (x0 + x1) / 2, H / 2, (z0 + z1) / 2); K.box(w, 0.1, d, capM, (x0 + x1) / 2, H + 0.05, (z0 + z1) / 2); K.solid((x0 + x1) / 2, (z0 + z1) / 2, w, d); };
    // outer shell
    wall(-15.75, -11.25, -15.75, 10.5); wall(15.75, -11.25, 15.75, 10.5); wall(-16, -11.25, 16, -11.25);
    // start room (north west): door south to the main tunnel
    wall(-5, -11.25, -5, -2); wall(-15.5, -2, -11.3, -2); wall(-8.7, -2, -5, -2);
    // north vault (north east), red door at x 10
    wall(5, -11.25, 5, -2); wall(5, -2, 8.7, -2); wall(11.3, -2, 15.5, -2);
    // the rock between them, north of the tunnel
    block(-4.75, -11, 4.75, -2.25);
    // west cistern (south west), open door north
    wall(-15.5, 2, -11.3, 2); wall(-8.7, 2, -5, 2); wall(-5, 2, -5, 10.5);
    // east vault (south east), blue door at x 10
    wall(5, 2, 8.7, 2); wall(11.3, 2, 15.5, 2); wall(5, 2, 5, 10.5);
    // short hallway south from the tunnel into the pump room
    wall(-4.75, 2, -1.2, 2); wall(1.2, 2, 4.75, 2); wall(-1.2, 2, -1.2, 4.5); wall(1.2, 2, 1.2, 4.5);
    wall(-2.5, 4.5, -1.2, 4.5); wall(1.2, 4.5, 2.5, 4.5); wall(-2.5, 4.5, -2.5, 10.5); wall(2.5, 4.5, 2.5, 10.5);
    block(-4.75, 2.25, -2.75, 10.5); block(2.75, 2.25, 4.75, 10.5); block(-2.45, 2.25, -1.45, 4.25); block(1.45, 2.25, 2.45, 4.25);
    // room signs on the walls
    floatLabel(g, 'EXTRACT', '#a070ff', -9, 2.6, -9.6);
    K.sign('CISTERN', '#60ff70', -12.8, 2.0, 2.27, 2.2); K.sign('PUMPS', '#60ff70', 0, 2.0, 4.77, 1.8);
    K.sign('VAULT A', '#ff3050', 13.4, 2.0, -1.73, 2.2); K.sign('VAULT B', '#3fa8ff', 13.4, 2.0, 2.27, 2.2);
    // locked security doors: heavy shutters with a coloured strip and a card reader
    const door = (col, x, z, label, side) => { // side: which way the reader faces (+1 south, -1 north)
      const grp = new THREE.Group(); g.add(grp); grp.position.set(x, 0, z);
      const plate = K.std({ color: 0x8a8e9a, roughness: 0.4, metalness: 0.6, emissive: col, emissiveIntensity: 0.06 });
      K.box(2.6, H, 0.32, plate, 0, H / 2, 0, grp);
      for (const y of [0.5, 1.2, 1.9]) K.box(2.62, 0.06, 0.34, K.std({ color: 0x15161b, metalness: 0.6 }), 0, y, 0, grp);
      const strip = K.box(2.2, 0.12, 0.36, K.glow(col, 2.2), 0, 1.55, 0, grp);
      K.box(0.3, 0.42, 0.12, K.std({ color: 0x18181e, metalness: 0.5 }), x + 1.75, 1.2, z + side * 0.31);
      const led = K.box(0.16, 0.08, 0.06, K.glow(col, 3), x + 1.75, 1.34, z + side * 0.38);
      for (const f of [1, -1]) { const lab = K.sign(label, '#' + col.toString(16).padStart(6, '0'), 0, 0.85, 0, 1.6); grp.add(lab); lab.position.set(0, 0.85, f * 0.18); lab.rotation.y = f > 0 ? 0 : Math.PI; }
      // it fades like a wall when she's behind it
      const mats = []; grp.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); } });
      M.walls.push({ x0: x - 1.3, x1: x + 1.3, z, mats, op: 1 });
      return { x, z, grp, strip, led, open: false, k: 0, box: null, col };
    };
    M.doors = { red: door(0xff3050, 10, -2, 'RED KEY', 1), blue: door(0x3fa8ff, 10, 2, 'BLUE KEY', -1) };
    // keycards: a thin card turning on a little lit plinth
    const card = (col, x, z) => {
      K.cyl(0.32, 0.5, K.std({ color: 0x2a2c30, metalness: 0.6, roughness: 0.4 }), x, 0.25, z, 16); K.cyl(0.34, 0.04, K.glow(col, 1.6), x, 0.5, z, 16);
      const c = new THREE.Group(); c.position.set(x, 1.05, z); g.add(c);
      K.box(0.36, 0.5, 0.025, K.std({ color: 0xe8e8f0, roughness: 0.3, metalness: 0.2 }), 0, 0, 0, c);
      K.box(0.37, 0.12, 0.03, K.glow(col, 2.4), 0, 0.14, 0, c);
      K.box(0.1, 0.08, 0.035, K.std({ color: 0xd8b040, metalness: 0.9, roughness: 0.3 }), -0.08, -0.06, 0, c);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.03, z); g.add(ring);
      K.anims.push((t, dt) => { c.rotation.y += dt * 1.6; c.position.y = 1.05 + Math.sin(t * 2.4 + x) * 0.07; ring.material.opacity = 0.35 + Math.sin(t * 4) * 0.15; });
      return { x, z, c, ring, got: false };
    };
    M.cards = { red: card(0xff3050, 0, 8.4), blue: card(0x3fa8ff, 7.2, -8.6) };
    // data shards: a cut crystal data core with a metal collar and gold contacts, hovering over a server cradle
    const shardM = new THREE.MeshPhysicalMaterial({ color: 0xff7fc4, emissive: 0xff3fa0, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1, transmission: 0.35, thickness: 0.4, transparent: true, opacity: 0.88 });
    const coreM = K.glow(0xffd0ec, 3.2), collarM = K.std({ color: 0x9aa0b0, metalness: 0.95, roughness: 0.25 }), goldM = K.std({ color: 0xd8b040, metalness: 1, roughness: 0.3 });
    const shard = (x, z, need) => {
      // cradle: a squat server block with vents and two arms that hold the shard
      const base = K.std({ color: 0x24262e, metalness: 0.6, roughness: 0.45 });
      K.box(0.9, 0.55, 0.9, base, x, 0.275, z); K.box(0.92, 0.04, 0.92, K.std({ color: 0x1c1c24, metalness: 0.7, roughness: 0.35 }), x, 0.56, z); const rim = K.glow(0xff4fa8, 1.6); for (const q of [-1, 1]) { K.box(0.94, 0.03, 0.03, rim, x, 0.585, z + q * 0.45); K.box(0.03, 0.03, 0.94, rim, x + q * 0.45, 0.585, z); }
      for (const s of [-1, 1]) { K.box(0.08, 0.7, 0.14, collarM, x + s * 0.34, 0.9, z); K.box(0.2, 0.06, 0.14, collarM, x + s * 0.27, 1.22, z); }
      for (let i = 0; i < 3; i++) K.box(0.6, 0.03, 0.02, K.std({ color: 0x0c0c10 }), x, 0.15 + i * 0.1, z + 0.46);
      K.solid(x, z, 0.9, 0.9);
      const s = new THREE.Group(); s.position.set(x, 1.15, z); g.add(s);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 6), shardM); top.position.y = 0.26; s.add(top);
      const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 6), shardM); s.add(mid);
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 6), shardM); bot.rotation.x = Math.PI; bot.position.y = -0.21; s.add(bot);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), coreM); core.scale.y = 2.2; s.add(core);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 6), collarM); s.add(collar);
      for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.012), goldM); const a = i / 6 * Math.PI * 2 + Math.PI / 6; p.position.set(Math.sin(a) * 0.17, -0.07, Math.cos(a) * 0.17); p.rotation.y = a; s.add(p); }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4fa8, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(x, 3.6, z); g.add(beam);
      K.anims.push((t, dt) => { s.rotation.y += dt * 1.2; s.position.y = 1.15 + Math.sin(t * 2.2 + x) * 0.06; core.material.emissiveIntensity = 2.6 + Math.sin(t * 5 + z) * 0.8; });
      return { x, z, m: s, beam, need, got: false };
    };
    M.shards = [shard(-11.5, 7.2, null), shard(12.4, -8.4, 'red'), shard(11.6, 7.6, 'blue')];
    // set dressing: crates in the tunnel and rooms, pipes along the tunnel, green work lights
    for (const [x, z] of [[-2.6, 0.9], [6.8, -0.8], [-12.6, -0.6], [13.4, 0.8], [-7, 8.6], [8, 8.4], [9.6, -6]]) crate(K, x, z, 1.0, 0x4a5a50);
    const pipe = K.std({ color: 0x4a5a50, roughness: 0.4, metalness: 0.7 });
    for (const y of [1.7, 2.05]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9.5, 10), pipe); p.rotation.z = Math.PI / 2; p.position.set(0, y, -1.95); g.add(p); }
    for (const [x, z, c] of [[-14.6, -10.3, 0x60ff70], [-14.6, 9.6, 0x60ff70], [0, 9.8, 0xffb060], [14.6, -10.3, 0xff3050], [14.6, 9.6, 0x3fa8ff], [0, 0, 0x60ff70]]) K.lamp(x, z, c, 2.2, 8);
  },
  escort(K, M, g) {
    // alley start, through the gap in the alley wall, across Helix Square, through the dock gate to the drop
    M.path = [[-14, 8], [-10, 7.5], [-8, 2], [-6, -1.6], [-3, -4.6], [3, -5], [5.6, -1], [6.5, 0.2], [10, 3], [13, 7]];
    M.slow = [[-6, -1.6, 2.2], [6.5, 0.2, 2.2]];            // the tight spots slow it down
    M.flank = [[-15, -6], [-12.5, 10.5], [-1, 10.5], [-5, -10.5], [2.5, -10.8], [5, 10.5], [14.5, -10], [10.5, 10.5], [16, 1]]; // side ways in for enemies
    const end = M.path[M.path.length - 1];
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 48), new THREE.MeshBasicMaterial({ color: 0x8cff3a, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(end[0], 0.03, end[1]); g.add(ring);
    floatLabel(g, 'DROP POINT', '#8cff3a', end[0], 2.8, end[1]);
    M.dropRing = ring;
    // the route: one smooth curve through the waypoints, painted on the ground as a worn courier lane
    const curve = new THREE.CatmullRomCurve3(M.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
    const N = 600, pts = curve.getSpacedPoints(N); M.curve = curve; M.len = curve.getLength();
    M.ptU = M.path.map(([x, z]) => { let bi = 0, bd = 1e9; pts.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi / N; });
    const ribbon = (w, mat, y, tile) => { const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) { const q = pts[i], t = curve.getTangentAt(i / N), nx = t.z, nz = -t.x, v = i / N * M.len / tile;
        pos.push(q.x + nx * w / 2, y, q.z + nz * w / 2, q.x - nx * w / 2, y, q.z - nz * w / 2); uv.push(0, v, 1, v);
        if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 2; g.add(m); return m; };
    const tex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    // 1. worn paint: soft edges, scuffs and gaps where the paint has worn off
    const paint = tex(128, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(30,60,90,0)'); gr.addColorStop(0.18, 'rgba(30,60,90,.55)'); gr.addColorStop(0.82, 'rgba(30,60,90,.55)'); gr.addColorStop(1, 'rgba(30,60,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(8,10,16,.35)'; for (const tx of [0.33, 0.67]) { c.lineWidth = 6 + Math.random() * 4; c.beginPath(); c.moveTo(w * tx, 0); for (let y = 0; y <= h; y += 32) c.lineTo(w * tx + Math.sin(y * 0.03) * 3, y); c.stroke(); }
      c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 5, Math.random() * 3, 0, 7); c.fill(); } });
    ribbon(1.9, new THREE.MeshBasicMaterial({ map: paint, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0.012, 6);
    // 2. light strips set into the ground along both edges, with soft glow and the odd dead section
    const strip = tex(128, 512, (c, w, h) => { for (const x0 of [0.1, 0.9]) { const gr = c.createLinearGradient(w * (x0 - 0.06), 0, w * (x0 + 0.06), 0); gr.addColorStop(0, 'rgba(63,230,240,0)'); gr.addColorStop(0.4, 'rgba(63,230,240,.35)'); gr.addColorStop(0.5, 'rgba(200,250,255,.9)'); gr.addColorStop(0.6, 'rgba(63,230,240,.35)'); gr.addColorStop(1, 'rgba(63,230,240,0)'); c.fillStyle = gr; c.fillRect(w * (x0 - 0.06), 0, w * 0.12, h); }
      c.globalCompositeOperation = 'destination-out'; for (let y = 0; y < h; y += 32) { c.fillStyle = 'rgba(0,0,0,1)'; c.fillRect(0, y + 18, w, 14); if (Math.random() < 0.18) c.fillRect(Math.random() < 0.5 ? 0 : w / 2, y, w / 2, 18); else if (Math.random() < 0.2) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(Math.random() < 0.5 ? 0 : w / 2, y, w / 2, 18); } } });
    ribbon(1.9, new THREE.MeshBasicMaterial({ map: strip, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }), 0.016, 4);
    // 3. soft chevrons that flow along the lane toward the drop
    const flow = tex(128, 256, (c, w, h) => { c.strokeStyle = 'rgba(140,255,58,.9)'; c.lineWidth = 10; c.lineCap = 'round'; c.shadowColor = '#8cff3a'; c.shadowBlur = 14; c.beginPath(); c.moveTo(w * 0.3, h * 0.62); c.lineTo(w * 0.5, h * 0.4); c.lineTo(w * 0.7, h * 0.62); c.stroke(); });
    const flowM = new THREE.MeshBasicMaterial({ map: flow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
    ribbon(0.7, flowM, 0.02, 2.4); K.anims.push((t, dt) => { flow.offset.y -= dt * 0.5; });
    M.flowM = flowM;
    // the courier: PIP, a four-legged parcel walker with an LED face, a strapped cargo pod and a beacon
    const bot = new THREE.Group(), body = new THREE.Group(); bot.add(body);
    const pearl = K.std({ color: 0xeeeaf6, roughness: 0.28, metalness: 0.35 }), lilac = K.std({ color: 0xa070ff, roughness: 0.4, metalness: 0.3 }), dark = K.std({ color: 0x1c1e28, roughness: 0.5, metalness: 0.6 }), joint = K.std({ color: 0x8a8e9c, roughness: 0.25, metalness: 0.9 });
    K.box(0.78, 0.42, 0.86, pearl, 0, 0, 0, body);                                  // cab
    K.box(0.8, 0.06, 0.88, lilac, 0, -0.17, 0, body);                               // trim band
    K.box(0.6, 0.12, 0.3, pearl, 0, 0.24, 0.22, body);                              // brow
    for (const sx of [-1, 1]) { K.box(0.06, 0.24, 0.5, dark, 0.4 * sx, 0, -0.05, body); const hl = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), K.glow(0xfff2c0, 2.4)); hl.position.set(0.27 * sx, -0.08, 0.435); body.add(hl); }
    // the face: a little screen that shows how PIP feels
    const fcv = document.createElement('canvas'); fcv.width = 128; fcv.height = 64; const ftex = new THREE.CanvasTexture(fcv); ftex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshBasicMaterial({ map: ftex, toneMapped: false })); face.position.set(0, 0.06, 0.446); body.add(face);
    K.box(0.56, 0.3, 0.02, dark, 0, 0.06, 0.428, body);
    let faceState = '';
    const drawFace = st => { if (st === faceState) return; faceState = st; const c = fcv.getContext('2d'); c.fillStyle = '#05070c'; c.fillRect(0, 0, 128, 64);
      const col = st === 'hurt' || st === 'scared' ? '#ff5070' : st === 'work' ? '#ffbf2e' : '#8cff3a'; c.strokeStyle = c.fillStyle = col; c.lineWidth = 6; c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = 8;
      const eye = (x) => { if (st === 'happy') { c.beginPath(); c.arc(x, 36, 11, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
        else if (st === 'blink') { c.beginPath(); c.moveTo(x - 11, 32); c.lineTo(x + 11, 32); c.stroke(); }
        else if (st === 'hurt') { c.beginPath(); c.moveTo(x - 9, 22); c.lineTo(x + 9, 32); c.lineTo(x - 9, 42); c.stroke(); }
        else if (st === 'scared') { c.beginPath(); c.arc(x, 32, 10, 0, 7); c.stroke(); c.beginPath(); c.arc(x, 34, 3, 0, 7); c.fill(); }
        else if (st === 'work') { for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x - 10 + i * 10, 32, 3, 0, 7); c.fill(); } }
        else if (st === 'love') { c.beginPath(); c.moveTo(x, 42); c.bezierCurveTo(x - 16, 30, x - 8, 16, x, 26); c.bezierCurveTo(x + 8, 16, x + 16, 30, x, 42); c.fill(); }
        else { c.beginPath(); c.arc(x, 32, 8, 0, 7); c.fill(); } };
      if (st === 'hurt') { eye(40); c.save(); c.translate(128, 0); c.scale(-1, 1); eye(40); c.restore(); } else { eye(40); eye(88); }
      if (st === 'scared') { c.fillStyle = '#7ad8ff'; c.shadowColor = '#7ad8ff'; c.beginPath(); c.arc(112, 18, 5, 0, 7); c.fill(); }
      ftex.needsUpdate = true; };
    drawFace('happy');
    // four jointed legs, stepping in diagonal pairs
    const legs = [];
    for (const [lx, lz] of [[-0.36, 0.3], [0.36, 0.3], [-0.36, -0.32], [0.36, -0.32]]) {
      const hip = new THREE.Group(); hip.position.set(lx, -0.12, lz); body.add(hip);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), joint); hip.add(ball);
      const upper = new THREE.Group(); hip.add(upper); upper.rotation.z = lx < 0 ? 0.55 : -0.55;
      K.box(0.07, 0.34, 0.08, lilac, 0, -0.17, 0, upper);
      const knee = new THREE.Group(); knee.position.y = -0.34; upper.add(knee);
      knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), joint)); knee.rotation.z = lx < 0 ? -1.0 : 1.0;
      K.box(0.06, 0.34, 0.06, dark, 0, -0.17, 0, knee);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 12), dark); foot.position.y = -0.35; knee.add(foot);
      legs.push({ hip, upper, knee, side: lx < 0 ? -1 : 1, ph: (lx < 0) === (lz > 0) ? 0 : Math.PI });
    }
    // cargo pod on its back: a rounded drum with glowing bands, two straps and a shipping label
    const pod = new THREE.Group(); pod.position.set(0, 0.4, -0.12); body.add(pod);
    const crateM = K.std({ color: 0x2a1a10, emissive: 0xff8a3a, emissiveIntensity: 0.25, roughness: 0.5 });
    { const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.56, 6), crateM); drum.rotation.z = Math.PI / 2; pod.add(drum);
      for (const xx of [-0.22, 0.22]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 6), K.glow(0xff8a3a, 2.2)); band.rotation.z = Math.PI / 2; band.position.x = xx * 0.9; pod.add(band); }
      for (const xx of [-0.1, 0.1]) { const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.035, 6, 1, true), lilac); strap.rotation.z = Math.PI / 2; strap.position.x = xx; pod.add(strap); }
      const lcv = document.createElement('canvas'); lcv.width = 128; lcv.height = 64; const lc = lcv.getContext('2d'); lc.fillStyle = '#f4f0e6'; lc.fillRect(0, 0, 128, 64); lc.fillStyle = '#14141a'; lc.font = '700 20px monospace'; lc.fillText('FRAGILE', 10, 26); lc.fillRect(10, 36, 108, 3); for (let i = 0; i < 18; i++) lc.fillRect(10 + i * 6, 44, i % 3 ? 2 : 4, 14);
      const lt = new THREE.CanvasTexture(lcv); lt.colorSpace = THREE.SRGBColorSpace; const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.8 })); label.position.set(0, 0.04, 0.27); label.rotation.x = -0.5; pod.add(label); }
    // beacon and a whip antenna with a little flag
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), K.glow(0x8cff3a, 2.4)); beacon.position.set(0, 0.74, -0.12); body.add(beacon); M.tip = beacon;
    { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.6, 6), dark); ant.position.set(-0.28, 0.5, -0.34); body.add(ant);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.11), new THREE.MeshStandardMaterial({ color: 0xff4fa8, emissive: 0xff4fa8, emissiveIntensity: 0.5, side: THREE.DoubleSide })); flag.position.set(-0.19, 0.74, -0.34); body.add(flag); M.flag = flag; }
    // health ring: 24 segments floating above PIP
    const segs = []; for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2; const sg = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.68, 3, 1, a0 + 0.02, Math.PI * 2 / 24 - 0.04), new THREE.MeshBasicMaterial({ color: 0x8cff3a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); sg.rotation.x = -Math.PI / 2; sg.position.y = 1.75; bot.add(sg); segs.push(sg); }
    const alarm = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 40), new THREE.MeshBasicMaterial({ color: 0xff3050, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); alarm.rotation.x = -Math.PI / 2; alarm.position.y = 0.04; bot.add(alarm);
    floatLabel(bot, 'PIP', '#8cff3a', 0, 2.05, 0);
    bot.position.set(M.path[0][0], 0, M.path[0][1]); g.add(bot);
    M.core = { x: M.path[0][0], z: M.path[0][1], r: 0.7, hp: 1, max: 1, mesh: bot, body, legs, u: 0, sp: 0, gait: 0, leg: 1, segs, alarm, crateM, drawFace, hitT: 0, lastHp: null, blinkT: 2 };
    // a tether from Nyx to the bot, so she always knows where it is
    const tether = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    tether.rotation.x = -Math.PI / 2; tether.position.y = 0.06; g.add(tether); M.tether = tether;
    // the dock's security gate, and the panel she hacks to open it
    const gate = new THREE.Group(); gate.position.set(6.5, 0, -0.4); g.add(gate);
    const gm = new THREE.MeshStandardMaterial({ color: 0xff3050, emissive: 0xff3050, emissiveIntensity: 1.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.08), gm); bar.position.set(0, 1.3, -2.4 + i * 0.95); gate.add(bar); }
    for (const yy of [0.5, 1.3, 2.1]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 5.4), gm); beam.position.set(0, yy, 0); gate.add(beam); }
    gate.position.y = -2.8; M.gate = { g: gate, box: null, state: 'open', hack: 0, need: 10 + M.tier * 3, y: -2.8 };
    const panel = { x: 4.3, z: -7.2, r: 1.7 };
    K.box(0.9, 1.2, 0.4, K.std({ color: 0x20242e, metalness: 0.6 }), panel.x, 0.6, panel.z - 0.6);
    const pcv = document.createElement('canvas'); pcv.width = 128; pcv.height = 64; const ptex = new THREE.CanvasTexture(pcv); ptex.colorSpace = THREE.SRGBColorSpace;
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false })); ps.position.set(panel.x, 1.05, panel.z - 0.39); g.add(ps);
    const pring = new THREE.Mesh(new THREE.RingGeometry(panel.r - 0.08, panel.r, 48), new THREE.MeshBasicMaterial({ color: 0x5a5a6a, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); pring.rotation.x = -Math.PI / 2; pring.position.set(panel.x, 0.03, panel.z); g.add(pring);
    panel.draw = (k, state) => { const c = pcv.getContext('2d'); c.fillStyle = '#04060a'; c.fillRect(0, 0, 128, 64); c.font = '700 12px monospace'; c.fillStyle = state === 'locked' ? '#ff3050' : state === 'open' ? '#8cff3a' : '#5a6070'; c.fillText(state === 'locked' ? 'GATE LOCKED' : state === 'open' ? 'GATE OPEN' : 'GATE CTRL', 8, 16); c.strokeStyle = '#3fe6f0'; c.strokeRect(8, 30, 112, 14); c.fillStyle = '#3fe6f0'; c.fillRect(10, 32, 108 * k, 10); ptex.needsUpdate = true; pring.material.color.set(state === 'locked' ? 0x3fe6f0 : 0x5a5a6a); pring.material.opacity = state === 'locked' ? 0.85 : 0.4; };
    panel.draw(0, 'idle'); M.panel = panel;
    floatLabel(g, 'GATE PANEL', '#3fe6f0', panel.x, 2.2, panel.z - 0.6);
  },

};

// ---- the rules: what each contract asks of her, checked every frame ----
export function makeMission(def, tier) {
  const base = MISSIONS[def.type];
  const M = { ...base, type: def.type, tier, time: 0, done: false, failed: false, spawnT: 1.5 };
  if (def.type === 'tower') M.floor = 1;
  // guild jobs bring the new security types instead of the usual street robots
  if (def.type === 'relay') M.pool = ['drone:sec', 'drone:sec', 'gunner:guard', 'gunner:guard', 'gunner:sniper'];
  if (def.type === 'breach') M.pool = ['drone:sec', 'gunner:guard', 'gunner:guard', 'brute:enforcer'];
  M.cap = 5 + tier * 2; M.every = Math.max(0.7, 1.9 - tier * 0.35);
  M.build = (K, g) => BUILD[def.type](K, M, g);
  M.hackNeed = 22 + tier * 6; M.hold = 60 + tier * 15; M.hack = 0;
  M.tick = (dt, api) => {
    M.time += dt; const p = api.p; M.lastP = p;
    if (M.type === 'hack') {
      const on = Math.hypot(p.x - M.terminal.x, p.z - M.terminal.z) < M.terminal.r;
      if (on) M.hack += dt; M.terminal.draw(Math.min(1, M.hack / M.hackNeed), on);
      if (M.hack >= M.hackNeed) return 'win';
    }
    if (M.type === 'defend') { if (M.core.hp <= 0) return 'fail'; if (M.time >= M.hold) return 'win'; api.bar(M.core.hp / M.core.max, 'DATA CORE'); }
    if (M.type === 'hunt') { if (M.targetDown) return 'win'; }
    if (M.type === 'tower') { if (M.key?.got) return 'win'; }
    if (M.type === 'relay') {
      const R = M.relays.find(r => !r.done); if (!R) return 'win';
      for (const r of M.relays) { r.ring.material.color.set(r.done ? 0x8cff3a : r === R ? 0x3fe6f0 : 0x5a5a6a); r.tip.visible = !r.done; }
      const on = Math.hypot(p.x - R.x, p.z - R.z) < R.r;
      if (on) R.prog += dt; R.fill.scale.setScalar(Math.max(0.001, Math.min(1, R.prog / R.need)));
      R.fill.material.opacity = on ? 0.3 : 0.15;
      if (R.prog >= R.need) { R.done = true; R.fill.material.color.set(0x8cff3a); api.sfx('loot'); const n = M.relays.filter(r => r.done).length; if (n < 3) api.banner(`Relay ${n} of 3 uploaded`, 'Get to the next dish'); }
      if (M.time >= M.limit) return 'fail';
      api.bar(Math.max(0, 1 - M.time / M.limit), 'TRACE');
    }
    if (M.type === 'breach') {
      const alive = M.cores.filter(c => !c.dead);
      if (alive.length) api.bar(alive.reduce((a, c) => a + c.hp, 0) / M.cores.reduce((a, c) => a + c.max, 0), 'SERVER CORES');
      else {
        if (M.alarm == null) { M.alarm = M.alarm0 = Math.round(40 * (M.traceMul || 1)); api.banner('The vault is sealing!', 'Run back to the exit door'); api.sfx('bossRoar'); }
        M.alarm -= dt; api.bar(Math.max(0, M.alarm / M.alarm0), 'VAULT SEAL');
        if (api.nearHome(p.x, p.z)) return 'win';
        if (M.alarm <= 0) return 'fail';
      }
    }
    if (M.type === 'heist') {
      const D = M.doors, C = M.cards;
      if (!M.doorsUp) { M.doorsUp = true; for (const k in D) D[k].box = api.addBox(D[k].x, D[k].z, 2.6, 0.5); }
      for (const k in C) { const c = C[k]; if (!c.got && Math.hypot(p.x - c.x, p.z - c.z) < 1.1) { c.got = true; c.c.visible = false; c.ring.visible = false; api.sfx('loot'); api.banner(k === 'red' ? 'Red keycard' : 'Blue keycard', k === 'red' ? 'It opens the red door to Vault A' : 'It opens the blue door to Vault B'); } }
      for (const k in D) { const d = D[k], near = Math.hypot(p.x - d.x, p.z - d.z) < 2.4;
        if (!d.open && near) {
          if (C[k].got) { d.open = true; api.removeBox(d.box); d.box = null; api.sfx('loot'); api.banner(k === 'red' ? 'Vault A open' : 'Vault B open', 'Grab the shard inside'); }
          else if (!(M.lockNag > 0)) { M.lockNag = 4; api.sfx('deny'); api.banner('Door locked', k === 'red' ? 'Find the red keycard: try the pump room south of the tunnel' : 'Find the blue keycard: it is somewhere in Vault A'); }
        }
        if (d.open && d.k < 1) { d.k = Math.min(1, d.k + dt * 1.6); const e = 1 - (1 - d.k) ** 3; d.grp.position.y = -e * (2.4 + 0.1); d.strip.material.emissiveIntensity = 2.2 * (1 - e); d.led.material.color.set(0x8cff3a); d.led.material.emissive.set(0x8cff3a); } }
      M.lockNag = Math.max(0, (M.lockNag || 0) - dt);
      for (const s of M.shards) if (!s.got && Math.hypot(p.x - s.x, p.z - s.z) < 1.25) { s.got = true; s.m.visible = false; s.beam.visible = false; api.sfx('loot'); const n = M.shards.filter(x => x.got).length; api.banner('Shard secured', n < 3 ? `${n} of 3` : 'All 3: get back to the extract pad'); }
      // walls between the camera and her fade out so she never vanishes behind them
      for (const w of M.walls) { const hide = p.x > w.x0 - 0.6 && p.x < w.x1 + 0.6 && w.z > p.z - 0.2 && w.z - p.z < 3.6; const t = hide ? 0.22 : 1; w.op += (t - w.op) * Math.min(1, dt * 8);
        for (const m of w.mats) { m.userData.tr0 ??= m.transparent; m.transparent = m.userData.tr0 || w.op < 0.99; m.opacity = w.op; m.depthWrite = !m.userData.tr0 && w.op > 0.6; } }
      if (M.shards.every(s => s.got) && api.nearHome(p.x, p.z)) return 'win';
    }
    if (M.type === 'escort') {
      const C = M.core, G = M.gate; if (C.hp <= 0) return 'fail';
      // took damage: sparks, the alarm ring and a red tether for a moment
      if (C.lastHp != null && C.hp < C.lastHp - 0.01) { C.hitT = 1; api.burst(C.x, 1.0, C.z, 0xffd060, 6, 4); }
      C.lastHp = C.hp; C.hitT = Math.max(0, C.hitT - dt);
      const frac = C.hp / C.max, low = frac < 0.35;
      if (low) { C.beepT = (C.beepT || 0) - dt; if (C.beepT <= 0) { C.beepT = 0.9; api.sfx('beep'); } }
      // security gate: shuts as the bot reaches the dock fence; she opens it from the panel
      if (G.state === 'open' && !G.done && C.u >= M.ptU[6] - 0.04) { G.state = 'locked'; G.box = api.addBox(6.5, -0.4, 0.5, 5.6); api.banner('Security gate locked', 'Stand at the gate panel to hack it open. The courier is shielded until the gate opens'); api.sfx('bossRoar'); }
      // while the gate is locked and she hacks it, the courier sits safe inside a shield bubble
      C.shield = G.state === 'locked';
      if (!C.bubble) { C.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 18), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); C.bubble.position.y = 0.55; C.bubble.visible = false; C.mesh.add(C.bubble); C.shK = 0; }
      C.shK += ((C.shield ? 1 : 0) - C.shK) * Math.min(1, dt * 5); C.bubble.visible = C.shK > 0.02; C.bubble.material.opacity = C.shK * (0.2 + Math.sin(M.time * 5) * 0.06); C.bubble.rotation.y += dt * 0.6;
      if (G.state === 'locked') { const on = Math.hypot(p.x - M.panel.x, p.z - M.panel.z) < M.panel.r; if (on) G.hack += dt; M.panel.draw(Math.min(1, G.hack / G.need), 'locked');
        if (G.hack >= G.need) { G.state = 'opening'; G.done = true; api.removeBox(G.box); G.box = null; M.panel.draw(1, 'open'); api.sfx('loot'); api.banner('Gate open', 'Get the courier through'); } }
      G.y += ((G.state === 'locked' ? 0 : -2.8) - G.y) * Math.min(1, dt * 4); G.g.position.y = G.y;
      // rooftop ambush once it's in the middle of the square
      if (!M.ambushed && C.u >= M.ptU[4] + (M.ptU[5] - M.ptU[4]) * 0.5) { M.ambushed = true; api.banner('Rooftop ambush!', 'Drones are dropping in'); for (let i = 0; i < 4 + M.tier * 2; i++) api.spawnAt(i % 3 ? 'drone' : 'drone:sec', C.x + (i - 3) * 1.6, -9.5 + (i % 2) * 1.2, i % 4 === 3); }
      // last stand: unloading at the drop
      if (C.u >= 1) {
        if (M.unload == null) { M.unload = 0; M.unloadNeed = 18 + 6 * M.tier; M.every *= 0.6; M.cap += 2; api.banner('Unloading the cargo', 'Hold the drop point until it\'s done'); api.sfx('bossRoar'); }
        M.unload += dt; C.crateM.emissiveIntensity = 0.3 + 0.5 * (1 + Math.sin(M.time * 10)); M.dropRing.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(M.time * 3));
        if (M.unload >= M.unloadNeed) return 'win';
      } else {
        // PIP walks along the curve, slowing in the tight spots and when enemies crowd it
        const blocked = api.enemies.some(e => Math.hypot(e.g.position.x - C.x, e.g.position.z - C.z) < 1.6);
        const ahead = M.curve.getPointAt(Math.min(1, C.u + 0.6 / M.len)), atGate = G.state === 'locked' && ahead.x > 5.9 && C.x < 6.6;
        const tight = M.slow.some(([sx, sz, r]) => Math.hypot(C.x - sx, C.z - sz) < r);
        C.sp += ((atGate ? 0 : (blocked ? 0.25 : 1.25) * (tight ? 0.55 : 1)) - (C.sp || 0)) * Math.min(1, dt * 4);
        C.u = Math.min(1, C.u + C.sp * dt / M.len); C.gait += C.sp * dt * 5.2;
        const q = M.curve.getPointAt(C.u), tg = M.curve.getTangentAt(C.u); C.x = q.x; C.z = q.z;
        let df = Math.atan2(tg.x, tg.z) - C.mesh.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); C.mesh.rotation.y += df * Math.min(1, dt * 5);
      }
      // walk cycle: diagonal leg pairs lift and swing, the body bobs and leans into its steps
      { const k = Math.min(1, (C.sp || 0) / 1.25);
        for (const L of C.legs) { const s2 = Math.sin(C.gait + L.ph); L.hip.rotation.x = s2 * 0.45 * k; L.knee.rotation.x = Math.max(0, -Math.cos(C.gait + L.ph)) * -0.5 * k; }
        C.body.position.y = 0.82 + Math.abs(Math.sin(C.gait)) * 0.05 * k + (1 - k) * Math.sin(M.time * 2) * 0.015; C.body.rotation.x = 0.06 * k; C.body.rotation.z = Math.sin(C.gait) * 0.03 * k; }
      C.mesh.position.set(C.x, 0, C.z);
      // its face: happy, blinking, hurt when hit, scared when low, busy while unloading, hearts when done
      C.blinkT -= dt; const st = M.unload != null ? (M.unload >= M.unloadNeed - 1.5 ? 'love' : 'work') : C.hitT > 0.6 ? 'hurt' : low ? 'scared' : C.blinkT < 0.12 ? 'blink' : 'happy';
      if (C.blinkT < 0) C.blinkT = 2.5 + Math.random() * 2; C.drawFace(st);
      M.flag.rotation.y = Math.sin(M.time * 8) * 0.4; M.flag.position.y = 0.74 + Math.sin(M.time * 6) * 0.01;
      M.flowM.opacity = C.hitT > 0 ? 0.25 : 0.55;
      // health ring, alarm ring and antenna
      const lit = Math.ceil(frac * 24); C.segs.forEach((sg, i) => { sg.visible = i < lit; sg.material.color.set(frac > 0.6 ? 0x8cff3a : frac > 0.3 ? 0xffbf2e : 0xff3050); });
      C.alarm.material.opacity = C.hitT * 0.6 * (0.6 + 0.4 * Math.sin(M.time * 30)); M.tip.material.emissive.set(C.hitT > 0 || low ? 0xff3050 : 0x8cff3a);
      // tether from her to the bot: cyan, or pulsing red while it's under attack
      { const tx = C.x - p.x, tz = C.z - p.z, L = Math.max(0.01, Math.hypot(tx, tz)); M.tether.position.set((C.x + p.x) / 2, 0.06, (C.z + p.z) / 2); M.tether.scale.x = L; M.tether.rotation.z = -Math.atan2(tz, tx);
        M.tether.material.color.set(C.hitT > 0 ? 0xff3050 : 0x3fe6f0); M.tether.material.opacity = C.hitT > 0 ? 0.45 + 0.4 * Math.abs(Math.sin(M.time * 14)) : 0.3; }
      api.bar(frac, C.shield ? 'COURIER BOT · SHIELDED' : C.hitT > 0 ? 'COURIER BOT · UNDER ATTACK' : M.unload != null ? 'COURIER BOT · UNLOADING' : 'COURIER BOT');
    }
    return 'run';
  };
  // the heist's next step: a shard you can reach, else the keycard or door that opens the way, else the extract pad
  M.heistNext = (p, home = { x: -9, z: -10.2 }) => {
    const d2 = o => Math.hypot(o.x - p.x, o.z - p.z), open = k => !k || M.doors[k].open;
    const free = M.shards.filter(s => !s.got && open(s.need)).sort((a, b) => d2(a) - d2(b))[0];
    if (free) return { x: free.x, z: free.z, label: 'Data shard', hint: 'grab the data shard' };
    for (const k of ['red', 'blue']) { if (!M.shards.some(s => !s.got && s.need === k)) continue;
      const c = M.cards[k], d = M.doors[k], nm = k === 'red' ? 'red' : 'blue';
      if (!c.got) return { x: c.x, z: c.z, label: `${nm[0].toUpperCase() + nm.slice(1)} keycard`, hint: `find the ${nm} keycard` };
      return { x: d.x, z: d.z, label: `${nm[0].toUpperCase() + nm.slice(1)} door`, hint: `open the ${nm} door` }; }
    return { x: home.x, z: home.z, label: 'Extract', hint: 'back to the extract pad' };
  };
  // where to go next: a waypoint for the on-screen marker. home is the exit pad, foes are the live enemies
  M.waypoint = (p, home, foes) => {
    const near = list => list.reduce((b, o) => !b || Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? o : b, null);
    if (M.type === 'hack') return { x: M.terminal.x, z: M.terminal.z, label: 'Terminal' };
    if (M.type === 'defend') return { x: M.core.x, z: M.core.z, label: 'Data core' };
    if (M.type === 'hunt') { const t = foes.find(f => f.target); return t ? { x: t.x, z: t.z, label: 'Commander' } : { x: M.lair.x, z: M.lair.z, label: 'Bunker' }; }
    if (M.type === 'heist') { const n = M.heistNext(p, home); return { x: n.x, z: n.z, label: n.label }; }
    if (M.type === 'escort') { if (M.gate?.state === 'locked') return { x: M.panel.x, z: M.panel.z, label: 'Gate panel' }; return { x: M.core.x, z: M.core.z, label: M.unload != null ? 'Hold the drop' : 'Courier' }; }
    if (M.type === 'tower') { if (M.key?.ready && !M.key.got) return { x: M.key.x, z: M.key.z, label: 'Net key' }; if (M.cleared && M.stairs) return { x: M.stairs.x, z: M.stairs.z, label: 'Stairs' }; return null; }
    if (M.type === 'relay') { const R = M.relays.find(r => !r.done); return R ? { x: R.x, z: R.z, label: 'Relay dish' } : null; }
    if (M.type === 'breach') { if (M.alarm != null) return { x: home.x, z: home.z, label: 'Exit' }; const c = near(M.cores.filter(x => !x.dead)); return c ? { x: c.x, z: c.z, label: 'Server core' } : null; }
    return null;
  };
  M.status = () => {
    if (M.type === 'hack') return `Hack ${Math.floor(Math.min(1, M.hack / M.hackNeed) * 100)}%: stay inside the ring`;
    if (M.type === 'defend') return `Hold for ${Math.max(0, Math.ceil(M.hold - M.time))}s more · core ${Math.max(0, Math.round(M.core.hp / M.core.max * 100))}%`;
    if (M.type === 'hunt') return 'Kill the commander in the bunker';
    if (M.type === 'heist') { const n = M.shards.filter(s => s.got).length; return n < 3 ? `Shards ${n} of 3: ${M.heistNext(M.lastP || { x: -9, z: -8 }).hint}` : 'Back to the extract pad'; }
    if (M.type === 'escort') { const h = Math.max(0, Math.round(M.core.hp / M.core.max * 100));
      if (M.gate.state === 'locked') return `Gate locked: hack the panel ${Math.floor(Math.min(1, M.gate.hack / M.gate.need) * 100)}% · courier shielded`;
      if (M.unload != null) return `Unloading ${Math.floor(Math.min(1, M.unload / M.unloadNeed) * 100)}% · hold the drop · courier ${h}%`;
      return `Courier ${h}% · keep enemies off it`; }
    if (M.type === 'tower') { const F = TOWER_FLOORS[(M.floor || 1) - 1]; return M.key?.ready ? 'Grab the net key' : M.cleared ? 'Floor clear: take the stairs up' : `Floor ${M.floor || 1} of 5 · ${F.name}`; }
    if (M.type === 'relay') { const n = M.relays.filter(r => r.done).length, R = M.relays.find(r => !r.done); return `Relay ${Math.min(3, n + 1)} of 3${R ? ` · ${Math.floor(Math.min(1, R.prog / R.need) * 100)}%` : ''} · trace in ${Math.max(0, Math.ceil(M.limit - M.time))}s`; }
    if (M.type === 'breach') { const n = M.cores.filter(c => c.dead).length; return M.alarm != null ? `Get to the exit · ${Math.max(0, Math.ceil(M.alarm))}s` : `Server cores ${n} of 4 destroyed`; }
    return '';
  };
  return M;
}
