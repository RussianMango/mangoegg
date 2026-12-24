// Night Owl: an angled top-down shooter. Her bedroom is the safe zone; the street outside is where the fights are.
// Tweakable numbers (upgrades, food, lights, speeds) are near the top of each file.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadPlayer, loadMeleeKit, TOPS, BOTTOMS, SETS, COLOURWAYS, HAIRS } from './player.js';
import { createStreet, STAGES, arcadeLevel, enemyScale } from './street.js';
import { collide, decodeB64, canvasTex } from './world.js';
import { createMarket, createBar, makeNpc, DEX_LOOK } from './market.js';
import { GUNS, OUTFITS, PERKS, NPCS, QUESTS, RARES, CHATS, RUMOURS, FACTIONS, SCRAP_PRICE, PASSERSBY } from './data.js';
import { createWalkers } from './npcs.js';
import { createCity } from './city.js';
import { dexify } from './dex2.js';
import { MISSIONS, MISSION_IDS, GUILD_JOBS, tierName, OP_DIFFS, OP_MODS, opBoard, makeOp } from './missions.js';
import { PATCH_NOTES } from './patch-notes.js';
import { createAudio, loadSettings, saveSettings } from './audio.js';
import { loading } from './loading.js';

await globalThis.mangoSync?.start('owl');   // signed in: fetch the account's saves before reading any (../account.js)

{
const PLAYER_NAME = 'Nyx';
const SAVE_KEY = 'night-owl-save-v2';
const LED_GLOW = 0.35;        // neon and LED strips in the bedroom (1 = as in the model)
const LIGHT_BOOST = 1.4;      // bedroom lamps
const RADIUS = 0.28;

// Upgrades stack forever. Every 5 levels of an upgrade needs the next player tier.
const UPGRADES = [
  { id: 'dmg', name: 'Hollow-point rounds', desc: '+20% damage per level', base: 30, grow: 1.22 },
  { id: 'rate', name: 'Overclocked trigger', desc: '+12% fire rate per level', base: 35, grow: 1.24 },
  { id: 'multi', name: 'Split barrel', desc: '+1 bullet per shot per level', base: 120, grow: 1.7 },
  { id: 'hp', name: 'Armoured lining', desc: '+20 max health per level', base: 25, grow: 1.2 },
  { id: 'speed', name: 'Grip soles', desc: 'Move faster (smaller gains each level)', base: 25, grow: 1.22 },
  { id: 'magnet', name: 'Chip magnet', desc: 'Pull in chips from farther away', base: 15, grow: 1.2 },
];
// Player tiers come from levels, and levels come from XP.
const TIERS = [
  { name: 'Street Rat', lv: 1 }, { name: 'Runner', lv: 5 }, { name: 'Enforcer', lv: 10 },
  { name: 'Ghost', lv: 15 }, { name: 'Night Owl', lv: 20 }, { name: 'Legend', lv: 30 },
];
const xpNeed = lv => 400 + 200 * (lv - 1);          // XP to go from lv to lv + 1
function levelInfo(xp) {
  let lv = 1, left = xp;
  while (left >= xpNeed(lv)) { left -= xpNeed(lv); lv++; }
  let ti = 0; for (let i = 0; i < TIERS.length; i++) if (lv >= TIERS[i].lv) ti = i;
  return { lv, into: left, need: xpNeed(lv), ti, tier: TIERS[ti] };
}
const tierNeed = u => Math.floor((save.up[u.id] || 0) / 5);   // tier index needed for the next level
const FOODS = [
  { id: 'noodles', name: 'Instant noodles', desc: '+30 max health on your next trip out', cost: 8 },
  { id: 'coffee', name: 'Synth coffee', desc: 'Fire 20% faster on your next trip out', cost: 12 },
  { id: 'candy', name: 'Neon candy', desc: 'Move 15% faster on your next trip out', cost: 6 },
];
// influence is her name on the street: shops give her a discount, and buyers pay her more
const priceMul = () => 1 - Math.min(0.25, save.inf * 0.0015);
const saleMul = () => 1 + Math.min(0.3, save.inf * 0.0015);
const price = c => c ? Math.max(1, Math.round(c * priceMul())) : 0;
const cost = u => price(Math.round(u.base * Math.pow(u.grow, save.up[u.id] || 0)));

// Bedroom stations. at = trigger point on the floor, mark = where the marker floats.
const STATIONS = [
  { id: 'desk', g: 'Desk', label: 'Upgrades at the computer', at: [1.3, -1.6], r: 1.1, mark: [1.3, 1.6, -1.95] },
  { id: 'mirror', label: 'Change outfit at the mirror', at: [2.75, -2.4], r: 0.8, mark: [3.25, 2.05, -2.4] },
  { id: 'food', g: 'Nightstand', label: 'Snacks in the nightstand', at: [-0.95, -1.6], r: 0.75, mark: [-1.0, 0.95, -1.93] },
  { id: 'bed', g: 'Bed_Frame', label: 'Rest and save', at: [-1.9, 0.15], r: 0.85, mark: [-1.9, 1.0, -0.6] },
  { id: 'door', label: 'Play the arcade machine (pick a stage)', at: [-2.35, 1.75], r: 0.8, mark: [-3.06, 2.3, 1.75] },
  { id: 'market', label: 'Night market (safe street)', at: [2.85, -1.3], r: 0.75, mark: [3.25, 2.25, -1.3] },
  { id: 'window', g: 'Window_Frame', label: 'Look outside', at: [0.35, -2.1], r: 0.7, mark: [0.35, 1.75, -2.15], lines: ['More of them every night. Drones, gunners, and those big ones.', 'Fine. They can come to me. I\'ll be ready.'] },
];
const SOLID = ['Bed_Frame', 'Bed_Mattress', 'Bed_Duvet_Blanket', 'Bed_Throw_Folded', 'Bed_Headboard', 'Nightstand',
  'Plant_Floor_BackWall_ByNightstand', 'Desk', 'Desk_Chair', 'PC_Tower', 'Couch_Frame', 'Side_Table_Round',
  'Plant_Floor_Near_Door', 'Floor_Cushion_Purple', 'Floor_Cushion_Warm'];
const ROOM = { minX: -2.6 * 1.3, maxX: 2.6 * 1.3, minZ: -2.3 * 1.3, maxZ: 2.3 * 1.3 - 0.1 };
const LIGHTS = [
  { p: [-1.01, 0.78, -1.97], c: 0xffb57a, i: 2.2, d: 4, g: 'Nightstand' }, { p: [0.65, 1.0, -2.0], c: 0xffbd80, i: 1.6, d: 3.5, g: 'Desk' },
  { p: [1.25, 0.55, 1.75], c: 0xffb070, i: 1.4, d: 3.5, g: 'Side_Table_Round' }, { p: [-1.9, 1.55, -2.0], c: 0xffc58a, i: 1.0, d: 3, g: 'Bed_Frame' },
  { p: [-1.15, 0.08, -1.1], c: 0xffa860, i: 0.5, d: 2, g: 'Bed_Frame' }, { p: [0.9, 1.5, -1.95], c: 0x5fd8ff, i: 2.4, d: 5, g: 'Desk' },
  { p: [1.3, 1.05, -1.8], c: 0x46e8ff, i: 0.9, d: 2.5, g: 'Desk' }, { p: [0.0, 2.35, 0.0], c: 0xa36bff, i: 4.2, d: 9 },
  { p: [-2.4, 1.8, 1.2], c: 0xc8b8ff, i: 1.4, d: 4 }, { p: [1.8, 2.0, 1.4], c: 0xb8a8ff, i: 1.3, d: 5 },
];
// the room is stretched to ROOM_SCALE its modelled size, so it feels roomier; furniture keeps its size and moves out with the walls
const ROOM_SCALE = 1.3;

const $ = id => document.getElementById(id);
const hot = window.claude?.hot;
const touchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let touch = touchDevice; // true while the mobile layout is on: the setting can force it on or off

// ---------- save ----------
const DEF = () => ({ tut: { stage: 'arcade', contracts: false, market: false, seen: [] }, endless: { best: 0, runs: 0, hist: [] }, board: [], cdone: 0, ctypes: {}, scrap: 0, stims: 0, guild: { invited: false, done: [], member: false, ops: [], opsDone: 0, zeroDay: 0 }, rewards: [], secrets: [], melee: [], meleeSel: null, wield: null, mods: {}, fac: {}, talked: {}, emp: { cd: 0, stun: 0, dmg: 0 }, ach: [], st: { boss: 0, scrap: 0, emp: 0, stims: 0, sold: 0, kills: 0, time: 0, deaths: 0, trips: 0 }, lastBoss: null, chips: 0, xp: 0, inf: 0, guns: ['stinger'], gun: 'stinger', outfits: ['street'], outfit: 'street', perks: [], quests: {}, wave: 1, best: 0, up: { dmg: 0, rate: 0, multi: 0, hp: 0, speed: 0, magnet: 0 }, look: { top: 'jacket', bottom: 'skirt', colour: 'midnight', hair: 'black' }, dyes: [], buff: null, hp: 100, met: false });
function merge(d) {
  const s = DEF();
  if (d && typeof d === 'object') {
    for (const k of ['chips', 'xp', 'inf', 'wave', 'best', 'hp', 'bestCombo', 'scrap']) if (Number.isFinite(d[k])) s[k] = d[k];
    if (Number.isFinite(d.stims)) s.stims = Math.max(0, Math.min(5, d.stims | 0));
    if (d.guild && typeof d.guild === 'object') s.guild = { invited: !!d.guild.invited, member: !!d.guild.member, ops: Array.isArray(d.guild.ops) ? d.guild.ops.filter(o => o && MISSIONS[o.type] && OP_DIFFS[o.diff]) : [], opsDone: +d.guild.opsDone || 0, zeroDay: +d.guild.zeroDay || 0, done: Array.isArray(d.guild.done) ? GUILD_JOBS.filter(j => d.guild.done.includes(j)) : [] };
    if (d.mods && typeof d.mods === 'object') for (const g of [...GUNS, ...MELEE]) { const m = d.mods[g.id]; if (m) s.mods[g.id] = { dmg: Math.max(0, m.dmg | 0), rate: Math.max(0, m.rate | 0) }; }
    if (d.fac && typeof d.fac === 'object') for (const f of FACTIONS) { const v = d.fac[f.id]; if (v) s.fac[f.id] = { joined: !!v.joined, rep: Number.isFinite(v.rep) ? v.rep : 0 }; }
    if (d.talked && typeof d.talked === 'object') for (const k in d.talked) if (/^[a-z_]+$/.test(k)) s.talked[k] = true;
    if (d.emp) for (const k in s.emp) if (Number.isFinite(d.emp[k])) s.emp[k] = Math.max(0, Math.min(EMP_MAX, d.emp[k] | 0));
    if (Array.isArray(d.ach)) s.ach = d.ach.filter(a => ACH.some(x => x.id === a));
    if (d.st) for (const k in s.st) if (Number.isFinite(d.st[k])) s.st[k] = d.st[k];
    if (typeof d.lastBoss === 'string') s.lastBoss = d.lastBoss;
    if (Number.isFinite(d.savedAt)) s.savedAt = d.savedAt;
    if (Number.isFinite(d.cdone)) s.cdone = d.cdone;
    if (d.ctypes && typeof d.ctypes === 'object') for (const k of MISSION_IDS) if (d.ctypes[k]) s.ctypes[k] = true;
    if (Array.isArray(d.board)) s.board = d.board.filter(b => b && MISSIONS[b.type] && [1, 2, 3].includes(b.tier) && GIVERS.some(g => g.id === b.giver)).slice(0, 4);
    if (d.seen && typeof d.seen === 'object') { s.seen = {}; for (const k in d.seen) if (/^[a-z:]+$/.test(k)) s.seen[k] = true; }
    if (d.up) for (const k in s.up) if (Number.isFinite(d.up[k])) s.up[k] = d.up[k];
    if (Array.isArray(d.dyes)) s.dyes = d.dyes.filter(k => /^[ch]:[a-z]+$/.test(k) && (COLOURWAYS.some(c => 'c:' + c.id === k) || HAIRS.some(h => 'h:' + h.id === k)));
    if (Array.isArray(d.rewards)) s.rewards = d.rewards.filter(k => SETS.some(t => t.id === k && !t.secret));
    if (Array.isArray(d.secrets)) s.secrets = d.secrets.filter(k => k === 'egg');
    // the first-night tutorial: a save from before it existed counts as done, with contracts open
    if (d.tut && typeof d.tut === 'object') s.tut = { stage: ['arcade', 'pick', 'fight', 'done'].includes(d.tut.stage) ? d.tut.stage : 'done', contracts: !!d.tut.contracts, market: !!d.tut.market, seen: Array.isArray(d.tut.seen) ? d.tut.seen.filter(k => typeof k === 'string').slice(0, 30) : [] };
    else s.tut = { stage: 'done', contracts: true, market: true, seen: STATIONS.map(x => x.id) };
    if (d.endless && typeof d.endless === 'object') s.endless = { best: Math.max(0, Math.min(9999, d.endless.best | 0)), runs: Math.max(0, d.endless.runs | 0), hist: (Array.isArray(d.endless.hist) ? d.endless.hist : []).filter(h => h && typeof h === 'object').slice(0, 5).map(h => ({ w: Math.max(0, Math.min(9999, h.w | 0)), k: Math.max(0, Math.min(1e6, h.k | 0)), t: Math.max(0, Math.min(1e6, h.t | 0)), d: Math.max(0, +h.d || 0) })) };
    if (d.look) {
      if (['skirt', 'pants'].includes(d.look.style)) s.look.bottom = d.look.style; // saves from before the v8 model
      if (TOPS.some(t => t.id === d.look.top)) s.look.top = d.look.top;
      if (typeof d.look.top === 'string' && SETS.some(t => 'set:' + t.id === d.look.top)) s.look.top = d.look.top;   // checked against her rewards once the save is loaded
      if (BOTTOMS.some(t => t.id === d.look.bottom)) s.look.bottom = d.look.bottom;
      if (COLOURWAYS.some(t => t.id === d.look.colour)) s.look.colour = d.look.colour;
      if (HAIRS.some(t => t.id === d.look.hair)) s.look.hair = d.look.hair;
    }
    if (FOODS.some(f => f.id === d.buff)) s.buff = d.buff;
    s.met = !!d.met;
    if (Array.isArray(d.guns)) s.guns = ['stinger', ...d.guns.filter(g => g !== 'stinger' && GUNS.some(x => x.id === g))];
    if (Array.isArray(d.melee)) s.melee = d.melee.filter(k => MELEE.some(m => m.id === k));
    if (s.melee.includes(d.meleeSel)) s.meleeSel = d.meleeSel; else s.meleeSel = s.melee[0] || null;
    if (s.melee.includes(d.wield)) s.wield = d.wield;
    if (GUNS.some(x => x.id === d.gun) && s.guns.includes(d.gun)) s.gun = d.gun;
    if (Array.isArray(d.outfits)) s.outfits = ['street', ...d.outfits.filter(o => o !== 'street' && OUTFITS.some(x => x.id === o))];
    if (s.outfits.includes(d.outfit)) s.outfit = d.outfit;
    if (Array.isArray(d.perks)) s.perks = d.perks.filter(k => PERKS.some(x => x.id === k));
    if (d.quests && typeof d.quests === 'object') for (const q of QUESTS) { const v = d.quests[q.id]; if (v && ['active', 'ready', 'done'].includes(v.state)) s.quests[q.id] = { state: v.state, n: Number.isFinite(v.n) ? v.n : 0 }; }
  }
  return s;
}
let save = DEF();
// three save slots; slot 1 keeps the original key so older saves still load
const SLOTS = 3;
const slotKey = n => n === 1 ? SAVE_KEY : `${SAVE_KEY}-s${n}`;
function readSlot(n) { try { const d = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); return d && typeof d === 'object' ? d : null; } catch { return null; } }
function loadSave(data) {
  let d = data && data.save;
  if (!d) d = readSlot(settings.slot || 1);
  save = merge(d);
}
let tripPerks = []; // gold perks found on this trip: lost on death, kept once she's home
const saveData = () => tripPerks.length ? { ...save, perks: save.perks.filter(k => !tripPerks.includes(k)) } : save;
function saveNow() { try { save.savedAt = Date.now(); localStorage.setItem(slotKey(settings.slot || 1), JSON.stringify(saveData())); } catch { /* private mode */ } }
hot?.snapshot(() => ({ save: saveData() }));

const has = k => save.perks.includes(k);
const PERK_ICON = {
  parry: '<path d="M8 1l6 2.5v4C14 11 11.5 14 8 15 4.5 14 2 11 2 7.5v-4z" fill="currentColor"/>',
  wind: '<path d="M8 14S2 10 2 5.8A3.2 3.2 0 018 4a3.2 3.2 0 016 1.8C14 10 8 14 8 14z" fill="currentColor"/>',
  leech: '<path d="M8 1C8 1 3 7 3 10a5 5 0 0010 0C13 7 8 1 8 1z" fill="currentColor"/>',
  dash: '<path d="M2 3l5 5-5 5h3l5-5-5-5zm5 0l5 5-5 5h3l5-5-5-5z" fill="currentColor"/>',
  lucky: '<path d="M8 1l2 5h5l-4 3 1.5 5L8 11l-4.5 3L5 9 1 6h5z" fill="currentColor"/>',
  chain: '<circle cx="8" cy="8" r="3" fill="currentColor"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3 3l2 2M11 11l2 2M13 3l-2 2M3 13l2-2" stroke="currentColor" stroke-width="1.5"/>',
  iron: '<rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/>',
  slowmo: '<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 4v4l3 2" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  gold: '<circle cx="8" cy="8" r="6" fill="currentColor"/>',
  emp: '<path d="M9 1L3 9h4l-1 6 6-8H8z" fill="currentColor"/>',
  food: '<path d="M2 7h12a6 6 0 01-12 0zm3-5v4M8 1v5m3-4v4" stroke="currentColor" stroke-width="1.6" fill="none"/>',
};
// ---------- factions, scrap, mods and the EMP ----------
const MOD_MAX = Infinity, EMP_MAX = 5;
// weapon mods have no cap: past level 10 each level gives half as much, and the scrap cost keeps climbing
const modEff = lv => lv <= 10 ? lv : 10 + (lv - 10) * 0.5;
const facState = id => save.fac[id] || (save.fac[id] = { joined: false, rep: 0 });
function facRank(id) {
  const st = save.fac[id], f = FACTIONS.find(x => x.id === id); if (!st || !st.joined || !f) return -1;
  let r = 0; f.ranks.forEach((k, i) => { if (st.rep >= k.rep) r = i; }); return r;
}
function addRep(id, n) {
  const st = facState(id); if (!st.joined || !n) return;
  const before = facRank(id); st.rep += n; const after = facRank(id), f = FACTIONS.find(x => x.id === id);
  if (after > before) { banner(`${f.name}: ${f.ranks[after].name}`, f.ranks[after].perk); audio.sfx('level'); }
}
const scrapPrice = () => { const r = facRank('rust'); return Math.round(SCRAP_PRICE * (r >= 1 ? 1.2 : r >= 0 ? 1.1 : 1) * saleMul()); };
const modCost = (lvl) => ({ scrap: Math.round((8 + 6 * lvl) * Math.pow(1.12, Math.max(0, lvl - 10)) * (facRank('rust') >= 3 ? 0.75 : 1)) }); // gun mods are paid for in scrap
const empCost = lvl => price(300 * (lvl + 1));
const EMP_UPS = [
  { id: 'cd', name: 'Faster recharge', desc: '2 seconds less cooldown per level.' },
  { id: 'stun', name: 'Longer stun', desc: 'Stuns for 0.7 seconds longer and reaches a little further.' },
  { id: 'dmg', name: 'Shock damage', desc: 'The pulse also hurts everything it stuns.' },
];

// ---------- contracts: missions offered on her PC ----------
// who can hire her: the regulars, and factions (more factions can be added to FACTIONS later)
const GIVERS = [
  ...['juno', 'dex', 'rook', 'ferro'].map(id => ({ id, name: NPCS[id].name, color: NPCS[id].color })),
  ...FACTIONS.map(f => ({ id: 'f:' + f.id, name: f.name, color: f.color, faction: f.id })),
];
const tierCap = () => save.inf >= 120 ? 3 : save.inf >= 40 ? 2 : 1;
function fillBoard() {
  while (save.board.length < 3) {
    const used = save.board.map(b => b.type), types = MISSION_IDS.filter(t => !used.includes(t));
    const type = types[Math.floor(Math.random() * types.length)], giver = GIVERS[Math.floor(Math.random() * GIVERS.length)].id;
    const cap = tierCap(), tier = Math.max(1, cap - (Math.random() < 0.35 ? 1 : 0));
    save.board.push({ type, giver, tier, id: Date.now().toString(36) + Math.floor(Math.random() * 1e4) });
  }
}
// the Net Guild's entry jobs sit above the regular board once Dex has invited her, unlocking one after another
function guildBoard() {
  if (!save.guild?.invited) return '';
  const all = GUILD_JOBS.every(j => save.guild.done.includes(j));
  return `<h4 class="guildh">Net Guild · entry jobs from Dex${save.guild.member ? ' · member' : all ? ' · talk to Dex to join' : ''}</h4>` + GUILD_JOBS.map((t, i) => {
    const M = MISSIONS[t], done = save.guild.done.includes(t), open = !done && GUILD_JOBS.slice(0, i).every(j => save.guild.done.includes(j)), gp = GUILD_PAY[t];
    return `<div class="row contract guild ${done ? 'done' : ''}" style="--c:#3fe6f0"><div><b>${i + 1}. ${esc(M.name)}</b><span>${esc(M.brief)}</span>
      <div class="specs">Goal: ${esc(M.goal)} · Pays ${gp.chips} chips, ${gp.scrap} scrap, ${gp.inf} influence · rare reward</div></div>
      <button data-guild="${t}" ${open ? '' : 'disabled'}>${done ? 'Done' : open ? 'Take it' : 'Locked'}</button></div>`;
  }).join('') + '<h4>Regular contracts</h4>';
}
const giverOf = b => GIVERS.find(g => g.id === b.giver) || GIVERS[0];
const contractPay = b => ({ chips: 350 * b.tier + 150, scrap: 6 * b.tier + 4, inf: 8 * b.tier, rep: 40 * b.tier, rare: b.tier >= 2 || Math.random() < 0.5 });
let contract = null; // the one she's on right now

// ---------- achievements ----------
const allDone = npc => QUESTS.filter(q => q.npc === npc).every(q => save.quests[q.id]?.state === 'done');
const ACH = [
  { id: 'wave1', name: 'First night out', desc: 'Clear your first wave.', test: () => save.best >= 1 },
  { id: 'wave10', name: 'Ten deep', desc: 'Clear wave 10.', test: () => save.best >= 10 },
  { id: 'wave25', name: 'Night shift', desc: 'Clear wave 25.', test: () => save.best >= 25 },
  { id: 'boss1', name: 'Lights out', desc: 'Defeat a boss.', test: () => save.st.boss >= 1 },
  { id: 'boss4', name: 'Rogues gallery', desc: 'Defeat 4 bosses.', test: () => save.st.boss >= 4 },
  { id: 'combo10', name: 'Chain lightning', desc: 'Reach a 10x combo.', test: () => (save.bestCombo || 0) >= 10 },
  { id: 'combo25', name: 'Unstoppable', desc: 'Reach a 25x combo.', test: () => (save.bestCombo || 0) >= 25 },
  { id: 'tier2', name: 'Moving up', desc: 'Reach the second tier.', test: () => levelInfo(save.xp).ti >= 1 },
  { id: 'tier4', name: 'Somebody now', desc: 'Reach the fourth tier.', test: () => levelInfo(save.xp).ti >= 3 },
  { id: 'job1', name: 'Hired help', desc: 'Finish your first job.', test: () => QUESTS.some(q => save.quests[q.id]?.state === 'done') },
  { id: 'juno', name: "Juno's favourite", desc: 'Finish every job Juno offers.', test: () => allDone('juno') },
  { id: 'dex', name: 'Parts supplier', desc: 'Finish every job Dex offers.', test: () => allDone('dex') },
  { id: 'rook', name: 'On the house', desc: 'Finish every job Rook offers.', test: () => allDone('rook') },
  { id: 'flawless', name: 'Not a scratch', desc: 'Clear a wave without getting hit (Rook\'s job).', test: () => save.quests.q_flawless?.state === 'done' },
  { id: 'choir', name: 'Joined the Choir', desc: 'Join the Rust Choir.', test: () => !!save.fac.rust?.joined },
  { id: 'cantor', name: 'Saint of scrap', desc: 'Reach the top rank in the Rust Choir.', test: () => facRank('rust') >= 4 },
  { id: 'ferro', name: "Ferro's best", desc: 'Finish every job Ferro offers.', test: () => allDone('ferro') },
  { id: 'scrap100', name: 'Scrapper', desc: 'Pick up 100 scrap.', test: () => save.st.scrap >= 100 },
  { id: 'tinker', name: 'Tinkerer', desc: 'Get one gun to mod level 5.', test: () => Object.values(save.mods).some(m => m.dmg + m.rate >= 5) },
  { id: 'emp50', name: 'Blackout', desc: 'Stun 50 enemies with the EMP.', test: () => save.st.emp >= 50 },
  { id: 'arsenal', name: 'Arsenal', desc: 'Own 5 guns.', test: () => save.guns.length >= 5 },
  { id: 'rare', name: 'Lucky find', desc: 'Get a rare boss drop.', test: () => RARES.some(r => r.kind === 'gun' ? save.guns.includes(r.id) : save.perks.includes(r.id)) },
  { id: 'contract1', name: 'For hire', desc: 'Finish a contract from your PC.', test: () => save.cdone >= 1 },
  { id: 'contract10', name: 'Professional', desc: 'Finish 10 contracts.', test: () => save.cdone >= 10 },
  { id: 'allkinds', name: 'Jack of all jobs', desc: 'Finish one of every kind of contract.', test: () => MISSION_IDS.every(t => save.ctypes[t]) },
  { id: 'netguild', name: 'Welcome to the Net Guild', desc: 'Finish Dex\'s three entry jobs and join the Net Guild.', test: () => !!save.guild?.member },
  { id: 'op10', name: 'Netrunner', desc: 'Finish 10 Net Guild ops for Dex.', test: () => (save.guild?.opsDone || 0) >= 10 },
  { id: 'zeroday', name: 'Zero Day', desc: 'Finish a Zero Day op, the hardest work the Net Guild has.', test: () => (save.guild?.zeroDay || 0) >= 1 },
  { id: 'social', name: 'People person', desc: 'Have a proper chat with 6 different people.', test: () => Object.keys(save.talked).filter(k => !k.startsWith('hi_')).length >= 6 },
];
// guild reward outfits: given by the guilds for their quests, never sold
const REWARDS = [
  { id: 'arcade', guild: 'Net Guild', color: '#3fe6f0', need: 'Join the Net Guild: finish Dex\'s three entry jobs, then talk to him', test: () => !!save.guild?.member },
  { id: 'racer', guild: 'The Rust Choir', color: '#ff8a3a', need: 'Reach Welder rank in the Rust Choir', test: () => facRank('rust') >= 2 },
  { id: 'tide', guild: 'The Rust Choir', color: '#ff8a3a', need: 'Reach Cantor, the Rust Choir\'s top rank', test: () => facRank('rust') >= 4 },
];
const hasReward = id => save.rewards.includes(id) || (SETS.find(t => t.id === id)?.secret && save.secrets?.includes('egg'));
function rewardCheck() {
  for (const r of REWARDS) if (!hasReward(r.id) && r.test()) { save.rewards.push(r.id); const S = SETS.find(x => x.id === r.id);
    setTimeout(() => { banner(S?.name || r.id, `Guild reward from ${r.guild === 'Net Guild' ? 'the Net Guild' : r.guild}. Wear it at the mirror at home.`); audio.sfx('level'); }, 1800); saveNow(); }
}
const achQueue = [];
function achCheck() {
  let any = false;
  rewardCheck();
  for (const a of ACH) if (!save.ach.includes(a.id) && a.test()) { save.ach.push(a.id); achQueue.push(a); any = true; }
  if (any) { saveNow(); showAch(); }
}
let achBusy = false;
function showAch() {
  if (achBusy || !achQueue.length) return;
  const a = achQueue.shift(); achBusy = true;
  $('achname').textContent = a.name; $('achdesc').textContent = a.desc;
  const el = $('ach'); el.classList.remove('hidden'); requestAnimationFrame(() => el.classList.add('show')); audio.sfx('achieve');
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { el.classList.add('hidden'); achBusy = false; showAch(); }, 400); }, 3200);
}

// melee weapons from Iron & Ion. Hit frames are from her moveset file (30 fps); the third hit of a combo is a finisher.
const MELEE = [
  { id: 'bottle', name: 'Last Call', desc: 'A broken bottle with a taped grip. Fast jabs that cause minor bleeding.', cost: 900, inf: 0, dmg: 4.5, reach: 1.9, arc: 1.1, ts: 1.3,
    combo: ['Bottle_Jab', 'Bottle_Swipe', 'Bottle_Lunge'], hit: [6, 8, 8], quick: 'Bottle_Jab', qhit: 6, bleed: 'minor', effect: 'Minor bleed' },
  { id: 'bat', name: 'Encore', desc: 'A spray-painted bat wrapped in duct tape. Heavy swings that knock bots apart.', cost: 1600, inf: 10, dmg: 9, reach: 3.0, arc: 1.9, ts: 1.35, knock: 2.2, heavy: true,
    combo: ['Bat_Swing_1', 'Bat_Swing_2', 'Bat_Smash'], hit: [13, 12, 15], quick: 'Bat_Swing_1', qhit: 13, dismantle: true, effect: 'Bots fall apart · wide swing parries' },
  { id: 'sword', name: 'Plasma Sword', desc: 'A magenta plasma blade. Wide slashes that cause major bleeding.', cost: 2800, inf: 30, dmg: 8, reach: 2.5, arc: 1.5, ts: 1.3,
    combo: ['Sword_Slash_1', 'Sword_Slash_2', 'Sword_Slash_3'], hit: [10, 10, 14], quick: 'Sword_Thrust', qhit: 9, bleed: 'major', effect: 'Major bleed' },
  { id: 'riff', name: 'Riff', desc: 'A guitar axe with a splintered edge. Huge sweeps that tear bots apart.', cost: 3400, inf: 45, dmg: 12, reach: 3.3, arc: 2.3, ts: 1.3, knock: 1.6, heavy: true,
    combo: ['Riff_Chop', 'Riff_Sweep', 'Riff_JumpSlam'], hit: [13, 13, 17], quick: 'Riff_Chop', qhit: 13, dismantle: true, effect: 'Bots fall apart · wide swing parries' },
];
const meleeOf = id => MELEE.find(m => m.id === id);
// her power next to a fresh start: firepower (damage per second against one target) and toughness
function power() {
  const s = stats(), G = s.gun, eff = G.spread > 0.3 ? 0.6 : 1;
  let dps = s.dmg * G.dmg * (G.pellets * eff + 0.7 * s.extra) / s.interval;
  const W = save.wield && meleeOf(save.wield); if (W) { const mm = save.mods[W.id] || { dmg: 0, rate: 0 }; dps = Math.max(dps, s.core * (1 + 0.08 * modEff(mm.dmg)) * W.dmg * 0.6 * W.ts * (1 + 0.05 * modEff(mm.rate)) / 0.9); } // close range is riskier, so it counts for less
  return { off: dps / (1 / 0.3), tough: s.maxHp / 100 / (1 - s.armor) };
}
function stats() {
  const u = save.up, inStreet = mode === 'street', b = inStreet ? save.buff : null, ti = levelInfo(save.xp).ti;
  const o = (OUTFITS.find(x => x.id === save.outfit) || OUTFITS[0]).bonus, gun = GUNS.find(g => g.id === save.gun) || GUNS[0];
  const md = save.mods[gun.id] || { dmg: 0, rate: 0 }, rk = facRank('rust'), E = save.emp;
  return {
    gun, extra: u.multi,
    dmg: (1 + 0.2 * u.dmg) * (1 + 0.1 * ti) * (1 + (o.dmg || 0)) * (1 + 0.08 * modEff(md.dmg)),
    core: (1 + 0.2 * u.dmg) * (1 + 0.1 * ti) * (1 + (o.dmg || 0)), // her damage before gun mods, for melee
    interval: gun.interval / (1 + 0.12 * u.rate) * (b === 'coffee' ? 0.8 : 1) / (1 + 0.06 * modEff(md.rate)),
    scrapMul: rk >= 2 ? 1.3 : 1, bossScrap: rk >= 4 ? 2 : 1,
    emp: has('emp') ? { cd: Math.max(4, 16 - 2 * E.cd), stun: 2.5 + 0.7 * E.stun, dmg: E.dmg * 3 * (1 + 0.2 * u.dmg), radius: 4.2 + 0.25 * E.stun } : null,
    maxHp: 100 + 20 * u.hp + 10 * ti + (b === 'noodles' ? 30 : 0),
    speed: 4.2 * (1 + 0.6 * (1 - Math.pow(0.9, u.speed))) * (b === 'candy' ? 1.15 : 1) * (1 + (o.speed || 0)),
    magnet: (1.6 + 0.7 * u.magnet) * (1 + (o.magnet || 0)),
    armor: Math.min(0.6, (o.armor || 0) + (has('iron') ? 0.2 : 0)), dashCd: (has('dash') ? 0.5 : 0.9) * (1 - (o.dash || 0)), chipMul: 1 + (o.chips || 0) + (has('gold') ? 0.5 : 0),
    lucky: has('lucky'), chain: has('chain'), slowmo: has('slowmo'),
  };
}

// ---------- renderer and graphics quality ----------
const settings = loadSettings();
const audio = createAudio(settings);
const host = $('game');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.localClippingEnabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
const hubScene = new THREE.Scene();
hubScene.background = new THREE.Color(0x0b0812);
const rtMain = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rtMain);
const renderPass = new RenderPass(hubScene, camera);
composer.addPass(renderPass);
const gtao = new GTAOPass(hubScene, camera, 1, 1);
gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1.1 });
gtao.blendIntensity = 0.85; gtao.enabled = false;
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.3, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function setScene(sc) { renderPass.scene = sc; gtao.scene = sc; gtao.enabled = Q[settings.quality]?.ao && sc !== hubScene; }
function resize() {
  const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
const ro = new ResizeObserver(resize); ro.observe(host);
// a reflection map made from glowing neon panels, so metal, glass and wet ground pick up colour
const neonEnv = (() => {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0a0814);
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x0e0b18, side: THREE.BackSide })); sc.add(room);
  const strips = [[0xff4fa8, -12, 6, -19, 14, 2], [0x3fe6f0, 10, 8, -19, 10, 1.5], [0xa070ff, 19, 5, 4, 2, 12], [0xffb060, -19, 4, -6, 2, 8], [0x3fe6f0, -19, 9, 10, 2, 6], [0xff4fa8, 6, 3, 19, 16, 1.2], [0xd8d0ff, 0, 19, 0, 18, 18]];
  for (const [c, x, y, z, w, h] of strips) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 4, 0); if (y > 15) m.rotation.set(Math.PI / 2, 0, 0); sc.add(m); }
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(sc, 0.03).texture; pm.dispose();
  return tex;
})();
hubScene.environment = neonEnv; hubScene.environmentIntensity = 0.25;
const hubKey = new THREE.SpotLight(0xe8dcff, 6, 9, 1.0, 0.6, 1.2); hubKey.position.set(0.3, 2.65, 0.6); hubKey.target.position.set(0, 0, -0.4);
hubKey.shadow.mapSize.set(1024, 1024); hubKey.shadow.bias = -0.0006; hubKey.shadow.normalBias = 0.02;
hubScene.add(hubKey, hubKey.target);
const Q = {
  low: { pr: 1, bloom: false, samples: 0, shadows: false, ao: false },
  medium: { pr: 1.5, bloom: true, samples: 4, shadows: false, ao: false },
  high: { pr: 2, bloom: true, samples: 4, shadows: true, ao: true },
};
function applyQuality(q, keepToggles) {
  const P0 = Q[q] || Q.medium; settings.quality = Q[q] ? q : 'medium';
  if (!keepToggles) { settings.bloom = P0.bloom; settings.shadows = P0.shadows; settings.ao = P0.ao; }
  const c = { ...P0, bloom: settings.bloom, shadows: settings.shadows, ao: settings.ao };
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, c.pr));
  bloom.enabled = c.bloom;
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== c.samples) { rt.samples = c.samples; rt.dispose(); }
  if (renderer.shadowMap.enabled !== c.shadows) {
    renderer.shadowMap.enabled = c.shadows;
    for (const sc of [hubScene, street.scene, market.scene, barPlace.scene]) sc.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
  }
  hubKey.castShadow = c.shadows; street.setShadows(c.shadows); gtao.enabled = c.ao && renderPass.scene !== hubScene;
  resize();
}
// ---------- bedroom (safe zone) ----------
hubScene.add(new THREE.HemisphereLight(0x9c8ad8, 0x3a2a4a, 2.0));
hubScene.add(new THREE.AmbientLight(0x7a6a9a, 0.7));
for (const L of LIGHTS) { const pl = new THREE.PointLight(L.c, L.i * LIGHT_BOOST, L.d * 1.2, 1.6); pl.position.set(...L.p); hubScene.add(pl); L.obj = pl; }
const hubBoxes = [];
// cut away the ceiling and the top of the front wall so the high camera can see in
const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 2.3 * 1.3 - 0.18), new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.0)];
// structure (floor, walls, window, rug) stretches; each furniture group slides with the wall it stands against, or spreads out from the middle
const ROOM_STRUCT = /^(Floor|Ceiling|Wall_|Baseboards|LED_Strip_Warm_Baseboard|Window_|Neon_Trim_Window|Neon_Strip_Ceiling|Rug_Center)/;
const ROOM_GROUPS = [['Bed_Frame', /^(Bed_|LED_Strip_UnderBed|Fairy_Lights)/], ['Nightstand', /^(Nightstand|Lamp_Bedside)/], ['Desk', /^(Desk|Monitor_|Keyboard_RGB|Mouse|PC_Tower|Lamp_Desk|Cables_Desk)/],
  ['Couch_Frame', /^Couch_/], ['Side_Table_Round', /^(Side_Table_Round|Lantern_SideTable)/], ['Shelf_Right_1', /^Shelf_/]];
const roomShift = {};
function growRoom(room) {
  const S = ROOM_SCALE, k = S - 1, bb = new THREE.Box3(), c = new THREE.Vector3();
  const slide = (mn, mx, ct, lim, wall) => mn < -lim ? -wall * k : mx > lim ? wall * k : ct * k;
  const top = room.children.filter(o => !o.isLight);
  const deltaOf = o => { bb.setFromObject(o); bb.getCenter(c); return [slide(bb.min.x, bb.max.x, c.x, 2.2, 2.6), slide(bb.min.z, bb.max.z, c.z, 2.0, 2.3)]; };
  const lead = {}; for (const [n] of ROOM_GROUPS) { const o = room.getObjectByName(n); if (o) lead[n] = deltaOf(o); }
  for (const o of top) {
    if (ROOM_STRUCT.test(o.name)) { o.scale.set(S, 1, S); o.position.x *= S; o.position.z *= S; continue; }
    const grp = ROOM_GROUPS.find(([, re]) => re.test(o.name)), d = grp && lead[grp[0]] ? lead[grp[0]] : deltaOf(o);
    o.position.x += d[0]; o.position.z += d[1];
  }
  Object.assign(roomShift, lead); roomShift.Window_Frame = null;
  // wall up the old doorway in the front wall
  const fw = room.getObjectByName('Wall_Front_Doorway');
  if (fw) { const plug = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.16), fw.material); plug.position.set(-1.775 * S, 1.35, 2.36 * S); plug.castShadow = plug.receiveShadow = true; room.add(plug); }
  room.updateMatrixWorld(true);
  // move the lamps, stations and their markers to match
  for (const L of LIGHTS) if (L.g && lead[L.g]) { L.obj.position.x += lead[L.g][0]; L.obj.position.z += lead[L.g][1]; }
  for (const s of STATIONS) {
    if (!s.g) continue;
    const d = s.g === 'Window_Frame' ? [s.at[0] * k, -2.3 * k] : lead[s.g]; if (!d) continue;
    s.at[0] += d[0]; s.at[1] += d[1]; s.mark[0] += d[0]; s.mark[2] += d[1];
    if (s.sprite) s.sprite.position.set(...s.mark);
  }
}
function buildHub(gltf) {
  const room = gltf.scene, drop = [];
  room.traverse(o => {
    if (o.isLight) drop.push(o);
    if (o.isMesh) {
      if (['Ceiling', 'Door_Entry_Open', 'Door_Frame', 'Door_Threshold_Outside'].includes(o.name)) o.visible = false; // the old doorway is walled up: the arcade machine is the way out
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m.clippingPlanes = clip; m.clipIntersection = true; m.side = THREE.FrontSide;
        if (m.emissive && m.emissiveIntensity > 1) {
          const n = m.name || '';
          m.emissiveIntensity *= /Neon|LED|Bulb/.test(n) ? LED_GLOW : /Screen|City/.test(n) ? 0.7 : 0.6;
        }
      }
    }
  });
  drop.forEach(l => l.parent.remove(l));
  room.traverse(o => { if (o.isMesh && o.name !== 'Ceiling') { o.castShadow = true; o.receiveShadow = true; } });
  hubScene.add(room);
  room.updateMatrixWorld(true);
  for (const n of ['Shelf_Right_1', 'Shelf_Right_2', 'Shelf_Books_Lower', 'Shelf_Plant_Small', 'Shelf_Speaker', 'Shelf_Bottle_And_Cup', 'Shelf_Figurine']) { const o = room.getObjectByName(n); if (o) o.position.z += 1.6; }
  growRoom(room);
  // the window: a live view of the city instead of a flat picture, with rain running down the glass
  const view = room.getObjectByName('Window_CityBackdrop_Night');
  if (view) {
    city = createCity(renderer);
    city.texture.wrapT = THREE.RepeatWrapping; city.texture.repeat.y = -1; city.texture.offset.y = 1;
    view.material = new THREE.MeshBasicMaterial({ map: city.texture, color: 0xffffff, side: THREE.DoubleSide });
    const dc = document.createElement('canvas'); dc.width = 128; dc.height = 128; const dx = dc.getContext('2d');
    for (let i = 0; i < 90; i++) { const x = Math.random() * 128, y = Math.random() * 128, r = 0.6 + Math.random() * 1.6; dx.fillStyle = 'rgba(220,230,255,.5)'; dx.beginPath(); dx.arc(x, y, r, 0, 7); dx.fill(); if (Math.random() < 0.3) { dx.fillStyle = 'rgba(220,230,255,.18)'; dx.fillRect(x - 0.4, y - 14, 0.8, 14); } }
    const dt0 = new THREE.CanvasTexture(dc); dt0.wrapS = dt0.wrapT = THREE.RepeatWrapping; dt0.repeat.set(2.2, 1.4);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ map: dt0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    view.geometry.computeBoundingBox(); const bb = view.geometry.boundingBox, c0 = bb.getCenter(new THREE.Vector3()); view.localToWorld(c0);
    glass.position.set(c0.x, c0.y, c0.z + 0.012); glass.scale.x = ROOM_SCALE; hubScene.add(glass); city.glass = dt0;
  }
  for (const n of SOLID) {
    const o = room.getObjectByName(n); if (!o || !o.visible) continue;
    const b = new THREE.Box3().setFromObject(o);
    hubBoxes.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z });
  }
  // a standing mirror for changing outfits
  const mirror = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.78), new THREE.MeshStandardMaterial({ color: 0x1a1622, roughness: 0.4, metalness: 0.5 }));
  frame.position.y = 0.88; mirror.add(frame);
  const glassTex = canvasTex(64, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#6b5a9a'); g.addColorStop(0.5, '#b8a8ff'); g.addColorStop(1, '#3e3266'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.55), new THREE.MeshStandardMaterial({ map: glassTex, emissive: 0xffffff, emissiveMap: glassTex, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.4 }));
  glass.rotation.y = Math.PI / 2; glass.position.set(0.045, 0.9, 0); mirror.add(glass);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.72, 0.02), new THREE.MeshStandardMaterial({ color: 0x3fe6f0, emissive: 0x3fe6f0, emissiveIntensity: 1 }));
  for (const z of [-0.4, 0.4]) { const e = edge.clone(); e.position.set(0.05, 0.88, z); mirror.add(e); }
  mirror.position.set(3.3, 0, -2.4); mirror.rotation.y = Math.PI; hubScene.add(mirror); // on the right wall, in the back corner, facing into the room
  hubBoxes.push({ x0: 3.2, x1: 3.4, z0: -2.8, z1: -2.0 });

  // second door: out to the safe night market
  const d2 = new THREE.Group(); d2.position.set(2.57 * 1.3 - 0.02, 0, -1.3);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.05, 0.92), new THREE.MeshStandardMaterial({ color: 0x15111e, roughness: 0.5, metalness: 0.3 })); panel.position.y = 1.03; d2.add(panel);
  const trim = new THREE.MeshStandardMaterial({ color: 0x3fe6f0, emissive: 0x3fe6f0, emissiveIntensity: 0.9 });
  for (const [w, h, z, y] of [[0.04, 2.1, -0.48, 1.05], [0.04, 2.1, 0.48, 1.05], [0.04, 0.04, 0, 2.1]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, w === 0.04 && h > 1 ? 0.04 : 0.98), trim); m.position.set(-0.02, y, z); d2.add(m); }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc0c4d0, metalness: 0.9, roughness: 0.2 })); knob.position.set(-0.05, 1.0, 0.36); d2.add(knob);
  const mt = canvasTex(256, 64, (x, w, h) => { x.font = '700 34px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#3fe6f0'; x.shadowBlur = 10; x.fillStyle = '#e8fdff'; x.fillText('MARKET', w / 2, h / 2); });
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.175), new THREE.MeshBasicMaterial({ map: mt, transparent: true })); lbl.rotation.y = -Math.PI / 2; lbl.position.set(-0.04, 2.25, 0); d2.add(lbl);
  hubScene.add(d2);
  hubBoxes.push({ x0: 3.24, x1: 3.4, z0: -1.8, z1: -0.8 });
  buildArcade();
}

// ---------- the arcade machine: her way into the fight ----------
let city = null;
const arcade = { g: null, screen: null, tex: null, cv: null, t: 0, flash: 0, light: null, front: new THREE.Vector3() };
function buildArcade() {
  const g = new THREE.Group(); g.position.set(-2.6 * 1.3 + 0.32, 0, 1.75); g.rotation.y = Math.PI / 2; // back flush to the left wall, screen facing into the room
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.3, ...o });
  const body = M(0x1a1230), edge = new THREE.MeshStandardMaterial({ color: 0xa070ff, emissive: 0xa070ff, emissiveIntensity: 1.6 }), cyanM = new THREE.MeshStandardMaterial({ color: 0x3fe6f0, emissive: 0x3fe6f0, emissiveIntensity: 1.6 });
  const rb = (w, h, d, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.02, w / 3, h / 3, d / 3)), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // side art: a neon owl wing and stripes
  const side = canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#140c26'; x.fillRect(0, 0, w, h); const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff4fa8'); gr.addColorStop(1, '#3fe6f0'); x.strokeStyle = gr; x.lineWidth = 10; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(30, 120 + i * 50); x.quadraticCurveTo(140, 60 + i * 40, 230, 100 + i * 60); x.stroke(); } x.fillStyle = '#ffd060'; x.font = '700 52px "Pixelify Sans", sans-serif'; x.save(); x.translate(60, 470); x.rotate(-Math.PI / 2); x.fillText('NIGHT RAID', 0, 0); x.restore(); });
  const sideM = M(0xffffff, { map: side, emissive: 0xffffff, emissiveMap: side, emissiveIntensity: 0.35 });
  for (const sx of [-1, 1]) { rb(0.04, 1.8, 0.62, sideM, 0.31 * sx, 0.9, 0); rb(0.045, 1.8, 0.02, edge, 0.31 * sx, 0.9, 0.31); }
  rb(0.58, 0.95, 0.58, body, 0, 0.475, 0);                     // lower cabinet
  rb(0.58, 0.72, 0.4, body, 0, 1.42, -0.09);                    // screen housing
  rb(0.6, 0.06, 0.34, M(0x241838), 0, 1.0, 0.2, -0.28);       // control panel
  rb(0.58, 0.18, 0.2, body, 0, 1.86, 0.02);                     // marquee box
  // marquee
  const mq = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#0c0818'; x.fillRect(0, 0, w, h); x.font = '700 40px "Pixelify Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff4fa8'; x.shadowBlur = 12; x.fillStyle = '#ffe8f6'; x.fillText('NIGHT RAID', w / 2, h / 2 + 2); });
  const marq = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.14), new THREE.MeshBasicMaterial({ map: mq })); marq.position.set(0, 1.86, 0.125); g.add(marq);
  // live attract-mode screen, drawn on a canvas
  arcade.cv = document.createElement('canvas'); arcade.cv.width = 160; arcade.cv.height = 128;
  arcade.tex = new THREE.CanvasTexture(arcade.cv); arcade.tex.colorSpace = THREE.SRGBColorSpace; arcade.tex.magFilter = THREE.NearestFilter;
  arcade.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.37), new THREE.MeshBasicMaterial({ map: arcade.tex, toneMapped: false }));
  arcade.screen.position.set(0, 1.43, 0.115); arcade.screen.rotation.x = -0.18; g.add(arcade.screen);
  rb(0.52, 0.03, 0.02, cyanM, 0, 1.64, 0.115); rb(0.52, 0.03, 0.02, cyanM, 0, 1.22, 0.115);
  // joystick, buttons and coin slots
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), M(0x111111)); stick.position.set(-0.13, 1.07, 0.2); g.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff3050, emissive: 0xff3050, emissiveIntensity: 0.6 })); knob.position.set(-0.13, 1.12, 0.2); g.add(knob);
  [[0.04, 0xffd060], [0.11, 0x3fe6f0], [0.18, 0xff4fa8], [0.075, 0x8cff3a]].forEach(([x, c], i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2 })); b.position.set(x, 1.04 + (i > 2 ? 0 : 0.012), i > 2 ? 0.26 : 0.18); b.rotation.x = -0.28; g.add(b); });
  for (const x of [-0.08, 0.08]) rb(0.05, 0.08, 0.01, new THREE.MeshStandardMaterial({ color: 0xff3050, emissive: 0xff3050, emissiveIntensity: 1.4 }), x, 0.6, 0.292);
  arcade.light = new THREE.PointLight(0x7fd8ff, 2.2, 3, 1.6); arcade.light.position.set(0, 1.4, 0.45); g.add(arcade.light);
  hubScene.add(g); arcade.g = g;
  g.updateMatrixWorld(true); arcade.front.set(0, 1.2, 0.3).applyMatrix4(g.matrixWorld);
  hubBoxes.push({ x0: -3.4, x1: -2.74, z0: 1.42, z1: 2.08 });
  drawArcade(0);
}
function drawArcade(t) {
  const c = arcade.cv.getContext('2d'), W = 160, H = 128;
  c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#2a1650'; c.lineWidth = 1; // scrolling neon grid
  for (let i = 0; i < 9; i++) { const y = 70 + ((i * 8 + t * 20) % 64); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(W / 2 + i * 6, 70); c.lineTo(W / 2 + i * 26, H); c.stroke(); }
  c.fillStyle = '#ff4fa8'; c.beginPath(); c.arc(W / 2, 64, 22, Math.PI, 0); c.fill();
  c.fillStyle = '#05030c'; for (let i = 0; i < 5; i++) c.fillRect(W / 2 - 24, 48 + i * 4, 48, 1.5);
  for (let i = 0; i < 4; i++) { const x = (i * 47 + t * 40) % (W + 20) - 10, y = 18 + i * 9; c.fillStyle = i % 2 ? '#ff3050' : '#ffd060'; c.fillRect(x, y, 6, 6); c.fillRect(x - 3, y + 2, 12, 2); }
  c.fillStyle = '#3fe6f0'; c.fillRect(W / 2 - 3 + Math.sin(t * 3) * 30, 100, 6, 8);
  c.font = '700 13px "Pixelify Sans", monospace'; c.textAlign = 'center';
  c.fillStyle = '#fff'; c.fillText('NIGHT RAID', W / 2, 14);
  if (Math.floor(t * 2) % 2) { c.fillStyle = '#ffd060'; c.fillText('PRESS E TO PLAY', W / 2, 122); }
  if (arcade.flash > 0) { c.fillStyle = `rgba(200,250,255,${Math.min(1, arcade.flash)})`; c.fillRect(0, 0, W, H); }
  for (let y = 0; y < H; y += 2) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y, W, 1); }
  arcade.tex.needsUpdate = true;
}

// ---------- the digitize cutscene between her room and the fight ----------
let warp = null;
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
beam.position.y = 3.5;
const wcv = () => $('warpcv');
function startWarp(dir) {
  if (warp || fading) return;
  warp = { dir, t: 0, mid: false, seed: Array.from({ length: 24 * 14 }, () => Math.random()) };
  keys.clear(); mouse.down = false;
  if (talk) { talk = null; $('talk').classList.add('hidden'); }
  if (menuOpen) closeMenu();
  audio.sfx(dir === 'out' ? 'warp' : 'warpBack');
  const c = wcv(); c.width = 24 * 8; c.height = 14 * 8; $('warp').classList.remove('hidden');
  if (dir === 'home') { (street.scene).add(beam); beam.position.x = pl.x; beam.position.z = pl.z; }
  if (dir === 'out') arcade.flash = 1.5;
}
const smooth = k => k * k * (3 - 2 * k);
function warpFrame(dt) {
  const W = warp, MID = 0.95, END = 1.9; if (W.hold) W.t = MID; else W.t += dt; // hold: a loading screen is up
  const T = W.t, cover = T < MID ? smooth(Math.min(1, T / MID)) : 1 - smooth(Math.min(1, (T - MID) / (END - MID)));
  // pixel blocks fill the screen, then clear away
  const c = wcv().getContext('2d'); c.clearRect(0, 0, 192, 112);
  for (let i = 0; i < W.seed.length; i++) {
    const r = W.seed[i]; if (r > cover * 1.15) continue;
    const x = (i % 24) * 8, y = Math.floor(i / 24) * 8, k = (r * 7 + T * 3) % 1;
    c.fillStyle = k < 0.55 ? '#07040f' : k < 0.75 ? '#2a1650' : k < 0.9 ? '#3fe6f0' : '#ff4fa8'; c.fillRect(x, y, 8, 8);
  }
  $('warp').style.setProperty('--glitch', cover.toFixed(2));
  $('warptext').textContent = W.dir === 'out' ? (W.mid ? `ENTERING ${(street.area()?.name || 'THE STREET').toUpperCase()}` : 'INSERT COIN... LOADING') : 'LOGGING OUT... HOME';
  $('warptext').style.opacity = cover > 0.6 ? 1 : 0;
  if (!W.mid && T >= MID && !W.hold) {
    const swap = () => { W.mid = true; if (W.dir === 'out') enterStreet(); else enterHome(); camSnap = true; };
    if (W.dir === 'out' && arcadePick?.endless && !contract && settings.loads) W.hold = loading.play('riff', { secs: 2.8, label: 'Endless Swarm', mid: swap, done() { W.hold = false; } });
    if (!W.hold) swap();
  }
  // her body: pulled into the screen, then rebuilt on the other side
  let s = 1, pos = null;
  if (!W.mid) {
    const k = smooth(Math.min(1, T / MID)); s = 1 - 0.9 * k;
    if (W.dir === 'out') pos = [pl.x + (arcade.front.x - pl.x) * k, (arcade.front.y - 0.6) * k, pl.z + (arcade.front.z - pl.z) * k];
    beam.material.opacity = W.dir === 'home' ? 0.7 * k : 0;
  } else {
    const k = smooth(Math.min(1, (T - MID) / (END - MID))); s = 0.1 + 0.9 * k;
    if (W.dir === 'home') pos = [arcade.front.x + (pl.x - arcade.front.x) * k, (arcade.front.y - 0.6) * (1 - k), arcade.front.z + (pl.z - arcade.front.z) * k];
    beam.material.opacity = W.dir === 'out' ? 0.7 * (1 - k) : 0;
    if (W.dir === 'out' && beam.parent !== street.scene) { street.scene.add(beam); beam.position.x = pl.x; beam.position.z = pl.z; }
  }
  if (P) {
    if (pos) P.g.position.set(pos[0], pos[1], pos[2]);
    P.g.scale.set(s, s * (1 + (1 - s) * 1.6), s);
    P.g.visible = s > 0.95 || Math.random() < 0.35 + s * 0.6;
  }
  arcade.flash = Math.max(0, arcade.flash - dt * 1.5);
  if (T >= END) { const after = W.after; warp = null; after && setTimeout(after, 150); if (P) { P.g.scale.set(1, 1, 1); P.g.visible = true; } beam.parent?.remove(beam); beam.material.opacity = 0; $('warp').classList.add('hidden'); }
}

// station markers
function markerTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'); x.translate(32, 32); x.rotate(Math.PI / 4);
  x.fillStyle = '#fff'; x.fillRect(-13, -13, 26, 26); x.clearRect(-6, -6, 12, 12);
  return new THREE.CanvasTexture(cv);
}
const mtex = markerTex();
function addMarkers(scene, list) {
  for (const s of list) {
    const c = s.id === 'door' ? 0xc8a0ff : s.id.startsWith('npc:') ? 0xffd36b : 0x5ff2ff;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mtex, color: c, transparent: true, depthTest: false }));
    sp.scale.setScalar(0.16); sp.position.set(...s.mark); sp.renderOrder = 10; s.sprite = sp; scene.add(sp);
  }
}
addMarkers(hubScene, STATIONS);
const market = createMarket(), barPlace = createBar();
addMarkers(market.scene, market.stations); addMarkers(barPlace.scene, barPlace.stations);
market.scene.environment = neonEnv; market.scene.environmentIntensity = 0.9;
barPlace.scene.environment = neonEnv; barPlace.scene.environmentIntensity = 0.5;
for (const st of market.stations) st.sprite.scale.setScalar(0.3);
for (const st of barPlace.stations) st.sprite.scale.setScalar(0.24);
const hubCam = (p, tv, tl, aspect) => { tv.set(p.x * 0.4, 6.4, 5.7 + p.z * 0.3); tl.set(p.x * 0.6, 0.5, p.z * 0.6 - 0.3); return aspect < 0.8 ? 74 : 50; };
const PLACES = {
  hub: { scene: hubScene, boxes: hubBoxes, bounds: ROOM, stations: STATIONS, cam: hubCam, speed: 2.3 },
  market, bar: barPlace,
};
const isSafe = () => mode === 'hub' || mode === 'market' || mode === 'bar';
// people walking around the market and the bar
const walkers = {
  market: createWalkers(market.scene, { area: market.walkArea, boxes: market.boxes, people: PASSERSBY.market, bubbleRoot: $('bubbles') }),
  bar: createWalkers(barPlace.scene, { area: barPlace.walkArea, boxes: barPlace.boxes, people: PASSERSBY.bar, bubbleRoot: $('bubbles') }),
};
const projV = new THREE.Vector3();
function project(v) {
  projV.copy(v).project(camera); const r = cvs.getBoundingClientRect();
  return { x: (projV.x + 1) / 2 * r.width, y: (1 - projV.y) / 2 * r.height, on: projV.z < 1 && Math.abs(projV.x) < 1.05 && Math.abs(projV.y) < 1.05 };
}

// ---------- street ----------
const streetCtx = {
  get save() { return save; },
  plevel: () => levelInfo(save.xp).lv,
  power: () => power(),
  banner, saveNow,
  addChips(n) { save.chips += n; tripChips += n; hud(); },
  addScrap(n) { save.scrap += n; save.st.scrap += n; tripScrap += n; hud(); },
  heal(n) { pl.hp = Math.min(stats().maxHp, pl.hp + n); hud(); },
  teleport(x, z) { pl.x = x; pl.z = z; pl.vx = pl.vz = 0; pl.kbx = pl.kbz = 0; camSnap = true; },
  addStim() { if ((save.stims || 0) >= STIM_MAX) return false; save.stims = (save.stims || 0) + 1; hud(); popText(`Stim kit ${save.stims}/${STIM_MAX}`, pl.x, pl.z); return true; },
  addXp(n, x, z) {
    const before = levelInfo(save.xp);
    save.xp += n; popText(`+${n} XP`, x, z, n >= 500 ? 'big' : '');
    const after = levelInfo(save.xp);
    if (after.lv > before.lv) audio.sfx('level');
    if (after.ti > before.ti) banner(`Tier ${after.ti + 1}: ${after.tier.name}`, `+10% damage and +10 max health. Upgrades up to level ${(after.ti + 1) * 5} unlocked.`);
    else if (after.lv > before.lv) banner(`Level ${after.lv}`, after.lv + 1 >= (TIERS[after.ti + 1]?.lv || Infinity) ? `Next level: ${TIERS[after.ti + 1].name}` : '');
    hud();
  },
  bossBar(frac, name) {
    $('boss').classList.toggle('hidden', frac == null);
    if (frac != null) { $('bossfill').style.width = Math.max(0, frac * 100) + '%'; if (name) $('bossname').textContent = name; }
  },
  cutscene(kind, n, done, boss) {
    const go = () => { if (kind === 'boss') bossCheck(() => cutscene(kind, n, done, boss), boss); else cutscene(kind, n, done, boss); };
    if (warp) warp.after = go; else go();
  },
  onBossDown(n, boss) { save.st.boss++; setTimeout(() => mode === 'street' && cutscene('down', n, () => audio.music(street.theme() || 'combat', 1), boss), 1300); },
  shake(a) { shakeAmt = Math.max(shakeAmt, a); },
  pop(t, x, z) { popText(t, x, z, ''); },
  sfx(n, a) { audio.sfx(n, a); },
  onCombo(n, mult) {
    const el = $('combo');
    if (n < 2) { el.classList.remove('show'); return; }
    audio.sfx('combo', n);
    $('combon').textContent = `${n}x combo`; $('combom').textContent = `Rewards x${mult.toFixed(1)}`;
    el.classList.add('show'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (n > (save.bestCombo || 0)) save.bestCombo = n;
  },
  rollRare() { // a rare item she doesn't have yet, or nothing if she has them all
    const left = RARES.filter(r => r.kind === 'gun' ? !save.guns.includes(r.id) : !has(r.id));
    return left.length ? left[Math.floor(Math.random() * left.length)] : null;
  },
  loot(item) {
    if (item.kind === 'gun' && !save.guns.includes(item.id)) save.guns.push(item.id);
    if (item.kind === 'perk' && !has(item.id)) { save.perks.push(item.id); tripPerks.push(item.id); }
    banner(`Got: ${item.name}`, item.kind === 'gun' ? 'Rare gun. Switch to it with the mouse wheel or the number keys.' : 'Rare perk, unsecured. Get home alive to keep it.');
    saveNow(); hud();
  },
  onHit(x, z, dmg) { const now = performance.now(); if (now - hitNumT < 70) return; hitNumT = now; popText(String(Math.max(1, Math.round(dmg * 10) / 10)), x, z, 'hit'); },
  onKill(kind) { save.st.kills++; if (endlessRun) endlessRun.kills++; gainRage(); questTick('kill', kind); if (has('leech')) { pl.hp = Math.min(stats().maxHp, pl.hp + 2); } },
  onParry(x, z) { if (parryWin) { parryWin = false; parryCd = 0.7; } audio.sfx('parry'); popText('Parried!', x, z, 'big'); questTick('parry'); shakeAmt = Math.max(shakeAmt, 0.15); },
  onMission(win, M) {
    const c = contract, G = c ? giverOf(c) : GIVERS[0];
    setTimeout(() => {
      if (mode !== 'street') return;
      if (!win) { banner(c?.guild ? 'Guild job failed' : 'Contract failed', { defend: 'The core was destroyed', escort: 'The courier bot was destroyed', relay: 'The trace found you', breach: 'The vault sealed shut' }[M.type] || 'Try again'); contract = null; setTimeout(() => mode === 'street' && startWarp('home'), 2200); return; }
      if (c.op) { // a procedural Net Guild op from Dex
        const P0 = c.pay, r = Math.random() < P0.rare ? streetCtx.rollRare() : null;
        save.chips += P0.chips; save.scrap += P0.scrap; save.inf += P0.inf; save.cdone++; save.guild.opsDone++; if (c.diff === 4) save.guild.zeroDay++;
        save.guild.ops = save.guild.ops.filter(o => o.id !== c.id); refillOps(true); contract = null; streetCtx.addXp(P0.xp, pl.x, pl.z); saveNow(); hud();
        const [mine, theirs] = MISSION_WRAP[c.type] || ['Done.', 'Nice work.'];
        const lines = [{ who: 'nyx', text: mine }, { who: 'boss', text: c.diff >= 3 ? `${OP_DIFFS[c.diff].name} work and you walked out. ${c.corp} is going to be rebuilding for weeks.` : theirs }, { who: 'nyx', text: homeLine(M) }];
        cutscene('mission', 1, () => { if (r) streetCtx.loot(r); banner(`${c.name} complete`, `+${P0.chips} chips · +${P0.scrap} scrap · +${P0.inf} influence${r ? ' · ' + r.name : ''}`); setTimeout(() => mode === 'street' && startWarp('home'), 1600); }, { full: 'Dex', id: 'dex', title: `Net Guild · ${c.name}`, lines, pic: dexPortrait() });
        return;
      }
      if (c.guild) { // a Net Guild entry job
        const gp = GUILD_PAY[c.type]; save.chips += gp.chips; save.scrap += gp.scrap; save.inf += gp.inf; save.cdone++;
        if (!save.guild.done.includes(c.type)) save.guild.done.push(c.type);
        const all = GUILD_JOBS.every(j => save.guild.done.includes(j)), r = streetCtx.rollRare(); contract = null; saveNow(); hud();
        const [mine, theirs] = MISSION_WRAP[c.type];
        const lines = [{ who: 'nyx', text: mine }, { who: 'boss', text: theirs }, ...(all ? GUILD_DONE : [{ who: 'boss', text: `${2 - GUILD_JOBS.indexOf(c.type)} more and you're in. Next job is on your PC.` }]), { who: 'nyx', text: homeLine(M) }];
        cutscene('mission', 1, () => { if (r) streetCtx.loot(r); banner(all ? 'Net Guild jobs done' : 'Guild job complete', `+${gp.chips} chips · +${gp.scrap} scrap · +${gp.inf} influence${r ? ' · ' + r.name : ''}`); setTimeout(() => mode === 'street' && startWarp('home'), 1600); }, { full: 'Dex', id: 'dex', title: all ? 'Net Guild: three for three' : 'Guild job complete', lines, pic: dexPortrait() });
        return;
      }
      const pay = contractPay(c);
      save.chips += pay.chips; save.scrap += pay.scrap; save.inf += pay.inf; save.cdone++; save.ctypes[c.type] = true;
      if (G.faction) addRep(G.faction, pay.rep);
      save.board = save.board.filter(b => b !== c); contract = null;
      const r = pay.rare ? streetCtx.rollRare() : null;
      saveNow(); hud();
      cutscene('mission', 1, () => { if (r) streetCtx.loot(r); banner('Contract complete', `+${pay.chips} chips · +${pay.scrap} scrap · +${pay.inf} influence${r ? ' · ' + r.name : ''}`); setTimeout(() => mode === 'street' && startWarp('home'), 1600); }, { full: G.name, id: 'mission', giver: G, mission: M });
    }, 900);
  },
  onWaveStart(n) { waveHit = false; if (n % 5) audio.music(street.theme() || 'combat', n);
    if (endlessRun) { const tip = ENDLESS_TIPS[n] || (n % 10 === 0 ? ['Wave ' + n, 'The swarm keeps getting faster. Keep moving'] : n % 5 === 0 ? ['Elite pack', 'Glowing elite drones lead this wave'] : null); if (tip) setTimeout(() => banner(...tip), 300); } },
  onWaveClear(n) { tripWaves++; questTick('streak', null, tripWaves); if (!waveHit) questTick('flawless'); showClearBox(n); },
  onTutorialDone() { if (save.tut.stage !== 'fight') return; save.tut.stage = 'done'; save.chips += 100; streetCtx.addXp(200, pl.x, pl.z); saveNow(); hud();
    setTimeout(() => banner('Tutorial complete', '+200 XP · +100 chips'), 600); },
  onEndlessWave(n) { if (!endlessRun) return; endlessRun.waves = n; if (n > save.endless.best) { const first = save.endless.best === endlessRun.best0; save.endless.best = n; if (first) setTimeout(() => banner('New best!', `${n} waves survived`), 1400); } saveNow(); },
};
const street = createStreet(streetCtx);
let hitNumT = 0, waveHit = false, tripWaves = 0, tripScrap = 0, empCd = 0;
street.scene.environment = neonEnv; street.scene.environmentIntensity = 0.6;

// ---------- player ----------
let P = null;
const pl = { x: 0.3, z: 0.2, face: Math.PI, vx: 0, vz: 0, hp: 100, inv: 0, dashT: 0, dashCd: 0, dx: 0, dz: 0, fireCd: 0, kbx: 0, kbz: 0, bleed: 0, stun: 0, stunImm: 0 };
let mode = 'title'; // title | hub | market | bar | street | dead
let paused = false, windUsed = false, parryT = 0, parryCd = 0, parryWin = false, sweepT = 0, sweepW = null; // sweep: a heavy swing parries everything in its arc while it lasts
let menuOpen = null, talk = null, tripChips = 0, fading = false;

// ---------- loading ----------
const bar = $('bar').firstElementChild;
let loaded = 0;
function step(n) { loaded += n; bar.style.width = Math.min(100, loaded) + '%'; if (loaded < 100) loading.progress(loaded / 100); }
Promise.all([
  import('./room-data.js').then(m => new GLTFLoader().parseAsync(decodeB64(m.default), '')).then(g => { buildHub(g); step(50); }),
  import('./hero-data.js').then(m => loadPlayer(m.default, 'garment-mask.png')).then(p => { P = p; step(50); }),
]).then(() => {
  loadSave(hot?.data);
  applyLook();
  hubScene.add(P.g); P.setGun(save.gun); P.setArmed(false);
  setTimeout(loadDex, 1500); setTimeout(loadJuno, 1000); setTimeout(loadMelee, 500);
  P.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  applySettings(); applyQuality(settings.quality, true);
  pl.hp = save.hp;
  titleState(); $('start').focus();
  requestAnimationFrame(frame);
  loading.progress(1, !settings.loads);
}).catch(err => { loading.cancel(); $('err').textContent = 'The game could not load. Try reloading the page.'; console.error(err); });

// ---------- input ----------
const keys = new Set();
let mouse = { x: 0, y: 0, down: false, seen: false };
// key bindings: every action can be moved to another key in the menu; arrow keys always move too
const ACTIONS = [
  { id: 'up', name: 'Move up', def: 'w' }, { id: 'down', name: 'Move down', def: 's' }, { id: 'left', name: 'Move left', def: 'a' }, { id: 'right', name: 'Move right', def: 'd' },
  { id: 'dash', name: 'Dash (also right click)', def: ' ' }, { id: 'use', name: 'Use, talk, parry, melee', def: 'e' }, { id: 'emp', name: 'EMP pulse, or Rage when the bar is full', def: 'q' }, { id: 'heal', name: 'Use a stim kit (+40 health)', def: 'h' },
  { id: 'inv', name: 'Inventory', def: 'tab' }, { id: 'menu', name: 'Menu (Esc works too)', def: 'p' }, { id: 'next', name: 'Next wave early', def: 'f' }, { id: 'home', name: 'Go home after a wave', def: 't' },
];
const key = a => settings.keys[a] || ACTIONS.find(x => x.id === a).def;
const keyName = k => ({ ' ': 'Space', tab: 'Tab', enter: 'Enter', shift: 'Shift', control: 'Ctrl', alt: 'Alt', arrowup: 'Up arrow', arrowdown: 'Down arrow', arrowleft: 'Left arrow', arrowright: 'Right arrow' }[k] || k.toUpperCase());
let rebinding = null;
// something typed on the PC's Achievements tab
let secretBuf = '';
const secretHash = s => { let x = 5381; for (const c of s) x = ((x * 33) ^ c.charCodeAt(0)) >>> 0; return x; };
function secretKey(ch) {
  secretBuf = (secretBuf + ch.toLowerCase()).slice(-4);
  if (secretBuf.length === 4 && secretHash(secretBuf) === 2087880331) { secretBuf = ''; findOnesie(); }
}
addEventListener('keydown', e => {
  if (menuOpen !== 'desk' || menuTab !== 'ach' || e.target?.id === 'achcode') return;
  if (e.key.length === 1 && /[a-z]/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.stopImmediatePropagation(); secretKey(e.key); }
}, true);
addEventListener('input', e => { if (e.target?.id !== 'achcode') return; const v = e.target.value; e.target.value = ''; for (const c of v) if (/[a-z]/i.test(c)) secretKey(c); });
$('mtitle').addEventListener('click', () => { if (menuOpen === 'desk' && menuTab === 'ach') $('achcode')?.focus(); }); // phones: tap the title to type
function findOnesie() {
  if (save.secrets.includes('egg')) { audio.sfx('deny'); return; }
  save.secrets.push('egg'); saveNow(); closeMenu();
  const pic = (() => { try { return lookPic('set:egg', ''); } catch { return ''; } })();
  cutscene('story', 1, () => { banner('Secret outfit found', 'The Eggplant Onesie is at your mirror, short and full length'); audio.sfx('achieve'); }, { id: 'egg', full: 'Behind the PC', title: 'A secret behind the PC', pic, lines: [
    { who: 'nyx', text: 'Okay, why is the PC fan rattling like that?' },
    { who: 'nyx', text: 'Something is stuck back here. Hang on...' },
    { who: 'boss', text: '*A dusty, very soft, very purple bundle drops out from behind the tower.*' },
    { who: 'nyx', text: 'An eggplant onesie. With little leaf trim. And matching socks.' },
    { who: 'nyx', text: "I have zero memory of buying this. I'm keeping it forever." },
  ] });
}
addEventListener('keydown', e => {
  if (!rebinding) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const k = e.key.toLowerCase();
  if (k !== 'escape' && !/^[1-6]$/.test(k)) {
    const other = ACTIONS.find(a => a.id !== rebinding && key(a.id) === k); // swap if the key was taken
    if (other) settings.keys[other.id] = key(rebinding);
    settings.keys[rebinding] = k; saveSettings(settings); setHelp?.();
  }
  rebinding = null; renderPause();
}, true);
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) || (k === 'tab' && !paused && !menuOpen && mode !== 'title')) e.preventDefault();
  if (!$('runover').classList.contains('hidden')) { if (k === 'escape' || k === 'enter' || k === ' ') { e.preventDefault(); $('runover').classList.add('hidden'); } return; }
  if (!$('confirm').classList.contains('hidden')) { if (k === 'escape') closeConfirm(); return; }
  if (paused || pmOpen) { if (k === 'escape' || (k === key('menu') && mode !== 'title')) setPause(false); return; }
  if (mode === 'title') { if (k === 'enter' && !$('start').disabled && document.activeElement?.tagName !== 'BUTTON') startGame(); return; }
  if (e.repeat) return;
  if (cut) { if (k === key('use') || k === 'enter' || k === ' ' || k === 'escape') cutNext(); return; }
  if (talk && talk.ready && /^[1-6]$/.test(k)) { pickChoice(+k - 1); return; }
  if (k === key('inv')) { if (talk || (menuOpen && menuOpen !== 'inv') || warp || fading || !(isSafe() || mode === 'street')) return; e.preventDefault(); if (menuOpen === 'inv') closeMenu(); else openMenu('inv'); return; }
  if (k === 'escape') { if (menuOpen) closeMenu(); else if (talk) { talk = null; $('talk').classList.add('hidden'); } else setPause(true); return; }
  if (k === key('menu')) { if (menuOpen) closeMenu(); setPause(true); return; }
  if (k === key('next') && mode === 'street' && !contract) street.nextWave();
  if (k === key('home') && mode === 'street') { const w = street.status(); if (w && !w.mission && w.phase === 'clear') goHome(); }
  if (mode === 'street' && /^[1-5]$/.test(k)) switchGun(+k - 1);
  if (mode === 'street' && k === key('emp')) { if (!useRage()) useEmp(); } // a full rage bar takes the key first
  if (mode === 'street' && k === key('heal')) useStim();
  keys.add(k);
  if (k === key('use') && mode === 'street' && !talk && !menuOpen && !(street.nearHome(pl.x, pl.z) && street.status()?.phase !== 'fight')) { if (!(save.melee.length && meleeSwing(!save.wield))) tryParry(); return; }
  if (k === key('use') || k === 'enter') act();
  if (k === key('dash')) { if (talk) act(); else dash(); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
let wheelT = 0;
addEventListener('wheel', e => {
  if (mode !== 'street' || paused || menuOpen || cut || e.target.closest?.('#menu,#pause')) return;
  const now = performance.now(); if (now - wheelT < 160) return; wheelT = now;
  switchGun(e.deltaY > 0 ? 1 : -1, true);
}, { passive: true });
addEventListener('blur', () => { keys.clear(); mouse.down = false; });
const cvs = renderer.domElement;
cvs.addEventListener('contextmenu', e => e.preventDefault());
cvs.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; } });
cvs.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true;
  if (talk) { act(); return; }
  if (e.button === 0) mouse.down = true;
  if (e.button === 2) dash();
});
addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) mouse.down = false; });

function makeStick(el) {
  const knob = el.firstElementChild, s = { x: 0, y: 0, id: null };
  const move = e => {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 12, len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; s.x = dx / max; s.y = dy / max;
  };
  el.addEventListener('pointerdown', e => { s.id = e.pointerId; el.setPointerCapture(e.pointerId); move(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === s.id) move(e); });
  const end = e => { if (e.pointerId !== s.id) return; s.id = null; s.x = s.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  return s;
}
const moveStick = makeStick($('stick')), aimStick = makeStick($('aimstick'));
$('act').addEventListener('click', () => act());
$('dashbtn').addEventListener('click', () => dash());
$('rage').addEventListener('click', () => useRage());
$('parrybtn').addEventListener('pointerdown', () => tryParry());
$('talk').addEventListener('click', () => act());

// ---------- ui ----------
function hud() {
  const s = stats();
  pl.hp = Math.min(pl.hp, s.maxHp);
  $('hpfill').style.width = Math.max(0, pl.hp / s.maxHp * 100) + '%';
  $('hptext').textContent = `${Math.ceil(Math.max(0, pl.hp))} / ${s.maxHp}`;
  $('chips').textContent = save.chips; $('scrap').textContent = save.scrap;
  const L = levelInfo(save.xp);
  $('lvl').textContent = `Lv ${L.lv}`; $('tier').textContent = L.tier.name;
  $('xpfill').style.width = (L.into / L.need * 100) + '%';
  $('inf').textContent = save.inf;
  const badges = PERKS.filter(k => has(k.id)).map(k => `<span class="perk${k.rare ? ' rare' : ''}${tripPerks.includes(k.id) ? ' unsecured' : ''}" data-tip="${esc(k.desc)}"><svg viewBox="0 0 16 16">${PERK_ICON[k.id] || ''}</svg>${esc(k.short)}${tripPerks.includes(k.id) ? ' · unsecured' : ''}${k.id === 'wind' && windUsed && mode === 'street' ? ' (used)' : ''}</span>`);
  if (save.buff) { const f = FOODS.find(x => x.id === save.buff); badges.push(`<span class="perk food" data-tip="${esc(f.desc)}"><svg viewBox="0 0 16 16">${PERK_ICON.food}</svg>${esc(f.name)}</span>`); }
  $('perks').innerHTML = badges.join(''); $('perks').classList.toggle('hidden', !badges.length);
  const G = GUNS.find(g => g.id === save.gun) || GUNS[0];
  $('gunchip').classList.toggle('hidden', mode !== 'street'); $('gunname').textContent = save.wield ? meleeOf(save.wield).name : G.name;
  const act = QUESTS.filter(q => ['active', 'ready'].includes(qState(q.id)?.state));
  $('quests').classList.toggle('hidden', !act.length || mode === 'title');
  $('quests').innerHTML = act.map(q => { const st = qState(q.id); return `<div class="${st.state}"><b>${esc(q.name)}</b> ${st.state === 'ready' ? 'Done, see ' + esc(NPCS[q.npc].name) : q.type === 'give' ? `${Math.min(save.scrap, q.goal)}/${q.goal} scrap` : `${st.n}/${q.goal}`}</div>`; }).join('');
  $('stimchip').classList.toggle('hidden', mode !== 'street'); $('stimchip').classList.toggle('none', !(save.stims > 0)); $('stimtext').textContent = `${save.stims || 0}/${STIM_MAX}`; $('stimkey').textContent = touch ? 'tap' : keyName(key('heal'));
  $('healbtn').classList.toggle('none', !(save.stims > 0)); $('healn').textContent = save.stims || 0;
  const E = s.emp; $('empchip').classList.toggle('hidden', !E || mode !== 'street');
  if (E && mode === 'street') { $('empchip').classList.toggle('ready', empCd <= 0); $('empfill').style.height = Math.max(0, 1 - empCd / E.cd) * 100 + '%'; $('emptext').textContent = empCd > 0 ? Math.ceil(empCd) + 's' : 'Q'; }
  const w = mode === 'street' ? street.status() : null;
  if (mode === 'market') { $('where').textContent = 'Night market'; $('wsub').textContent = 'Safe · shops and the bar'; }
  else if (mode === 'bar') { $('where').textContent = 'The Last Call'; $('wsub').textContent = 'Safe · talk to people for jobs'; }
  else if (mode === 'hub') { $('where').textContent = 'Home'; $('wsub').textContent = `Safe · next wave ${save.wave}${save.buff ? ' · ' + FOODS.find(f => f.id === save.buff).name : ''}`; }
  $('areaname').textContent = mode === 'street' && street.area() ? street.area().name : '';
  if (w && w.mission) { $('where').textContent = w.name; $('wsub').textContent = (w.phase === 'intro' ? 'Get ready' : w.phase === 'won' ? 'Contract complete' : w.phase === 'lost' ? 'Contract failed' : w.obj) + ` · enemy Lv ${w.lvl}`; }
  else if (w && w.endless) { $('where').textContent = `Endless · Wave ${w.n}`; $('wsub').textContent = (w.phase === 'fight' ? `${w.left} left` : w.phase === 'clear' ? `Break · ${Math.ceil(w.t)}s` : 'Get ready') + ` · best ${save.endless.best}`; }
  else if (w) { $('where').textContent = w.boss ? `Wave ${w.n} · Boss` : `Wave ${w.n}${w.type ? ' · ' + w.type : ''}`; $('wsub').textContent = (w.phase === 'fight' ? `${w.left} left` : w.phase === 'clear' ? `Break · ${Math.ceil(w.t)}s · door is open` : 'Get ready') + ` · enemy Lv ${w.lvl}`; }
  $('nextbtn').classList.toggle('hidden', !(w && w.phase === 'clear'));
  $('clearbox').classList.toggle('hidden', !(w && w.phase === 'clear'));
  if (w && w.phase === 'clear') $('clearsub').textContent = w.endless ? `Wave ${w.n + 1} starts in ${Math.ceil(w.t)} seconds. ${touch ? 'Tap Go home' : `Press ${keyName(key('home'))}`} to end the run with ${w.n} wave${w.n === 1 ? '' : 's'}.` : `${touch ? 'Tap Go home now' : `Press ${keyName(key('home'))} to go home now`}. Wave ${w.n + 1} starts in ${Math.ceil(w.t)} seconds.`;
}
// floating "+50 XP" text over the spot where an enemy fell
const popV = new THREE.Vector3();
function popText(text, x, z, cls) {
  if (x == null || !settings.dmgNums) return;
  popV.set(x, 2.2, z).project(camera);
  const r = cvs.getBoundingClientRect(), el = document.createElement('div');
  el.className = 'pop ' + (cls || ''); el.textContent = text;
  el.style.left = (r.left + (popV.x + 1) / 2 * r.width) + 'px'; el.style.top = (r.top + (1 - popV.y) / 2 * r.height) + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1100);
}
$('nextbtn').addEventListener('click', () => { street.nextWave(); cvs.focus(); });

// ---------- cutscenes: her 2D pixel art against a pixelated render of the boss ----------
let cut = null, shakeAmt = 0, bossPic = null;
// Cutscene lines for each boss: an intro the first time, a second intro for rematches, and lines when it falls.
const CUTS = {
  warden: {
    intro: [[{ who: 'nyx', text: "That's not a drone." }, { who: 'boss', text: 'CITIZEN. YOU ARE OUT PAST CURFEW. RETURN TO YOUR UNIT OR BE CORRECTED.' }, { who: 'nyx', text: "Curfew's for people who sleep." }],
      [{ who: 'boss', text: 'THE WARDEN PROGRAM HAS BEEN UPGRADED. YOU HAVE NOT.' }, { who: 'nyx', text: 'Funny. I was going to say the same about you.' }]],
    down: [[{ who: 'nyx', text: 'Lights out, big guy.' }, { who: 'nyx', text: 'Somebody up there is going to be very annoyed.' }], [{ who: 'nyx', text: 'Whoever keeps building these is running out of names.' }]],
  },
  hive: {
    intro: [[{ who: 'boss', text: 'little light. my children say you have been breaking them.' }, { who: 'nyx', text: "Your kids keep shooting at me. I'd call that a parenting problem." }, { who: 'boss', text: 'then come and meet the rest of the family.' }],
      [{ who: 'boss', text: 'i rebuilt every child you broke. i made more.' }, { who: 'nyx', text: 'Great. More chips for me.' }]],
    down: [[{ who: 'nyx', text: 'The hive goes quiet.' }, { who: 'nyx', text: '...Kind of sad, actually. Kind of.' }], [{ who: 'nyx', text: 'Stay down this time. Please.' }]],
  },
  jugg: {
    intro: [[{ who: 'nyx', text: 'Is that... a garbage truck with teeth?' }, { who: 'boss', text: 'SCRAPJAW EAT METAL. YOU HAVE METAL GUN.' }, { who: 'nyx', text: "You're not getting my gun." }, { who: 'boss', text: 'SCRAPJAW EAT GUN ANYWAY.' }],
      [{ who: 'boss', text: 'SCRAPJAW BACK. SCRAPJAW STILL HUNGRY.' }, { who: 'nyx', text: 'Ferro is going to love what you leave behind.' }]],
    down: [[{ who: 'nyx', text: 'That is a lot of scrap.' }, { who: 'nyx', text: "Ferro's going to sing about this one." }], [{ who: 'nyx', text: 'Chew on that.' }]],
  },
  glitch: {
    intro: [[{ who: 'boss', text: 'Oh, the Night Owl. I watched every one of your fights. Frame. By. Frame.' }, { who: 'nyx', text: 'Creepy. Who are you supposed to be?' }, { who: 'boss', text: "I'm what's left of the city's network when it gets bored. Let's play." }],
      [{ who: 'boss', text: 'You deleted me. That was rude. I kept a backup.' }, { who: 'nyx', text: "Then I'll delete that too." }]],
    down: [[{ who: 'boss', text: 'Connection... lost...' }, { who: 'nyx', text: 'Try turning yourself off and on again.' }], [{ who: 'nyx', text: 'No more backups, I hope.' }]],
  },
};
CUTS.razor = {
  intro: [[{ who: 'nyx', text: 'Okay. Somebody built a dog out of knives.' }, { who: 'boss', text: '*a low, grinding growl, like a saw starting up*' }, { who: 'nyx', text: "Good boy? No? Not a good boy." }],
    [{ who: 'boss', text: '*the saw-tooth spine rattles, then goes still*' }, { who: 'nyx', text: 'You again. Stay out of biting range, Nyx.' }]],
  down: [[{ who: 'nyx', text: 'Sit. Stay. Forever.' }, { who: 'nyx', text: 'I need a bandage. Maybe several.' }], [{ who: 'nyx', text: 'Down, boy.' }]],
};
CUTS.saint = {
  intro: [[{ who: 'boss', text: 'Child of the dark streets. Kneel, and be filled with the holy current.' }, { who: 'nyx', text: "I don't kneel. And I've got a surge protector." }, { who: 'boss', text: 'Then you will be grounded, one way or another.' }],
    [{ who: 'boss', text: 'The current returns. It always returns.' }, { who: 'nyx', text: 'So do I. That makes two of us.' }]],
  down: [[{ who: 'boss', text: 'The light... goes... out...' }, { who: 'nyx', text: 'Blown fuse. Amen.' }], [{ who: 'nyx', text: 'Somebody unplug that thing for good.' }]],
};
CUTS.aegis = {
  intro: [[{ who: 'boss', text: 'AEGIS-7 ONLINE. TRESPASSER ON CORPORATE PROPERTY. LETHAL FORCE IS PRE-APPROVED.' }, { who: 'nyx', text: "It's a public street." }, { who: 'boss', text: 'THE STREET WAS PURCHASED AT 09:00.' }],
    [{ who: 'boss', text: 'AEGIS-7 REBUILT. WARRANTY RENEWED. TRESPASSER STILL PRESENT.' }, { who: 'nyx', text: 'Your warranty is about to expire again.' }]],
  down: [[{ who: 'nyx', text: 'Shield down, tank down.' }, { who: 'nyx', text: "Somebody's getting a very angry memo." }], [{ who: 'nyx', text: 'File that under property damage.' }]],
};
CUTS.exec = {
  intro: [[{ who: 'boss', text: 'Five floors of my security, and you are still standing. I admire persistence. I usually have it removed.' }, { who: 'nyx', text: 'Nice arm. Does it come with the suit?' }, { who: 'boss', text: 'The suit came with the company. The arm came with the board seat. The key stays with me.' }, { who: 'nyx', text: "Let's see about that." }],
    [{ who: 'boss', text: 'Back again. My lawyers are going to love you.' }, { who: 'nyx', text: 'Tell them to send the bill to the Net Guild.' }]],
  down: [[{ who: 'nyx', text: 'Meeting adjourned.' }, { who: 'nyx', text: "Now, where's that net key..." }], [{ who: 'nyx', text: 'Should have stuck to spreadsheets.' }]],
};
// Dex and the Net Guild: his invite once all his work is done, and the three entry jobs it unlocks
const GUILD_PAY = { tower: { chips: 1800, scrap: 25, inf: 40 }, relay: { chips: 1500, scrap: 20, inf: 35 }, breach: { chips: 2000, scrap: 30, inf: 45 } };
const GUILD_INVITE = [
  { who: 'boss', text: 'Every job I threw at you, you finished. Clean, on time, no excuses.' },
  { who: 'nyx', text: "That's kind of my thing." },
  { who: 'boss', text: "It's rare. Most runners flake or get flatlined. You proved reliable, and the right people noticed." },
  { who: 'boss', text: "So here it is. I'm inviting you into the Net Guild." },
  { who: 'nyx', text: 'The Net Guild? I thought that was just a rumour.' },
  { who: 'boss', text: "That's how we like it. Before you're in, you do three entry jobs. They're on your PC now." },
  { who: 'boss', text: 'First one: the net key, on the top floor of Kessler Tower. Five floors, five kinds of security, and Chairman Voss at the top.' },
  { who: 'nyx', text: 'Five floors. Sure. Who needs elevators.' },
  { who: 'boss', text: "Pull all three off and you're one of us." },
];
const GUILD_DONE = [
  { who: 'boss', text: 'Key, worm, vault. Three for three.' },
  { who: 'boss', text: "Come find me at The Last Call. Some things I'd rather say to your face." },
];
// joining, after she asks Dex at the bar
const GUILD_WELCOME = [
  { who: 'boss', text: "Then it's official. You're in, Nyx. Welcome to the Net Guild." },
  { who: 'boss', text: "And keep your other friends. The Choir, whoever. The Guild doesn't own you, it just has your back." },
  { who: 'nyx', text: 'Do I get a jacket?' },
  { who: 'boss', text: 'You get the network. The jacket is extra.' },
];
let dexPic = null;
function renderPersonPic(look, model) { // a pixel portrait of someone from the bar, framed from the chest up
  const W = 72, H = 72, rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xd8d0ff, 0x403050, 4.5)); const dl = new THREE.DirectionalLight(0xffffff, 3.5); dl.position.set(3, 5, 6); sc.add(dl);
  let m, back = null;
  if (model) { back = { parent: model.parent, pos: model.position.clone(), ry: model.rotation.y }; m = model; m.position.set(0, 0, 0); } else { const pn = makeNpc(look); m = pn.g || pn; }
  m.rotation.y = -0.35; sc.add(m);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50); if (model) { cam.fov = 13; cam.position.set(0.25, 1.84, 3.2); cam.lookAt(0, 1.67, 0); } else { cam.position.set(0, 1.4, 4.3); cam.lookAt(0, 1.0, 0); } cam.updateProjectionMatrix();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null);
  if (back) { sc.remove(m); m.position.copy(back.pos); m.rotation.y = back.ry; back.parent?.add(m); }
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), img = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = img.data[i + 3] > 40 ? 255 : 0;
  cx.putImageData(img, 0, 0); return c.toDataURL();
}
function dexPortrait() {
  if (dexPic == null || (dexModel && !dexPic.hd)) try { const u = renderPersonPic(DEX_LOOK, dexModel); dexPic = Object.assign(new String(u), { hd: !!dexModel }); } catch (e) { console.warn(e); dexPic = ''; }
  return String(dexPic);
}
// Juno's own model: seated in her booth, scrolling her phone. She looks up when Nyx talks to her, then goes back to it.
let junoModel = null;
function loadJuno() {
  import('./juno-data.js').then(m => new GLTFLoader().parseAsync(decodeB64(m.default), '')).then(gltf => {
    const root = gltf.scene, g = new THREE.Group(); g.add(root);
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const mt = o.material; if (mt.map) { mt.map.magFilter = THREE.NearestFilter; mt.emissive = new THREE.Color(0xffffff); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0.16; mt.needsUpdate = true; } } });
    const mixer = new THREE.AnimationMixer(root), A = {};
    for (const c of gltf.animations) A[c.name.split('|').pop()] = mixer.clipAction(c);
    for (const k of ['Sit_LookAtPlayer', 'Sit_BackToPhone']) if (A[k]) { A[k].setLoop(THREE.LoopOnce, 1); A[k].clampWhenFinished = true; }
    let cur = null, state = 'scroll';
    const play = (k, fade = 0.25) => { const a = A[k]; if (!a || a === cur) return; a.reset().play(); if (cur) cur.crossFadeTo(a, fade, false); cur = a; };
    mixer.addEventListener('finished', e => { if (e.action === A.Sit_LookAtPlayer) { play('Sit_TalkIdle', 0.2); state = 'talk'; } else if (e.action === A.Sit_BackToPhone) { play('Sit_ScrollPhone', 0.2); state = 'scroll'; } });
    play('Sit_ScrollPhone', 0);
    const neck = root.getObjectByName('neck'), head = root.getObjectByName('head'), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    let look = 0, applied = 0;
    const old = barPlace.npcs.juno, seatAt = JUNO_SEAT;
    g.position.set(seatAt[0], seatAt[1], seatAt[2]); g.rotation.y = seatAt[3]; old.g.parent?.remove(old.g); barPlace.scene.add(g);
    barPlace.npcs.juno = { g, head: new THREE.Object3D(), body: new THREE.Object3D(), home: old.home, face: seatAt[3], tick: dt => {
      const near = mode === 'bar' && Math.hypot(pl.x - g.position.x, pl.z - g.position.z) < 2.4, talking = !!talk && near;
      if (talking && (state === 'scroll' || state === 'back')) { play('Sit_LookAtPlayer', 0.2); state = 'up'; }
      if (!talking && (state === 'talk' || state === 'up')) { play('Sit_BackToPhone', 0.2); state = 'back'; }
      // take off last frame's head turn first: her talk loop doesn't animate the head, so the turn used to pile up every frame and spin her head round and round
      if (applied) { if (neck) neck.quaternion.multiply(q.setFromAxisAngle(up, -applied * 0.4)); if (head) head.quaternion.multiply(q.setFromAxisAngle(up, -applied * 0.6)); applied = 0; }
      mixer.update(dt);
      // turn her head and neck toward Nyx while they talk, on top of the animation
      let want = 0; if (state === 'up' || state === 'talk') { const a = Math.atan2(pl.x - g.position.x, pl.z - g.position.z) - g.rotation.y; want = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(a), Math.cos(a)))); }
      look += (want - look) * Math.min(1, dt * 5);
      if (Math.abs(look) > 0.001) { if (neck) neck.quaternion.multiply(q.setFromAxisAngle(up, look * 0.4)); if (head) head.quaternion.multiply(q.setFromAxisAngle(up, look * 0.6)); applied = look; }
    } };
    junoModel = g;
  }).catch(e => console.warn('Juno model', e));
}
const JUNO_SEAT = [-4.4, 0.11, -2.02, 0];   // x, lift onto the booth seat, z, facing the table
// Dex's own model: built from his base mesh with his figure, face, cyber glasses, coat and stance, loaded after the game starts
let dexModel = null;
function loadMelee() { // her melee weapons and movesets, loaded after the game starts
  import('./melee-data.js').then(m => loadMeleeKit(m.default)).then(k => { if (P.addMelee?.(k)) { P.setMelee(save.wield); for (const x in meleePics) delete meleePics[x]; if (menuOpen === 'guns') renderMenu(); } }).catch(e => console.warn('Melee kit', e));
}
function loadDex() {
  import('./dex-base-data.js').then(m => loadPlayer(m.default, 'garment-mask.png')).then(async D => {
    const info = await dexify(D); info.build(); info.pose('idle', 0);
    D.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const old = barPlace.npcs.dex, head = new THREE.Object3D(), body = new THREE.Object3D();
    D.g.position.copy(old.g.position); D.g.rotation.y = old.g.rotation.y; old.g.parent?.remove(old.g); barPlace.scene.add(D.g);
    barPlace.npcs.dex = { g: D.g, head, body, home: old.home, face: old.face, tick: (dt, t) => info.pose('idle', t * 0.22, head.rotation.y) };
    dexModel = D.g; dexPic = null;
  }).catch(e => console.warn('Dex model', e));
}
// Dex's op board: three jobs at a time, rebuilt around her level; a finished one is replaced
function refillOps(one) {
  const lv = levelInfo(save.xp).lv;
  if (!save.guild.ops.length) save.guild.ops = opBoard(lv);
  else if (one && save.guild.ops.length < 3) { const have = save.guild.ops.map(o => o.diff), want = [0, 1, 2, 3, 4].filter(d => !have.includes(d)); save.guild.ops.push(makeOp(lv, want[Math.floor(Math.random() * want.length)] ?? 2)); save.guild.ops.sort((a, b) => a.diff - b.diff); }
}
function joinGuild() {
  const who = whoOf('dex');
  ask(who, `Dex: "Key, worm and vault, all clean. Say the word and you're one of us."`, [
    { t: "I'm in.", fn: () => {
      save.guild.member = true; saveNow(); talk = null; $('talk').classList.add('hidden');
      cutscene('story', 1, () => { banner('You joined the Net Guild', 'Your other memberships stay as they are'); audio.sfx('level'); achCheck(); hud(); }, { id: 'dex', full: 'Dex', title: 'Dex · The Net Guild', lines: GUILD_WELCOME, pic: dexPortrait() });
    } },
    { t: 'Can I still run with the Rust Choir?', fn: () => say([`Dex: "Course you can. Half my people owe Ferro a favour. Join whoever you like."`], () => joinGuild(), who) },
    { t: 'Not yet.', fn: () => talkTo('dex', true) },
  ]);
}
function guildInvite() {
  save.guild.invited = true; saveNow();
  talk = null; $('talk').classList.add('hidden');
  cutscene('story', 1, () => { banner('Net Guild jobs unlocked', 'Three entry jobs are on the Contracts tab of your PC'); audio.sfx('level'); }, { id: 'dex', full: 'Dex', title: 'Dex · The Net Guild', lines: GUILD_INVITE, pic: dexPortrait() });
}
// her look: which top and bottoms show, and the dyes painted onto the shared texture
let lookKey = '';
function applyLook() {
  const L = save.look;
  if (!BOTTOMS.some(b => b.id === L.bottom)) L.bottom = 'skirt'; // a removed bottom falls back to a covered one
  if (L.top.startsWith('set:') && !(hasReward(L.top.slice(4)) && P.hasSet(L.top.slice(4)))) { L.top = 'jacket'; if (!BOTTOMS.some(b => b.id === L.bottom)) L.bottom = 'skirt'; }
  P.setOutfit(L.top, L.bottom);
  const k = L.colour + '|' + L.hair; if (k !== lookKey) { lookKey = k; P.paint(L.colour, L.hair); for (const x in lookPics) delete lookPics[x]; }
}
const lookPics = {};
function lookPic(top, bottom) { // a small render of her in one top and bottoms combination, for the mirror and the dye shop
  const key = top + '|' + bottom; if (lookPics[key]) return lookPics[key];
  const W = 150, H = 240, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xf0ecff, 0x6a6088, 3.2)); const dl = new THREE.DirectionalLight(0xffffff, 3.2); dl.position.set(2, 4, 5); sc.add(dl); const rim = new THREE.DirectionalLight(0xb090ff, 2.4); rim.position.set(-3, 2, -4); sc.add(rim);
  const parent = P.g.parent, pos = P.g.position.clone(), ry = P.g.rotation.y;
  P.setOutfit(top, bottom); sc.add(P.g); P.g.position.set(0, 0, 0); P.g.rotation.y = -0.35; P.g.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 30); cam.position.set(0, 1.05, 4.9); cam.lookAt(0, 0.9, 0);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x2a2238, 1); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0);
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
  if (parent) parent.add(P.g); P.g.position.copy(pos); P.g.rotation.y = ry; P.setOutfit(save.look.top, save.look.bottom);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  cx.putImageData(img, 0, 0);
  return (lookPics[key] = cv.toDataURL());
}
const meleePics = {};
function meleePic(id) { // the same studio render as the guns, for the melee weapons
  if (meleePics[id]) return meleePics[id];
  const m = P.meleePreview?.(id); if (!m) return '';
  m.rotation.set(0, 0, Math.PI / 2); m.updateMatrixWorld(true);
  const W = 320, H = 140, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xf0ecff, 0x6a6088, 6)); const dl = new THREE.DirectionalLight(0xffffff, 5); dl.position.set(2, 5, 6); sc.add(dl);
  const piv = new THREE.Group(); piv.add(m); sc.add(piv); const bb = new THREE.Box3().setFromObject(piv), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3()); m.position.sub(c);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.01, 20), d = Math.max(size.x / (W / H), size.y) / (2 * Math.tan(12 * Math.PI / 180)) * 1.1 + 0.05;
  cam.position.set(0, 0, d); cam.lookAt(0, 0, 0);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null);
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  cx.putImageData(img, 0, 0);
  return (meleePics[id] = cv.toDataURL());
}
const gunPics = {};
function gunPic(id) { // a small studio render of each gun for the shop
  if (gunPics[id]) return gunPics[id];
  const m = P.gunPreview(id); if (!m) return '';
  const W = 320, H = 140, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xf0ecff, 0x6a6088, 7)); const dl = new THREE.DirectionalLight(0xffffff, 6); dl.position.set(4, 5, 2); sc.add(dl); const rim = new THREE.DirectionalLight(0xb090ff, 4); rim.position.set(-3, 2, -4); sc.add(rim);
  m.position.set(0, 0, 0); m.quaternion.identity(); m.visible = true; m.traverse(o => { o.visible = true; });
  const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
  m.position.sub(c); sc.add(m);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.01, 20), d = Math.max(size.z * 1.05, size.y * 2.3) / (2 * Math.tan(12 * Math.PI / 180)) * 0.62 + 0.05;
  cam.position.set(d, d * 0.18, -d * 0.1); cam.lookAt(0, 0, 0);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null);
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  cx.putImageData(img, 0, 0);
  return (gunPics[id] = cv.toDataURL());
}
const bossPics = {};
function renderBossPic(type) {
  const W = 72, H = 72, rt = new THREE.WebGLRenderTarget(W, H);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xd8d0ff, 0x403050, 4.5)); const dl = new THREE.DirectionalLight(0xffffff, 3.5); dl.position.set(3, 5, 6); sc.add(dl);
  const m = street.bossModel(type); m.rotation.y = -0.45; sc.add(m);
  if (type === 'glitch') m.scale.setScalar(1.25);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 3.0, 7.6); cam.lookAt(0, 1.3, 0);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null);
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), img = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = img.data[i + 3] > 40 ? 255 : 0;
  cx.putImageData(img, 0, 0);
  return c.toDataURL();
}
const MISSION_WRAP = {
  hack: ["Vault's open. Nice and quiet... well, quiet-ish.", 'Clean work. The money is already moving.'],
  defend: ['Core is still in one piece. Barely.', "That core is worth more than this whole pier. You kept it breathing."],
  hunt: ["Their commander won't be giving orders anymore.", 'Without its head, the swarm will be confused for days. Good.'],
  heist: ['Three shards, zero bite marks. I call that a win.', 'Every shard accounted for. You have a gift for finding things.'],
  escort: ['Package delivered. The bot even said thank you.', 'It arrived. On time, for once. Here is your cut.'],
  tower: ['One net key, fresh off the chairman.', 'The key. You actually got the key. The guild is going to like you.'],
  relay: ['Worm is in. Every dish is ours now.', 'Clean upload, no trace. Ghost work.'],
  breach: ['Vault is slag. And I made the door.', "Four cores burned and you walked out. That's the guild's kind of mess."],
};
// what Nyx says on the way out depends on how well the job went: her health, and the health of whatever she was protecting
const HOME_LINES = {
  great: ['That felt good.', 'Not a scratch. Take me home.', 'Too easy. Let\'s go home.', 'Clean. I could get used to this.', 'That was fun. Home time.'],
  good: ['Let\'s go home.', 'Take me home.', 'Done and done. Home.', 'Good enough for me. Let\'s go.', 'Job\'s done. I want my bed.'],
  rough: ['Barely made it. Take me home.', 'Ow. Okay. Let\'s go home.', 'Never again. Well, maybe again. Home.', 'I need a stim and a nap. Take me home.', 'That got ugly. Get me out of here.'],
};
function homeLine(M) {
  const hp = Math.max(0, pl.hp) / stats().maxHp, core = M?.core ? Math.max(0, M.core.hp) / M.core.max : 1;
  const score = Math.min(hp, core), set = HOME_LINES[score >= 0.75 ? 'great' : score >= 0.4 ? 'good' : 'rough'];
  return set[Math.floor(Math.random() * set.length)];
}
function missionLines(G, M) {
  const [mine, theirs] = MISSION_WRAP[M.type] || ['Done.', 'Nice work.'];
  return [{ who: 'nyx', text: mine }, { who: 'boss', text: `${G.name}: "${theirs}"` }, { who: 'nyx', text: homeLine(M) }];
}
function cutscene(kind, n, done, boss) {
  const id = boss?.id || 'warden', C = CUTS[id] || CUTS.warden;
  if (kind === 'boss') { audio.music('boss'); audio.sfx('bossRoar'); } else audio.sfx(kind === 'story' ? 'open' : 'waveClear');
  save.seen = save.seen || {};
  const again = kind === 'boss' ? !!save.seen[id] : !!save.seen[id + ':down'];
  save.seen[kind === 'boss' ? id : id + ':down'] = true;
  let lines = (kind === 'boss' ? C.intro : C.down)[again ? 1 : 0];
  if (boss?.mission) lines = missionLines(boss.giver, boss.mission);
  if (boss?.lines) lines = boss.lines;
  const pic = boss?.pic != null ? boss.pic : null;
  if (pic == null && !boss?.mission && !(id in bossPics)) try { bossPics[id] = renderBossPic(id); } catch (e) { bossPics[id] = ''; }
  const src = pic != null ? pic : bossPics[id] || '';
  $('cutboss').src = src; $('cutboss').classList.toggle('hidden', (pic == null && !!boss?.mission) || !src || !lines.some(l => l.who === 'boss'));
  $('cuttitle').textContent = boss?.title || (boss?.mission ? 'Contract complete' : kind === 'boss' ? `Boss: ${boss?.full || 'WARDEN-9'}` : `${boss?.full || 'Boss'} down`);

  cut = { lines, i: 0, shown: 0, done, bossName: boss?.full || 'WARDEN-9' };
  keys.clear(); mouse.down = false;
  $('cut').classList.remove('hidden'); requestAnimationFrame(() => $('cut').classList.add('show'));
  showCutLine();
}
function showCutLine() {
  const l = cut.lines[cut.i];
  $('cutname').textContent = l.who === 'nyx' ? PLAYER_NAME : cut.bossName;
  $('cut').dataset.who = l.who; $('cuttext').textContent = ''; cut.shown = 0;
}
function cutNext() {
  if (!cut) return;
  const l = cut.lines[cut.i];
  if (cut.shown < l.text.length) { cut.shown = l.text.length; return; }
  cut.i++;
  if (cut.i >= cut.lines.length) {
    const d = cut.done; cut = null; $('cut').classList.remove('show');
    setTimeout(() => $('cut').classList.add('hidden'), 350); cvs.focus(); d && d();
  } else showCutLine();
}
$('cut').addEventListener('click', cutNext);
let bannerT = 0;
function banner(title, sub) { $('btitle').textContent = title; $('bsub').textContent = sub || ''; $('banner').classList.add('show'); bannerT = 2.8; }
function say(lines, onDone, who) {
  talk = { lines, i: 0, shown: 0, onDone };
  $('tname').textContent = who ? who.name : PLAYER_NAME; $('tname').style.color = who ? who.color : '';
  $('tpic').classList.toggle('hidden', !!who); $('tnpc').classList.toggle('hidden', !who);
  if (who) { $('tnpc').textContent = who.name[0]; $('tnpc').style.background = who.color; }
  $('ttext').textContent = ''; $('talk').classList.remove('hidden'); $('prompt').classList.add('hidden');
  $('tchoices').innerHTML = ''; $('tchoices').classList.add('hidden'); $('talk').classList.remove('choosing');
}
// a line followed by answers to pick from; each choice is { t, fn, off }
function ask(who, text, choices) { say([text], null, who); talk.choices = choices; }
function pickChoice(i) {
  if (!talk || !talk.choices || !talk.ready) return;
  const c = talk.choices[i]; if (!c || c.off) { audio.sfx('deny'); return; }
  audio.sfx('click');
  talk = null; $('talk').classList.add('hidden'); $('talk').classList.remove('choosing');
  c.fn && c.fn();
}
$('tchoices').addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) pickChoice(+b.dataset.i); });
function fade(fn) {
  if (fading) return; fading = true;
  $('fade').classList.add('show');
  setTimeout(() => { fn(); setTimeout(() => { $('fade').classList.remove('show'); fading = false; }, 80); }, 380);
}
// the same, behind a loading screen (loading.js); falls back to the quick fade when they are switched off
function screen(id, opt, fn) {
  if (fading) return;
  if (settings.loads && loading.play(id, { ...opt, mid: fn, done() { fading = false; } })) { fading = true; keys.clear(); mouse.down = false; } else fade(fn);
}
// sound check before a boss walks on
function bossCheck(fn, boss) {
  const go = () => { if (mode === 'street') fn(); };
  if (!fading && settings.loads && loading.play('riff', { secs: 2.6, label: `Boss: ${boss?.full || 'WARDEN-9'}`, mid: go, done() { fading = false; } })) { fading = true; keys.clear(); mouse.down = false; } else fn();
}

// ---------- menus ----------
const DESK_TABS = () => [['up', 'Upgrades'], ['jobs', 'Contracts'], ['ach', `Achievements ${ACH.filter(a => save.ach.includes(a.id)).length}/${ACH.length}`], ['fac', 'Factions']];
const discNote = () => priceMul() < 1 ? `<p class="note disc">Your influence gets you ${Math.round((1 - priceMul()) * 100)}% off here.</p>` : '';
function facCard(f) {
  const st = facState(f.id), r = facRank(f.id), next = f.ranks[r + 1];
  return `<div class="faccard" style="--c:${f.color}"><b>${esc(f.name)}</b><span>${esc(f.desc)}</span>
    <div class="specs">${st.joined ? `Rank: ${esc(f.ranks[r].name)} · ${st.rep} reputation${next ? ` · ${next.rep - st.rep} to ${esc(next.name)}` : ' · top rank'}` : `Not a member. Talk to ${esc(NPCS[f.leader].name)} at the night market to join.`}</div>
    ${st.joined && next ? `<div class="sbar"><i><b style="width:${Math.round((st.rep - f.ranks[r].rep) / (next.rep - f.ranks[r].rep) * 100)}%"></b></i></div>` : ''}
    <ol>${f.ranks.map((k, i) => `<li class="${st.joined && i <= r ? 'on' : ''}"><b>${esc(k.name)}</b>${i ? ` (${k.rep})` : ''}: ${esc(k.perk)}</li>`).join('')}</ol></div>`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let menuTab = null;
function openMenu(id) { audio.sfx('open'); menuOpen = id; menuTab = null; renderMenu(); $('menu').classList.remove('hidden'); $('prompt').classList.add('hidden'); keys.clear(); mouse.down = false; }
function closeMenu() { menuOpen = null; $('menu').classList.add('hidden'); cvs.focus(); }
function renderMenu() {
  const m = menuOpen, body = $('mbody');
  $('mchips').textContent = `${save.chips} chips · ${save.scrap} scrap`;
  const tabs = (list, cur) => `<div class="tabs" role="tablist">${list.map(([id, label]) => { const lock = id === 'jobs' && !save.tut.contracts;
    return `<button role="tab" aria-selected="${id === cur}" class="${id === cur ? 'on' : ''}${lock ? ' locked' : ''}" data-tab="${id}"${lock ? ` aria-disabled="true" data-tip="${esc(contractsTip())}"` : ''}>${lock ? '🔒 ' : ''}${esc(label)}</button>`; }).join('')}</div>`;
  if (m === 'desk' && menuTab === 'jobs' && !save.tut.contracts) menuTab = 'up';
  if (m === 'desk' && menuTab === 'ach') {
    $('mtitle').textContent = 'Achievements';
    const got = ACH.filter(a => save.ach.includes(a.id)).length;
    body.innerHTML = tabs(DESK_TABS(), 'ach') +
      `<input id="achcode" class="achcode" type="text" maxlength="12" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-hidden="true" tabindex="-1">`
      + `<div class="achs">${ACH.map(a => { const on = save.ach.includes(a.id); return `<div class="achrow ${on ? 'on' : ''}"><i aria-hidden="true">${on ? '★' : '☆'}</i><div><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div><em>${on ? 'Unlocked' : 'Locked'}</em></div>`; }).join('')}</div>`;
  } else if (m === 'desk' && menuTab === 'jobs') {
    $('mtitle').textContent = 'Contracts';
    fillBoard(); saveNow();
    const cap = tierCap(), next = cap === 1 ? 40 : cap === 2 ? 120 : null;
    body.innerHTML = tabs(DESK_TABS(), 'jobs') + `<p class="note">Requests from people and factions. Each runs on its own map, pays well and can drop rare gear. More influence brings riskier, better-paying offers.${next ? ` Next level of offers at ${next} influence (you have ${save.inf}).` : ''}</p>` + guildBoard() +
      save.board.map((b, i) => { const M = MISSIONS[b.type], G = giverOf(b), pay = contractPay(b), fac = G.faction && facState(G.faction).joined;
        return `<div class="row contract" style="--c:${G.color}"><div><b>${esc(M.name)} <em>${'★'.repeat(b.tier)} ${esc(tierName(b.tier))}</em></b><span>From ${esc(G.name)}: ${esc(M.brief)}</span>
          <div class="specs">Goal: ${esc(M.goal)} · Pays ${pay.chips} chips, ${pay.scrap} scrap, ${pay.inf} influence${fac ? `, ${pay.rep} reputation` : ''}${b.tier >= 2 ? ' · rare reward' : ' · maybe a rare reward'}</div></div>
          <button data-contract="${i}">Take it</button></div>`; }).join('');
  } else if (m === 'desk' && menuTab === 'fac') {
    $('mtitle').textContent = 'Factions';
    const gd = save.guild.done.length, gm = save.guild.member;
    const netCard = `<div class="faccard" style="--c:#3fe6f0"><b>Net Guild</b><span>Dex's crew of netrunners. They take the jobs nobody else can do from a keyboard.</span>
      <div class="specs">${gm ? 'Member' : !save.guild.invited ? 'Not invited yet. Finish every job Dex gives you at The Last Call.' : gd < 3 ? `Entry jobs ${gd} of 3 done. They're on the Contracts tab.` : 'All three entry jobs done. Talk to Dex at The Last Call to join.'}</div>
      <ol><li class="${gm ? 'on' : ''}"><b>Member</b>: the Cozy Arcade outfit, a guild reward for the mirror</li></ol></div>`;
    body.innerHTML = tabs(DESK_TABS(), 'fac') + '<p class="note">You can belong to more than one faction. Their perks and rewards add up.</p>' + FACTIONS.map(f => facCard(f)).join('') + netCard;
  } else if (m === 'inv') {
    $('mtitle').textContent = 'Inventory';
    const L = levelInfo(save.xp), owned = GUNS.filter(g => save.guns.includes(g.id));
    const sec = (title, inner) => `<h4>${esc(title)}</h4>${inner}`;
    body.innerHTML = `<div class="invtop"><div><b>${save.chips}</b><span>chips</span></div><div><b>${save.scrap}</b><span>scrap</span></div><div><b>${save.stims || 0}/${STIM_MAX}</b><span>stim kits</span></div><div><b>${save.inf}</b><span>influence</span></div><div><b>Lv ${L.lv}</b><span>${esc(L.tier.name)}</span></div><div><b>${save.ach.length}/${ACH.length}</b><span>achievements</span></div></div>` +
      sec('Guns', `<div class="invgrid">${owned.map(g => { const md = save.mods[g.id] || { dmg: 0, rate: 0 }; return `<div class="invcard ${g.id === save.gun ? 'on' : ''} ${g.rare ? 'rare' : ''}"><img src="${gunPic(g.id)}" alt=""><b>${esc(g.name)}</b><span>${g.id === save.gun ? 'Equipped · ' : ''}Mods: damage ${md.dmg}, fire rate ${md.rate}</span></div>`; }).join('')}</div>`) +
      sec('Perks', save.perks.length ? `<div class="invlist">${PERKS.filter(k => has(k.id)).map(k => `<div class="perkrow ${k.rare ? 'rare' : ''} ${tripPerks.includes(k.id) ? 'unsec' : ''}" data-tip="${esc(k.desc)}"><svg viewBox="0 0 16 16" aria-hidden="true">${PERK_ICON[k.id] || ''}</svg><b>${esc(k.name)}</b>${tripPerks.includes(k.id) ? '<em>Unsecured: get home alive to keep it</em>' : ''}${k.id === 'emp' ? `<em>Upgrade levels: recharge ${save.emp.cd}, stun ${save.emp.stun}, damage ${save.emp.dmg}</em>` : ''}</div>`).join('')}</div>` : '<p class="note">No perks yet. The Perk-O-Mat on the night market sells them.</p>') +
      sec('Outfits', `<div class="invlist">${OUTFITS.filter(o => save.outfits.includes(o.id)).map(o => `<div class="${o.id === save.outfit ? 'on' : ''}"><b>${esc(o.name)}</b>${o.id === save.outfit ? '<em>Wearing</em>' : ''}</div>`).join('')}</div>`) +
      sec('Snack', `<p class="note">${save.buff ? esc(FOODS.find(f => f.id === save.buff).name) + ': ' + esc(FOODS.find(f => f.id === save.buff).desc) : 'Nothing eaten. Snacks are in the nightstand at home.'}</p>`) +
      sec('Factions', FACTIONS.map(f => { const st = facState(f.id), r = facRank(f.id); return `<p class="note"><b style="color:${f.color}">${esc(f.name)}</b>: ${st.joined ? `${esc(f.ranks[r].name)}, ${st.rep} reputation` : 'not a member'}</p>`; }).join('')
        + `<p class="note"><b style="color:#3fe6f0">Net Guild</b>: ${save.guild.member ? `member, ${save.guild.opsDone} op${save.guild.opsDone === 1 ? '' : 's'} finished${save.guild.zeroDay ? `, ${save.guild.zeroDay} Zero Day` : ''}` : save.guild.invited ? `not a member yet, entry jobs ${save.guild.done.length} of 3 done` : 'not a member'}</p>`) +
      `<p class="note">Tab or Esc closes this.${mode === 'street' ? ' The fight is paused while it is open.' : ''}</p>`;
  } else if (m === 'ferro') {
    const f = FACTIONS.find(x => x.id === 'rust'), pr = scrapPrice();
    $('mtitle').textContent = "Ferro's salvage";
    body.innerHTML = `<p class="note">Ferro buys scrap for ${pr} chips a piece${facState('rust').joined ? ', and every 5 you sell earns Choir reputation' : ''}. Scrap also pays for gun mods at Iron & Ion, so keep some.</p>
      <div class="row"><div><b>Your scrap: ${save.scrap}</b><span>Sold so far: ${save.st.sold}</span></div><div class="btnset">
      <button data-sell="1" ${save.scrap < 1 ? 'disabled' : ''}>Sell 1 · ${pr}</button><button data-sell="10" ${save.scrap < 10 ? 'disabled' : ''}>Sell 10 · ${pr * 10}</button><button data-sell="all" ${save.scrap < 1 ? 'disabled' : ''}>Sell all · ${pr * save.scrap}</button></div></div>` + facCard(f);
  } else if (m === 'desk') {
    $('mtitle').textContent = 'Upgrades';
    const L = levelInfo(save.xp);
    body.innerHTML = tabs(DESK_TABS(), 'up') + `<div class="tierbox"><b>Tier ${L.ti + 1}: ${esc(L.tier.name)}</b><span>Level ${L.lv} · ${L.into} / ${L.need} XP to the next level. Each tier adds 10% damage and 10 max health, and unlocks 5 more levels of every upgrade.</span></div>` +
    UPGRADES.map(u => {
      const lvl = save.up[u.id], c = cost(u), need = tierNeed(u), locked = need > L.ti;
      const band = lvl % 5, full = Math.floor(lvl / 5);
      return `<div class="row"><div><b>${esc(u.name)} <em>Lv ${lvl}</em></b><span>${esc(u.desc)}</span>
        <div class="pips">${Array.from({ length: 5 }, (_, i) => `<i class="${i < band ? 'on' : ''}"></i>`).join('')}${full ? `<small>tier ${full + 1} band</small>` : ''}</div></div>
        <button data-up="${u.id}" ${locked || save.chips < c ? 'disabled' : ''}>${locked ? `Needs ${esc(TIERS[need]?.name || 'higher tier')}` : c + ' chips'}</button></div>`;
    }).join('');
  } else if (m === 'food') {
    $('mtitle').textContent = 'Snacks';
    body.innerHTML = `<p class="note">One snack at a time. It lasts for your next trip out.${save.buff ? ' You already ate: ' + esc(FOODS.find(f => f.id === save.buff).name) + '.' : ''}</p>` +
      FOODS.map(f => `<div class="row"><div><b>${esc(f.name)}</b><span>${esc(f.desc)}</span></div><button data-food="${f.id}" ${save.buff === f.id || save.chips < price(f.cost) ? 'disabled' : ''}>${save.buff === f.id ? 'Eaten' : price(f.cost) + ' chips'}</button></div>`).join('');
  } else if (m === 'guns' && menuTab === 'melee') {
    $('mtitle').textContent = 'Iron & Ion · Melee';
    const mx = Math.max(...MELEE.map(w => w.dmg)), bar = (label, v) => `<div class="sbar"><span>${label}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`;
    body.innerHTML = tabs([['guns', 'Guns'], ['melee', 'Melee'], ['mods', 'Mods']], 'melee') + discNote() + `<p class="note">Melee hits harder than any gun, up close. With a gun out, press ${esc(keyName(key('use')))} for a quick strike with your carried weapon. Switch to it like a gun (mouse wheel or the number keys) and left click to swing, three hits to a combo.</p>`
      + MELEE.map(w => { const own = save.melee.includes(w.id), sel = save.meleeSel === w.id, lock = save.inf < w.inf, ready = P.hasBlade?.(w.id);
        const label = sel ? 'Carried' : own ? 'Carry it' : lock ? `Needs ${w.inf} influence` : price(w.cost) + ' chips';
        return `<div class="gunrow"><img src="${meleePic(w.id)}" alt="${esc(w.name)}"><div class="ginfo"><b>${esc(w.name)}</b><span>${esc(w.desc)}</span>
          ${bar('Damage', w.dmg / mx)}${bar('Reach', w.reach / 2.7)}
          <div class="specs">${w.dmg} dmg per hit · finisher ×1.5 · ${esc(w.effect)}</div></div>
          <button data-melee="${w.id}" ${sel || !ready || (!own && (lock || save.chips < price(w.cost))) ? 'disabled' : ''}>${esc(ready ? label : 'Loading…')}</button></div>`; }).join('');
  } else if (m === 'guns' && menuTab === 'mods') {
    $('mtitle').textContent = 'Iron & Ion · Mods';
    body.innerHTML = tabs([['guns', 'Guns'], ['melee', 'Melee'], ['mods', 'Mods']], 'mods') + `<p class="note">Mods are fitted to one weapon and stack with no cap. Past level 10 each level adds half as much, and the scrap cost keeps rising. You have ${save.scrap} scrap.</p>` +
      [...GUNS.filter(g => save.guns.includes(g.id)).map(g => ({ g, pic: gunPic(g.id), rate: 'Fire rate', rp: 6 })), ...MELEE.filter(w => save.melee.includes(w.id)).map(w => ({ g: w, pic: meleePic(w.id), rate: 'Swing speed', rp: 5 }))].map(({ g, pic, rate, rp }) => {
        const md = save.mods[g.id] || { dmg: 0, rate: 0 };
        const btn = k => { const lv = md[k], c = modCost(lv); return `<button data-mod="${g.id}:${k}" ${save.scrap < c.scrap ? 'disabled' : ''}>${k === 'dmg' ? 'Damage' : rate} Lv ${lv} → ${lv + 1} · ${c.scrap} scrap</button>`; };
        return `<div class="gunrow"><img src="${pic}" alt="${esc(g.name)}"><div class="ginfo"><b>${esc(g.name)}</b><span>Damage +${Math.round(modEff(md.dmg) * 8)}% · ${rate.toLowerCase()} +${Math.round(modEff(md.rate) * rp)}%</span></div><div class="btnset col">${btn('dmg')}${btn('rate')}</div></div>`;
      }).join('');
  } else if (m === 'guns') {
    $('mtitle').textContent = 'Iron & Ion';
    const stat = g => ({ dps: g.dmg * g.pellets / g.interval, range: g.speed * g.life, acc: Math.max(0.05, 1 - Math.min(1, (g.spread + g.jitter * 3) / 0.6)) });
    const mx = { dps: Math.max(...GUNS.map(g => stat(g).dps)), range: Math.max(...GUNS.map(g => stat(g).range)) };
    const bar = (label, v) => `<div class="sbar"><span>${label}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`;
    body.innerHTML = tabs([['guns', 'Guns'], ['melee', 'Melee'], ['mods', 'Mods']], 'guns') + discNote() + `<p class="note">Buy a gun once and keep it. Desk upgrades boost every gun; mods boost one. In a fight, switch with the mouse wheel or 1 to 5.</p>` + GUNS.map(g => {
      const own = save.guns.includes(g.id), eq = save.gun === g.id, lock = save.inf < g.inf, st = stat(g);
      const label = eq ? 'Equipped' : own ? 'Equip' : g.rare ? 'Boss drop only' : lock ? `Needs ${g.inf} influence` : price(g.cost) + ' chips';
      return `<div class="gunrow ${g.rare ? 'rare' : ''}"><img src="${gunPic(g.id)}" alt="${esc(g.name)}"><div class="ginfo"><b>${esc(g.name)}</b><span>${esc(g.desc)}</span>
        ${bar('Damage', st.dps / mx.dps)}${bar('Range', st.range / mx.range)}${bar('Accuracy', st.acc)}
        <div class="specs">${g.pellets > 1 ? g.pellets + ' pellets · ' : ''}${Math.round(g.dmg * 10) / 10} dmg per hit · ${Math.round(1 / g.interval * 10) / 10} shots a second${g.pierce ? ' · goes through ' + g.pierce : ''}</div></div>
        <button data-gun="${g.id}" ${eq || (!own && (g.rare || lock || save.chips < price(g.cost))) ? 'disabled' : ''}>${esc(label)}</button></div>`;
    }).join('');
  } else if (m === 'clothes' && menuTab === 'dyes') {
    $('mtitle').textContent = 'Threadworks · Dyes';
    const L = save.look, owned = k => k === 'c:midnight' || k === 'h:black' || save.dyes.includes(k);
    const sw = (list, kind, cur, cost) => list.map(c => { const k = kind + ':' + c.id, own = owned(k), on = c.id === cur;
      return `<button class="sw dye ${on ? 'on' : ''}" data-dye="${k}" ${!own && save.chips < price(cost) ? 'disabled' : ''} aria-label="${esc(c.name)}"><i style="background:linear-gradient(135deg,${c.css} 55%,${c.css2} 55%)"></i><span>${esc(c.name)}<small>${on ? 'Wearing' : own ? 'Owned' : price(cost) + ' chips'}</small></span></button>`; }).join('');
    body.innerHTML = tabs([['outfits', 'Outfits'], ['dyes', 'Dyes']], 'dyes') + discNote() + `<div class="dyetop"><img src="${lookPic(L.top, L.bottom)}" alt=""><p class="note">Dye once and it's yours to switch back to for free. Outfit dye colours her top, bottoms, boots and gloves. Hair dye is separate.</p></div>` +
      `<h4>Outfit dye</h4><div class="sws">${sw(COLOURWAYS, 'c', L.colour, 120)}</div><h4>Hair dye</h4><div class="sws">${sw(HAIRS, 'h', L.hair, 80)}</div>`;
  } else if (m === 'clothes') {
    $('mtitle').textContent = 'Threadworks';
    body.innerHTML = tabs([['outfits', 'Outfits'], ['dyes', 'Dyes']], 'outfits') + discNote() + `<p class="note">One outfit at a time. Each gives a bonus and comes with its own dye. Change her top and bottoms at the mirror, and her colours on the Dyes tab.</p>` + OUTFITS.map(o => {
      const own = save.outfits.includes(o.id), eq = save.outfit === o.id, lock = save.inf < o.inf;
      const a = COLOURWAYS.find(x => x.id === o.cw) || COLOURWAYS[0], t = { css: a.css2 };
      const label = eq ? 'Wearing' : own ? 'Wear' : lock ? `Needs ${o.inf} influence` : price(o.cost) ? price(o.cost) + ' chips' : 'Free';
      return `<div class="row"><div><b><i class="dot" style="--c:${a.css}"></i><i class="dot" style="--c:${t.css}"></i>${esc(o.name)}</b><span>${esc(o.desc)}</span></div>
        <button data-outfit="${o.id}" ${eq || (!own && (lock || save.chips < price(o.cost))) ? 'disabled' : ''}>${esc(label)}</button></div>`;
    }).join('');
  } else if (m === 'perks') {
    $('mtitle').textContent = 'Perk-O-Mat';
    const S = stats();
    body.innerHTML = discNote() + `<p class="note">Perks are bought once and stay with you. The gold ones only drop from bosses.</p>` + PERKS.map(k => {
      const own = has(k.id);
      let row = `<div class="row ${k.rare ? 'rare' : ''}"><div><b>${esc(k.name)}</b><span>${esc(k.desc)}</span></div><button data-perk="${k.id}" ${own || k.rare || save.chips < price(k.cost) ? 'disabled' : ''}>${own ? 'Owned' : k.rare ? 'Boss drop only' : price(k.cost) + ' chips'}</button></div>`;
      if (k.id === 'emp' && own) row += `<div class="subrows"><p class="note">EMP now: ${S.emp.cd}s cooldown, ${S.emp.stun.toFixed(1)}s stun${S.emp.dmg ? `, ${Math.round(S.emp.dmg)} damage` : ''}.</p>` + EMP_UPS.map(u => { const lv = save.emp[u.id], c = empCost(lv), max = lv >= EMP_MAX;
        return `<div class="row"><div><b>${esc(u.name)} <em>Lv ${lv}/${EMP_MAX}</em></b><span>${esc(u.desc)}</span></div><button data-empup="${u.id}" ${max || save.chips < c ? 'disabled' : ''}>${max ? 'Maxed' : c + ' chips'}</button></div>`; }).join('') + `</div>`;
      return row;
    }).join('');
  } else if (m === 'npc') {
    const { npc, q } = qOffer, N = NPCS[npc], lock = (q.needInf || 0) > save.inf;
    $('mtitle').textContent = `${N.name} · ${N.role}`;
    body.innerHTML = `<div class="row"><div><b>${esc(q.name)}</b><span>${esc(q.desc)}.</span><div class="specs">Pays ${q.inf} influence and ${q.chips} chips</div></div>
      <button data-quest="${q.id}" ${lock ? 'disabled' : ''}>${lock ? `Needs ${q.needInf} influence` : 'Take the job'}</button></div>
      <p class="note">Influence is your name on the street. It unlocks better guns and clothes, and bigger jobs.</p>`;
  } else if (m === 'ops') {
    $('mtitle').textContent = 'Net Guild ops';
    const lv = levelInfo(save.xp).lv;
    body.innerHTML = `<p class="note">Dex slides a cracked tablet across the table. "Pick your poison. The red ones pay best, if you walk out." Enemy levels are set for you at level ${lv}.</p>`
      + save.guild.ops.map(o => { const D = OP_DIFFS[o.diff], M = MISSIONS[o.type], gap = o.level - lv;
        return `<div class="row contract op" style="--c:${D.color}"><div><b>${esc(o.name)} <span class="opd" style="color:${D.color}">${esc(D.name)}</span></b><span>${esc(o.brief)}</span>
          <div class="specs">Target: ${esc(o.corp)} · Goal: ${esc(M.goal)}</div>
          <div class="specs">Enemy level ${o.level}${gap > 0 ? ` (${gap} above you)` : gap < 0 ? ` (${-gap} below you)` : ''}</div>${o.mods.map(k => `<div class="specs opm">${esc(OP_MODS[k].name)}: ${esc(OP_MODS[k].desc.charAt(0).toLowerCase() + OP_MODS[k].desc.slice(1))}</div>`).join('')}
          <div class="specs">Pays ${o.pay.chips} chips, ${o.pay.scrap} scrap, ${o.pay.inf} influence, ${o.pay.xp} XP${o.pay.rare >= 1 ? ' · a rare reward' : o.pay.rare ? ' · maybe a rare reward' : ''}</div></div>
          <button data-op="${esc(o.id)}">Take it</button></div>`; }).join('')
      + `<p class="note">Ops finished: ${save.guild.opsDone}${save.guild.zeroDay ? ` · Zero Day ops: ${save.guild.zeroDay}` : ''}</p><button data-opnew="1" class="px">Ask Dex for different jobs</button>`;
  } else if (m === 'arcade') {
    $('mtitle').textContent = 'NIGHT RAID';
    const stars = d => `<span class="diff d${d}" aria-label="Difficulty ${d} of 5">${'◆'.repeat(d)}<i>${'◆'.repeat(5 - d)}</i></span>`;
    const DN = ['', 'Easy', 'Normal', 'Tough', 'Hard', 'Brutal'];
    const tutPick = save.tut.stage === 'pick'; if (tutPick) arcadeSel = 0;
    const sel = STAGES[arcadeSel] || null;
    body.innerHTML = `<div class="arc"><div class="arcscan"></div><p class="arcins">SELECT STAGE · INSERT COIN</p>
      ${tutPick ? '<p class="tutnote">First night: pick <b>Neon Downtown</b> and press PLAY.</p>' : ''}<div class="arcgrid">${STAGES.map((t, i) => `<button class="arcst ${i === arcadeSel ? 'on' : ''} th-${t.theme}${tutPick ? (i === 0 ? ' tuthl' : ' tutlock') : ''}" data-stage="${i}"${tutPick && i ? ' disabled' : ''}><span class="arcn">${i + 1}</span><b>${esc(t.name)}</b>${stars(t.diff)}<small>${DN[t.diff]}</small></button>`).join('')}
        <button class="arcst ${arcadeSel === -1 ? 'on' : ''} th-random${tutPick ? ' tutlock' : ''}" data-stage="-1"${tutPick ? ' disabled' : ''}><span class="arcn">?</span><b>Random stage</b><span class="diff">???</span><small>Any map</small></button>
        <button class="arcst endless ${arcadeSel === -2 ? 'on' : ''} th-endless${tutPick ? ' tutlock' : ''}" data-stage="-2"${tutPick ? ' disabled' : ''}><span class="arcn">∞</span><b>Endless Swarm</b><span class="diff">BEST ${save.endless?.best || 0}</span><small>Score attack</small></button></div>
      <div class="arcinfo">${sel ? `<h4>${esc(sel.name)} ${stars(sel.diff)}</h4><p>${esc(sel.blurb)}</p>
        <p class="arcu"><b>Only here:</b> ${esc(sel.enemy)}</p>
        <p class="arcm">Enemies start at level ${arcadeLevel(save.wave, sel.diff)} on wave ${save.wave} (you're level ${levelInfo(save.xp).lv}) · chips and XP ×${(0.8 + 0.2 * sel.diff).toFixed(1)}</p>`
        : arcadeSel === -2 ? `<h4>Endless Swarm</h4><p>The swarm never stops. Every wave is bigger and faster, with sec drones, leeches and worse mixed in as it climbs. Your score is how many waves you survive.</p>
        <p class="arcu"><b>Rules:</b> health drops are much more common, but rage fills very slowly. Waves start at wave 1 every run, with a short break between them. Going home ends the run.</p>
        <p class="arcm">Your best: <b>${save.endless?.best || 0} waves</b> · runs played: ${save.endless?.runs || 0}</p>`
        : `<h4>Random stage</h4><p>The machine picks a map for you, like the old days. Normal enemies, normal pay. Enemies start at level ${arcadeLevel(save.wave, 1)}.</p>`}
        <button class="px arcgo" data-arcgo="1">▶ PLAY</button></div></div>`;
  } else if (m === 'mirror') {
    $('mtitle').textContent = 'Mirror';
    const L = save.look, looks = TOPS.flatMap(t => BOTTOMS.map(b => [t, b]));
    body.innerHTML = `<p class="note">Free to switch. Pick a top and bottoms for tonight. Colours are dyed at Threadworks in the night market. Guild reward outfits keep their own colours; hair dye still works.</p><div class="styles looks">${looks.map(([t, b]) => { const on = t.id === L.top && b.id === L.bottom;
      return `<button class="stylecard ${on ? 'on' : ''}" data-look="${t.id}:${b.id}"><img src="${lookPic(t.id, b.id)}" alt=""><b>${esc(t.name)}</b><span>${esc(b.name)}${on ? ' · wearing' : ''}</span></button>`; }).join('')}</div>`
      + `<h4 class="guildh">Guild rewards · earned, never sold</h4><div class="styles looks">${REWARDS.map(r => { const S = SETS.find(x => x.id === r.id), own = hasReward(r.id), on = L.top === 'set:' + r.id;
        return `<button class="stylecard reward ${on ? 'on' : ''} ${own ? '' : 'locked'}" ${own ? `data-look="set:${r.id}:"` : 'disabled'} style="--gc:${r.color}"><img src="${lookPic('set:' + r.id, '')}" alt="">${own ? '' : '<i class="lock" aria-hidden="true">🔒</i>'}<b>${esc(S.name)}</b><span>${own ? (on ? 'Wearing' : esc(S.desc)) : 'Guild reward · ' + esc(r.need)}</span><em style="color:${r.color}">${esc(r.guild)}</em></button>`; }).join('')}</div>`
      + (save.secrets?.includes('egg') ? `<h4 class="guildh secreth">Found behind the PC</h4><div class="styles looks">${SETS.filter(x => x.secret && P.hasSet(x.id)).map(S => { const on = L.top === 'set:' + S.id;
        return `<button class="stylecard reward secret ${on ? 'on' : ''}" data-look="set:${S.id}:" style="--gc:#b07aff"><img src="${lookPic('set:' + S.id, '')}" alt=""><b>${esc(S.name)}</b><span>${on ? 'Wearing' : esc(S.desc)}</span><em style="color:#b07aff">Secret</em></button>`; }).join('')}</div>` : '');
  }
}
$('mbody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const chips0 = save.chips;
  if (b.dataset.up) { const u = UPGRADES.find(x => x.id === b.dataset.up), c = cost(u); if (save.chips >= c && tierNeed(u) <= levelInfo(save.xp).ti) { save.chips -= c; save.up[u.id]++; if (u.id === 'hp') pl.hp += 20; } }
  if (b.dataset.food) { const f = FOODS.find(x => x.id === b.dataset.food); if (save.chips >= price(f.cost)) { save.chips -= price(f.cost); save.buff = f.id; } }
  if (b.dataset.stage !== undefined) { arcadeSel = +b.dataset.stage; audio.sfx('open'); }
  if (b.dataset.arcgo) { const t = STAGES[arcadeSel]; closeMenu(); goOut(save.tut.stage === 'pick' ? { theme: 'downtown', tutorial: true } : arcadeSel === -2 ? { endless: true } : t ? { theme: t.theme } : null); return; }
  if (b.dataset.look && b.dataset.look.startsWith('set:')) { const id = b.dataset.look.split(':')[1]; if (hasReward(id)) { save.look.top = 'set:' + id; applyLook(); audio.sfx('buy'); } }
  else if (b.dataset.look) { const [t, bt] = b.dataset.look.split(':'); save.look.top = t; save.look.bottom = bt; applyLook(); audio.sfx('buy'); }
  if (b.dataset.melee) { const w = meleeOf(b.dataset.melee); if (!w) return;
    if (save.melee.includes(w.id)) { save.meleeSel = w.id; if (save.wield) { save.wield = w.id; P.setMelee(w.id); } audio.sfx('click'); }
    else if (save.chips >= price(w.cost) && save.inf >= w.inf) { save.chips -= price(w.cost); save.melee.push(w.id); save.meleeSel = w.id; audio.sfx('buy'); banner(w.name, `Press ${keyName(key('use'))} for a quick strike, or switch to it to swing`); }
    saveNow(); hud(); renderMenu(); return; }
  if (b.dataset.gun) { const g = GUNS.find(x => x.id === b.dataset.gun); if (!g.rare && !save.guns.includes(g.id) && save.chips >= price(g.cost) && save.inf >= g.inf) { save.chips -= price(g.cost); save.guns.push(g.id); } if (save.guns.includes(g.id)) { save.gun = g.id; P.setGun(g.id); } }
  if (b.dataset.outfit) { const o = OUTFITS.find(x => x.id === b.dataset.outfit); if (!save.outfits.includes(o.id) && save.chips >= price(o.cost) && save.inf >= o.inf) { save.chips -= price(o.cost); save.outfits.push(o.id); } if (save.outfits.includes(o.id)) { save.outfit = o.id; save.look.colour = o.cw || 'midnight'; if (!save.dyes.includes('c:' + save.look.colour)) save.dyes.push('c:' + save.look.colour); applyLook(); } }
  if (b.dataset.dye) { const k = b.dataset.dye, [kind, id] = k.split(':'), cost = price(kind === 'c' ? 120 : 80), own = k === 'c:midnight' || k === 'h:black' || save.dyes.includes(k);
    if (!own && save.chips >= cost) { save.chips -= cost; save.dyes.push(k); audio.sfx('buy'); }
    if (own || save.dyes.includes(k)) { if (kind === 'c') save.look.colour = id; else save.look.hair = id; applyLook(); } }
  if (b.dataset.perk) { const k = PERKS.find(x => x.id === b.dataset.perk); if (!k.rare && !has(k.id) && save.chips >= price(k.cost)) { save.chips -= price(k.cost); save.perks.push(k.id); } }
  if (b.dataset.op) { const o = save.guild.ops.find(x => x.id === b.dataset.op); if (o) { closeMenu(); contract = { ...o, op: true, giver: 'dex' }; goOut(); } return; }
  if (b.dataset.opnew) { save.guild.ops = opBoard(levelInfo(save.xp).lv); saveNow(); audio.sfx('click'); renderMenu(); return; }
  if (b.dataset.guild) { const t = b.dataset.guild, i = GUILD_JOBS.indexOf(t); if (i >= 0 && !save.guild.done.includes(t) && GUILD_JOBS.slice(0, i).every(j => save.guild.done.includes(j))) { closeMenu(); contract = { type: t, giver: 'dex', tier: Math.max(2, tierCap()), guild: true, id: 'guild-' + t }; goOut(); } return; }
  if (b.dataset.contract) { const c = save.board[+b.dataset.contract]; if (c) { closeMenu(); contract = c; goOut(); } return; }
  if (b.dataset.tab && b.classList.contains('locked')) { b.classList.remove('tipshow'); void b.offsetWidth; b.classList.add('tipshow'); audio.sfx('deny'); return; } // contracts stay shut until she's met Dex or Juno
  if (b.dataset.tab) { menuTab = b.dataset.tab; audio.sfx('click'); renderMenu(); return; }
  if (b.dataset.sell) { const n = b.dataset.sell === 'all' ? save.scrap : Math.min(save.scrap, +b.dataset.sell); if (n > 0) { const before = save.st.sold; save.scrap -= n; save.chips += n * scrapPrice(); save.st.sold += n; addRep('rust', Math.floor(save.st.sold / 5) - Math.floor(before / 5)); audio.sfx('sell'); saveNow(); renderMenu(); hud(); } return; }
  if (b.dataset.mod) { const [gid, k] = b.dataset.mod.split(':'), md = save.mods[gid] || (save.mods[gid] = { dmg: 0, rate: 0 }), c = modCost(md[k]); if (md[k] < MOD_MAX && save.scrap >= c.scrap) { save.scrap -= c.scrap; md[k]++; } }
  if (b.dataset.empup) { const k = b.dataset.empup, c = empCost(save.emp[k]); if (has('emp') && save.emp[k] < EMP_MAX && save.chips >= c) { save.chips -= c; save.emp[k]++; } }
  if (b.dataset.quest) { save.quests[b.dataset.quest] = { state: 'active', n: 0 }; saveNow(); hud(); closeMenu(); banner('New job', QUESTS.find(q => q.id === b.dataset.quest).desc); return; }
  audio.sfx(save.chips < chips0 ? 'buy' : 'click');
  saveNow(); renderMenu(); hud();
});
$('mclose').addEventListener('click', closeMenu);
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#mbody')) audio.sfx('click'); }, true);

// ---------- actions ----------
function nearest() {
  if (!isSafe()) return null;
  let best = null, bd = Infinity;
  for (const s of [...PLACES[mode].stations, ...(walkers[mode]?.stations() || [])]) { const d = Math.hypot(pl.x - s.at[0], pl.z - s.at[1]); if (d < s.r && d < bd) { bd = d; best = s; } }
  return best;
}
function act() {
  if (talk) {
    const line = talk.lines[talk.i];
    if (talk.shown < line.length) { talk.shown = line.length; return; }
    if (talk.choices && talk.i === talk.lines.length - 1) return; // pick an answer instead
    talk.i++; talk.shown = 0;
    if (talk.i >= talk.lines.length) { const d = talk.onDone; talk = null; $('talk').classList.add('hidden'); d && d(); }
    return;
  }
  if (menuOpen) { closeMenu(); return; }
  if (mode === 'street') {
    const w = street.status();
    if (street.nearHome(pl.x, pl.z)) {
      if (w && w.mission) { if (w.phase === 'fight') banner('Contract in progress', w.obj); }
      else if (w && w.phase === 'fight') banner('Door is locked', 'Clear the wave first');
      else goHome();
    }
    return;
  }
  if (!isSafe()) return;
  const s = nearest(); if (!s) return;
  if (mode === 'hub' && ITEM_DESC[s.id] && !save.tut.seen.includes(s.id)) { save.tut.seen.push(s.id); toast(ITEM_DESC[s.id]); saveNow(); } // first use: what this thing does
  if (s.id === 'door' && (save.tut.stage === 'arcade' || save.tut.stage === 'fight')) { // the first-night tutorial starts at the arcade machine
    if (save.tut.stage === 'arcade') { save.chips += 100; banner('+100 chips', 'Pick Neon Downtown to start your first night'); audio.sfx('loot'); }
    save.tut.stage = 'pick'; saveNow(); hud(); arcadeSel = 0; return openMenu('arcade');
  }
  if (s.lines) return say(s.lines);
  if (s.id === 'market') return travel('market', ...market.spawnFromHome, 0);
  if (s.id === 'mhome') return travel('hub', 2.75, -1.3, -Math.PI / 2);
  if (s.id === 'bar') return travel('bar', ...barPlace.spawn, Math.PI);
  if (s.id === 'barexit') return travel('market', ...market.spawnFromBar, 0);
  if (s.id === 'guns' || s.id === 'clothes' || s.id === 'perks') return openMenu(s.id);
  if (s.id.startsWith('npc:')) return talkTo(s.id.slice(4));
  if (s.id.startsWith('amb:')) return talkToWalker(s.walker);
  if (s.id === 'desk' || s.id === 'food' || s.id === 'mirror') return openMenu(s.id);
  if (s.id === 'bed') {
    pl.hp = stats().maxHp; save.hp = pl.hp; saveNow(); hud();
    return say(['Twenty minutes with my eyes closed. That counts as sleep.', 'Health restored. Game saved.']);
  }
  if (s.id === 'door') return openMenu('arcade'); // the arcade machine: pick a stage, then warp in
}
function dash() {
  if ((mode !== 'street' && mode !== 'market') || pl.dashCd > 0 || menuOpen || talk || pl.stun > 0 || cut || warp || fading) return;
  let dx = pl.vx, dz = pl.vz, l = Math.hypot(dx, dz);
  if (l < 0.1) { dx = Math.sin(pl.face); dz = Math.cos(pl.face); l = 1; }
  pl.dx = dx / l; pl.dz = dz / l; pl.dashT = 0.17; pl.dashCd = mode === 'market' ? 0.2 : stats().dashCd; audio.sfx('dash'); // the market alley gets a quick 0.2 s dash for getting around
}
function hurt(dmg, fx, fz, eff) {
  if (mode !== 'street' || pl.inv > 0 || pl.dashT > 0 || paused) return;
  if (sweepT > 0 && sweepW && fx != null) { // a heavy swing blocks blows that come from inside its arc
    const dx = fx - pl.x, dz = fz - pl.z; let da = Math.atan2(dx, dz) - pl.face; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.hypot(dx, dz) < sweepW.reach + 1.2 && Math.abs(da) < sweepW.arc) { streetCtx.onParry(fx, fz); return; }
  }
  pl.hp -= dmg * (1 - stats().armor); pl.inv = 0.7; waveHit = true; audio.sfx('hurt'); P?.flinch?.();
  if (eff?.bleed && pl.hp > 0) { if (pl.bleed <= 0) popText('Bleeding', pl.x, pl.z, 'bad'); pl.bleed = 2; audio.sfx('drip'); }
  if (eff?.stun && pl.hp > 0 && pl.stunImm <= 0) { pl.stun = 1; pl.stunImm = 3.5; pl.dashT = 0; popText('Stunned', pl.x, pl.z, 'bad'); audio.sfx('buzz'); }
  secondWind();
  const dx = pl.x - fx, dz = pl.z - fz, d = Math.hypot(dx, dz) || 1;
  pl.kbx = dx / d * 6; pl.kbz = dz / d * 6;
  $('vignette').classList.remove('hit'); void $('vignette').offsetWidth; $('vignette').classList.add('hit');
  hud(); statusHud();
  if (pl.hp <= 0) die();
}
function secondWind() { if (pl.hp <= 0 && has('wind') && !windUsed) { windUsed = true; pl.hp = stats().maxHp * 0.3; pl.inv = 1.5; pl.bleed = 0; banner('Second wind', 'Not yet.'); } }
// bleed and stun: shown on her (red drips, spinning sparks) and as chips under her health bar
let fxGroup = null;
function statusFx(dt, t) {
  if (!P) return;
  if (!fxGroup) {
    fxGroup = new THREE.Group(); fxGroup.position.y = 2.05;
    const stars = new THREE.Group(); stars.name = 'stars'; fxGroup.add(stars);
    const ym = new THREE.MeshBasicMaterial({ color: 0xffe94a }), sg = new THREE.OctahedronGeometry(0.07);
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(sg, ym); const a = i / 5 * Math.PI * 2; m.position.set(Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32); stars.add(m); }
    const drops = new THREE.Group(); drops.name = 'drops'; fxGroup.add(drops);
    const rm = new THREE.MeshBasicMaterial({ color: 0xff1030 }), dg = new THREE.SphereGeometry(0.035, 6, 4);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(dg, rm); m.userData.o = Math.random(); m.position.set((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.4); m.scale.y = 1.6; drops.add(m); }
  }
  if (fxGroup.parent !== P.g) P.g.add(fxGroup);
  const stars = fxGroup.getObjectByName('stars'), drops = fxGroup.getObjectByName('drops');
  stars.visible = pl.stun > 0 && mode === 'street'; drops.visible = pl.bleed > 0 && mode === 'street';
  if (stars.visible) { stars.rotation.y = t * 7; stars.position.y = Math.sin(t * 9) * 0.04; }
  if (drops.visible) for (const m of drops.children) { const k = (t * 1.4 + m.userData.o) % 1; m.position.y = -0.4 - k * 1.4; }
}
function statusHud() {
  const el = $('fxchips'); if (!el) return;
  const parts = [];
  if (pl.bleed > 0 && mode === 'street') parts.push(`<span class="fxc bleed">Bleeding ${pl.bleed.toFixed(1)}s</span>`);
  if (pl.stun > 0 && mode === 'street') parts.push(`<span class="fxc stun">Stunned ${pl.stun.toFixed(1)}s</span>`);
  const html = parts.join('');
  if (el.innerHTML !== html) el.innerHTML = html;
  $('life').classList.toggle('bleeding', pl.bleed > 0 && mode === 'street');
}
function die() {
  mode = 'dead'; contract = null; save.st.deaths++;
  const lost = Math.floor(tripChips / 2);
  const gone = PERKS.filter(k => tripPerks.includes(k.id)).map(k => k.name);
  save.perks = save.perks.filter(k => !tripPerks.includes(k)); tripPerks = [];
  save.chips = Math.max(0, save.chips - lost); save.buff = null; save.hp = stats().maxHp; saveNow();
  const er = endlessRun; endlessRun = null; const sum = er ? endlessEnd(er) : '';
  $('deadrun').innerHTML = sum; $('deadrun').classList.toggle('hidden', !er);
  $('deadtxt').textContent = (lost ? `You dropped ${lost} chips on the way home. ` : '') + (gone.length ? `You lost the unsecured ${gone.join(' and ')}. ` : '') + (er ? '' : `Wave ${save.wave} will be waiting.`);
  $('dead').classList.add('show');
  setTimeout(() => $('wake').focus(), 300);
}
$('wake').addEventListener('click', () => { $('dead').classList.remove('show'); goHome(true); });
$('runok').addEventListener('click', () => { $('runover').classList.add('hidden'); });

// endless: a warning the first time each new enemy joins the swarm
const ENDLESS_TIPS = { 3: ['Security drones', 'Tougher armoured drones join the swarm from now on'], 5: ['Leech drones', 'Fast little drones that bite and heal off you. Pick them off first'], 7: ['Gunners', 'Walking robots that shoot back from range'], 10: ['Brutes', 'Big heavy robots. Dash out of the way when they charge'] };
const runTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// endless: save the run to the top 5 and build the end-of-run card
function endlessEnd(er) {
  const run = { w: er.waves, k: er.kills || 0, t: Math.round(er.time || 0), d: Date.now() };
  const h = [...(save.endless.hist || []), run].sort((a, b) => b.w - a.w || b.k - a.k || a.t - b.t); save.endless.hist = h.slice(0, 5); saveNow();
  const isBest = er.waves > er.best0, rank = save.endless.hist.indexOf(run);
  const rows = save.endless.hist.map((x, i) => `<li class="${x === run ? 'me' : ''}"><span>${i + 1}</span><b>${x.w} wave${x.w === 1 ? '' : 's'}</b><em>${x.k} kills · ${runTime(x.t)}</em></li>`).join('');
  return `<div class="runhead">${isBest ? '<span class="runbest">New best!</span>' : ''}<div class="runbig">${er.waves}</div><div class="runlbl">wave${er.waves === 1 ? '' : 's'} survived</div></div>
    <div class="runstats"><div><b>${run.k}</b><span>kills</span></div><div><b>${runTime(run.t)}</b><span>time</span></div><div><b>${save.endless.best}</b><span>best</span></div></div>
    <p class="runtop">Your top runs${rank < 0 ? '' : ` · this one is #${rank + 1}`}</p><ol class="runlist">${rows}</ol>`;
}
let arcadePick = null, arcadeSel = 0, endlessRun = null; // endlessRun: { waves } while an endless run is on
function goOut(pick) { arcadePick = pick || null; startWarp('out'); }
function enterStreet() {
  {
    walkers.market.hideAll(); walkers.bar.hideAll();
    mode = 'street'; tripChips = 0; tripWaves = 0; windUsed = false;
    if (talk) { talk = null; $('talk').classList.add('hidden'); }
    if (menuOpen) closeMenu();
    setScene(street.scene); street.scene.add(P.g);
    pl.x = street.spawn.x; pl.z = street.spawn.z; pl.face = 0; pl.inv = 1;
    pl.hp = Math.min(pl.hp + (save.buff === 'noodles' ? 30 : 0), stats().maxHp);
    audio.setRain(false); audio.muffle(false);
    save.st.trips++;
    if (contract) street.enterMission(contract, contract.tier); else { endlessRun = arcadePick?.endless ? { waves: 0, best0: save.endless.best, kills: 0, time: 0 } : null; if (endlessRun) { save.endless.runs++; rage = 0; } const tut = !!arcadePick?.tutorial; if (tut) save.tut.stage = 'fight'; street.enter(arcadePick); arcadePick = null; if (tut) setTimeout(controlsCard, 900); }
    camSnap = true; setHelp(); hud(); P.setArmed(true); empCd = 0; tripScrap = 0;
    audio.music(street.theme() || 'combat', 1); audio.ambience(street.theme());
    cvs.classList.add('aim');
  }
}
function goHome(fromDeath) {
  if (!fromDeath) { if (mode === 'street') startWarp('home'); return; }
  screen('sign', { secs: 2.4 }, () => enterHome(true));
}
function enterHome(fromDeath) {
  {
    if (cut) { cut = null; $('cut').classList.remove('show'); $('cut').classList.add('hidden'); }
    $('boss').classList.add('hidden'); $('clearbox').classList.add('hidden'); setPause(false);
    if (!fromDeath) save.buff = null;
    if (endlessRun) { const er = endlessRun; endlessRun = null; const sum = endlessEnd(er); const show = () => { if (warp || fading) return setTimeout(show, 250); $('runbody').innerHTML = sum; $('runover').classList.remove('hidden'); setTimeout(() => $('runok').focus(), 200); }; setTimeout(show, 600); }
    mode = 'hub'; street.leave(); audio.music('home'); audio.ambience('hub');
    setScene(hubScene); hubScene.add(P.g);
    pl.x = -2.25; pl.z = 1.75; pl.face = Math.PI / 2; pl.vx = pl.vz = 0;
    if (fromDeath) pl.hp = stats().maxHp;
    pl.hp = Math.min(pl.hp, stats().maxHp); save.hp = pl.hp; saveNow();
    camSnap = true; setHelp(); hud(); cvs.classList.remove('aim'); P.setArmed(false);
    const secured = PERKS.filter(k => tripPerks.includes(k.id)).map(k => k.name); tripPerks = [];
    if (!fromDeath && secured.length) banner('Perks secured', secured.join(' and ') + ' are yours to keep');
    else if (!fromDeath && (tripChips || tripScrap)) banner('Home', `Brought back ${tripChips} chips${tripScrap ? ` and ${tripScrap} scrap` : ''}`);
    saveNow();
    if (fromDeath) say(['Ugh. Made it back. Barely.', 'Rest at the bed, then try again.']);
    else if (save.tut.stage === 'done' && !save.tut.market) setTimeout(() => say(['Not bad for a first night.', 'The night market is right outside my door. Shops, upgrades, and the Last Call, where Dex and Juno hand out the real work.']), 700);
  }
}
// move between the bedroom, the market and the bar
function travel(place, x, z, face) {
  if (place === 'market' && save.tut.stage === 'done') save.tut.marketSeen = true;
  audio.sfx('door');
  // the lift runs between her apartment and the street; the bar is just next door
  const ride = place === 'hub' || mode === 'hub', go = ride ? fn => screen('lift', { secs: 2.6, dir: place === 'hub' ? 1 : -1 }, fn) : fade;
  go(() => {
    if (talk) { talk = null; $('talk').classList.add('hidden'); }
    if (menuOpen) closeMenu();
    walkers.market.hideAll(); walkers.bar.hideAll();
    mode = place; setScene(PLACES[place].scene); audio.music(place === 'market' ? 'market' : 'home'); audio.ambience(place === 'hub' ? 'hub' : place); audio.muffle(place === 'bar'); audio.setRain(place === 'market' && settings.rain); PLACES[place].scene.add(P.g);
    pl.x = x; pl.z = z; pl.face = face; pl.vx = pl.vz = 0;
    camSnap = true; setHelp(); hud(); P.setArmed(false);
  });
}
// ---------- the menu: game, settings, saves, stats, help and credits ----------
let pmOpen = false, ptab = 'game';
function setPause(on, tab) {
  if (on && mode === 'dead') return;
  if (on && warp) return;
  pmOpen = on; paused = on && mode !== 'title';
  if (on) { ptab = tab || (mode === 'title' ? 'audio' : 'game'); if (menuOpen) closeMenu(); renderPause(); }
  $('pause').classList.toggle('hidden', !on);
  keys.clear(); mouse.down = false; rebinding = null;
  if (on) requestAnimationFrame(() => ($('pbody').querySelector('button,input,select') || $('pclose')).focus());
  else if (mode === 'title') $('start').focus(); else cvs.focus();
}
$('pclose').addEventListener('click', () => setPause(false));
const PTABS = () => [...(mode === 'title' ? [] : [['game', 'Game']]), ['audio', 'Audio'], ['graphics', 'Graphics'], ['gameplay', 'Gameplay'], ['controls', 'Controls'], ['saves', 'Saves'], ['stats', 'Stats'], ['help', 'How to play'], ['notes', 'Patch notes'], ['credits', 'Credits']];
const pct = v => Math.round(v * 100) + '%';
const fmtTime = sec => { sec = Math.floor(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60; return h ? `${h}h ${m}m` : `${m}m ${sec % 60}s`; };
function renderPause() {
  $('ptitle').textContent = mode === 'title' ? (ptab === 'notes' ? 'Patch notes' : 'Settings') : 'Paused';
  $('ptabs').innerHTML = PTABS().map(([id, l]) => `<button role="tab" data-ptab="${id}" aria-selected="${id === ptab}">${l}</button>`).join('');
  const B = $('pbody'), slider = (id, label, v, min = 0, max = 1, stepv = 0.01, fmt = pct) => `<label for="s_${id}">${label}</label><input id="s_${id}" data-set="${id}" type="range" min="${min}" max="${max}" step="${stepv}" value="${v}" aria-valuetext="${fmt(v)}"><span class="val" id="v_${id}">${fmt(v)}</span>`;
  const tog = (id, label, sub) => `<label class="tog"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" data-tog="${id}" ${settings[id] ? 'checked' : ''}></label>`;
  if (ptab === 'game') {
    const inFight = mode === 'street';
    B.innerHTML = `<div class="stack"><button class="px" data-do="resume">Resume</button><button data-do="save">Save game (slot ${settings.slot})</button><button data-do="loadtab">Load a save</button>
      ${inFight ? `<button data-do="restart">${contract ? 'Restart this contract' : 'Restart this run'}</button>` : ''}
      <button data-do="fullscreen">${document.fullscreenElement ? 'Leave full screen' : 'Full screen'}</button><button data-do="quit">Quit to title</button></div>
      ${inFight ? `<p class="note">Saving in a fight keeps your chips and progress, but gold perks found on this trip stay unsecured until you're home.</p>` : ''}`;
  } else if (ptab === 'audio') {
    B.innerHTML = `<div class="sets">${slider('master', 'Master', settings.master)}${slider('music', 'Music', settings.music)}${slider('sfx', 'Effects', settings.sfx)}${slider('amb', 'Ambience and rain', settings.amb)}${slider('voice', 'Dialogue blips', settings.voice)}</div><p class="note">Sound starts after your first click or key press, because browsers block it before that.</p>`;
  } else if (ptab === 'graphics') {
    B.innerHTML = `<div class="sets"><label for="s_quality">Quality preset</label><select id="s_quality"><option value="low">Low (fastest)</option><option value="medium">Medium</option><option value="high">High</option></select></div>
      ${tog('bloom', 'Neon glow (bloom)')}${tog('shadows', 'Shadows', 'Costs the most on slower computers')}${tog('ao', 'Ambient occlusion', 'Soft contact shadows in corners')}${tog('rain', 'Rain on the night market')}${tog('bubbles', 'Speech bubbles over people')}${tog('fps', 'Frames per second counter')}
      <div class="sets" style="margin-top:12px">${slider('textSize', 'Text size', settings.textSize, 0.85, 1.4, 0.05)}<label for="s_textSpeed">Dialogue speed</label><select id="s_textSpeed"><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option><option value="instant">Instant</option></select></div>`;
    $('s_quality').value = settings.quality; $('s_textSpeed').value = settings.textSpeed;
  } else if (ptab === 'gameplay') {
    B.innerHTML = `<div class="sets"><label for="s_mobile">Mobile layout</label><select id="s_mobile"><option value="auto">Auto (on for touch screens)</option><option value="on">On</option><option value="off">Off</option></select><span class="val">Big on-screen sticks and buttons, with the HUD and menus sized for a phone. ${touchDevice ? 'This device has a touch screen.' : 'This device has no touch screen, but the sticks also work with a mouse.'}</span>${slider('shake', 'Screen shake', settings.shake, 0, 1.5, 0.05)}</div>${tog('dmgNums', 'Damage and XP numbers')}${tog('loads', 'Loading screens', 'Off keeps every trip to a quick fade')}${tog('aimAssist', 'Aim assist', 'Nudges your aim toward the closest enemy near your cursor')}`;
    $('s_mobile').value = settings.mobile || 'auto';
  } else if (ptab === 'controls') {
    B.innerHTML = `<p class="note">Click a key, then press the new one. Esc cancels. Arrow keys always move too, and taking a key from another action swaps them.</p><div class="binds">${ACTIONS.map(a => `<span>${a.name}</span><button data-bind="${a.id}" class="${rebinding === a.id ? 'wait' : ''}">${rebinding === a.id ? 'Press a key…' : esc(keyName(key(a.id)))}</button>`).join('')}
      <span>Aim and shoot</span><span class="fixed">Mouse, left click</span><span>Switch gun</span><span class="fixed">Mouse wheel, 1 to 5</span><span>Pick an answer</span><span class="fixed">1 to 6</span></div>
      <div class="stack" style="margin-top:12px"><button data-do="resetkeys">Reset keys to default</button></div>`;
  } else if (ptab === 'saves') {
    B.innerHTML = `<div class="slots">${Array.from({ length: SLOTS }, (_, i) => { const n = i + 1, d = n === settings.slot && mode !== 'title' ? saveData() : readSlot(n);
      const info = d ? `Level ${levelInfo(d.xp || 0).lv} · wave ${d.wave || 1} · ${d.chips || 0} chips · played ${fmtTime(d.st?.time)}${d.savedAt ? ' · saved ' + new Date(d.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''}` : 'Empty';
      return `<div class="slot ${n === settings.slot ? 'on' : ''}"><div><b>Slot ${n}${n === settings.slot ? ' (playing)' : ''}</b><span>${info}</span></div>
        ${n !== settings.slot || mode === 'title' ? `<button data-load="${n}" ${d ? '' : 'disabled'}>Load</button>` : ''}<button data-newin="${n}">${d ? 'New game here' : 'New game'}</button>${d ? `<button class="danger" data-wipe="${n}" aria-label="Delete slot ${n}">Delete</button>` : ''}</div>`; }).join('')}</div>
      <p class="note">The game also saves by itself at home, at the bed and after each wave.</p>`;
  } else if (ptab === 'stats') {
    const S = save.st, L = levelInfo(save.xp);
    const cell = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    B.innerHTML = `<div class="statgrid">${cell(fmtTime(S.time), 'play time')}${cell(S.kills, 'enemies destroyed')}${cell(S.boss, 'bosses beaten')}${cell(save.best || 0, 'best wave')}${cell(save.bestCombo || 0, 'best combo')}${cell(save.cdone, 'contracts done')}${cell(S.trips, 'trips out')}${cell(S.deaths, 'blackouts')}${cell(S.scrap, 'scrap picked up')}${cell(S.emp, 'enemies stunned')}${cell(S.stims || 0, 'stims used')}${cell(`Lv ${L.lv}`, L.tier.name)}${cell(`${save.ach.length}/${ACH.length}`, 'achievements')}</div>`;
  } else if (ptab === 'help') {
    B.innerHTML = `<div class="credits"><p><b>The loop.</b> Her bedroom is safe. Play the arcade machine, pick a stage and its difficulty, and fight waves out in the street, grab the chips and scrap they drop, then press ${esc(keyName(key('home')))} after a wave to come home. Spend chips at the desk (upgrades), mirror (tops and bottoms) and nightstand (snacks). Threadworks sells outfits and dyes. The bed heals and saves.</p>
      <p><b>The night market.</b> The cyan door leads to shops for guns, clothes and perks, Ferro's salvage stall, and The Last Call bar, where people offer jobs for influence. Influence gets you discounts and better contracts.</p>
      <p><b>Fighting.</b> Move with ${esc(keyName(key('up')))}${esc(keyName(key('left')))}${esc(keyName(key('down')))}${esc(keyName(key('right')))}, aim with the mouse, click to shoot, ${esc(keyName(key('dash')))} to dash. With the Parry chip, ${esc(keyName(key('use')))} parries shots or slashes enemies up close. With the EMP perk, ${esc(keyName(key('emp')))} stuns everything nearby. Gunners and brutes sometimes drop green stim kits, and elites and bosses always do. Carry up to 5, then press ${esc(keyName(key('heal')))} (or tap Heal) to heal 40. Kill fast for combos. Every fifth wave is a boss.</p>
      <p><b>Careful.</b> If you black out you drop half the chips from that trip, and lose any gold perks you haven't brought home yet.</p>
      <p><b>Contracts.</b> The Contracts tab on her PC has special missions on their own maps. Finish one for big rewards and a ride home.</p>
      <p><b>The Net Guild.</b> Finish every job Dex gives you and he'll have something to ask you. His three Net Guild entry jobs then show up at the top of the Contracts tab, one after the other. Finish all three and talk to him at The Last Call to join.</p><p><b>Melee.</b> Iron & Ion sells melee weapons. With a gun out, E does a quick strike with your carried one. Switch to it with the mouse wheel or number keys and left click to swing in three-hit combos.</p><p><b>Net Guild ops.</b> Once you're a member, ask Dex for Net Guild work. He always has three ops, from Routine up to Black ICE and Zero Day, each with its own enemy level, security and pay.</p><p><b>Enemy levels.</b> Enemies scale with their own level, your level and your gear. Fighting above your level hurts more. Some strong enemies make you bleed (you lose health for 2 seconds) or stun you (you can't move or shoot for 1 second).</p><p><b>Factions.</b> You can join more than one. The Net Guild and the Rust Choir don't mind sharing you, and their perks and rewards add up.</p></div>`;
  } else if (ptab === 'notes') {
    B.innerHTML = `<div class="pnotes">${PATCH_NOTES.map(n => `<section><h4>${esc(n.title)}<span>${esc(n.date)}</span></h4><ul>${n.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></section>`).join('')}</div>`;
  } else if (ptab === 'credits') {
    B.innerHTML = `<div class="credits"><p><b>Night Owl</b> is a MangoEgg game, made by Mango.</p><p><b>Nyx and her bedroom:</b> character and room models by Mango.</p>
      <p><b>Music and sound:</b> all made live in your browser with the Web Audio API. There are no recordings.</p>
      <p><b>Built with</b> three.js (MIT licence), and the Pixelify Sans and Inter fonts (SIL Open Font License).</p></div>`;
  }
}
$('ptabs').addEventListener('click', e => { const b = e.target.closest('[data-ptab]'); if (!b) return; ptab = b.dataset.ptab; rebinding = null; renderPause(); audio.sfx('click'); $('ptabs').querySelector(`[data-ptab="${ptab}"]`)?.focus(); });
$('pbody').addEventListener('input', e => {
  const id = e.target.dataset.set; if (!id) return;
  settings[id] = +e.target.value; $('v_' + id).textContent = pct(settings[id]); e.target.setAttribute('aria-valuetext', pct(settings[id]));
  if (['master', 'music', 'sfx', 'amb', 'voice'].includes(id)) audio.setVolumes();
  if (id === 'textSize') applySettings();
  saveSettings(settings);
});
$('pbody').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 's_quality') { applyQuality(t.value); saveSettings(settings); renderPause(); return; }
  if (t.id === 's_textSpeed') { settings.textSpeed = t.value; saveSettings(settings); return; }
  if (t.id === 's_mobile') { settings.mobile = t.value; saveSettings(settings); applySettings(); return; }
  if (t.dataset.set && ['sfx', 'voice'].includes(t.dataset.set)) audio.sfx(t.dataset.set === 'voice' ? 'talk' : 'chip', 3);
  const id = t.dataset.tog; if (!id) return;
  settings[id] = t.checked; saveSettings(settings);
  if (['bloom', 'shadows', 'ao'].includes(id)) applyQuality(settings.quality, true);
  applySettings();
});
$('pbody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.bind) { rebinding = d.bind; renderPause(); return; }
  if (d.do === 'resume') setPause(false);
  if (d.do === 'save') { saveNow(); banner('Game saved', `Slot ${settings.slot}`); setPause(false); }
  if (d.do === 'loadtab') { ptab = 'saves'; renderPause(); }
  if (d.do === 'restart') askConfirm(contract ? 'Restart this contract?' : 'Restart this run?', 'Everything on the ground is lost and the fight starts again from the top.', 'Restart', () => { setPause(false); restartRun(); });
  if (d.do === 'fullscreen') toggleFullscreen();
  if (d.do === 'quit') askConfirm('Quit to the title screen?', mode === 'street' ? 'You keep chips you picked up, but leaving now loses gold perks found on this trip.' : 'Your progress is saved first.', 'Quit', quitToTitle);
  if (d.do === 'resetkeys') { settings.keys = {}; saveSettings(settings); setHelp(); renderPause(); }
  if (d.load) { const n = +d.load; askConfirm(`Load slot ${n}?`, mode === 'title' ? 'You can switch back any time.' : 'Anything since your last save in this slot is saved first.', 'Load', () => { if (mode !== 'title') saveNow(); loadSlot(n); }); }
  if (d.newin) { const n = +d.newin, has = !!readSlot(n) || (n === settings.slot && mode !== 'title'); const go = () => { if (mode !== 'title' && n !== settings.slot) saveNow(); settings.slot = n; saveSettings(settings); try { localStorage.removeItem(slotKey(n)); } catch { /* ignore */ } loadSlot(n, true); };
    if (has) askConfirm(`Start a new game in slot ${n}?`, 'This deletes the save in that slot for good.', 'Start over', go); else go(); }
  if (d.wipe) { const n = +d.wipe; askConfirm(`Delete slot ${n}?`, 'This deletes that save for good, including achievements and stats.', 'Delete', () => { try { localStorage.removeItem(slotKey(n)); } catch { /* ignore */ } if (n === settings.slot) loadSlot(n, true); else { setPause(true, 'saves'); } }); }
});
// a confirm prompt for anything that can't be undone
let confirmFn = null;
function askConfirm(title, text, yes, fn) {
  confirmFn = fn; $('ctitle').textContent = title; $('ctext').textContent = text; $('cyes').textContent = yes;
  $('confirm').classList.remove('hidden'); $('cno').focus();
}
function closeConfirm() { $('confirm').classList.add('hidden'); confirmFn = null; (pmOpen ? $('pbody').querySelector('button') : null)?.focus(); }
$('cno').addEventListener('click', closeConfirm);
$('cyes').addEventListener('click', () => { const f = confirmFn; closeConfirm(); f && f(); });
function toggleFullscreen() {
  const el = document.documentElement;
  const p = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.();
  Promise.resolve(p).then(() => setTimeout(() => pmOpen && renderPause(), 200)).catch(() => banner("Full screen isn't allowed here", 'Your browser or this page blocked it. F11 may still work.'));
}
// leave the current fight or place and go back to the title screen
function leaveWorld() {
  if (warp) { warp = null; $('warp').classList.add('hidden'); if (P) { P.g.scale.set(1, 1, 1); P.g.visible = true; } beam.parent?.remove(beam); }
  if (cut) { cut = null; $('cut').classList.remove('show'); $('cut').classList.add('hidden'); }
  if (talk) { talk = null; $('talk').classList.add('hidden'); }
  if (menuOpen) closeMenu();
  if (mode === 'street') { street.leave(); tripPerks.forEach(k => { save.perks = save.perks.filter(x => x !== k); }); tripPerks = []; contract = null; }
  $('boss').classList.add('hidden'); $('clearbox').classList.add('hidden'); $('dead').classList.remove('show');
  walkers.market.hideAll(); walkers.bar.hideAll();
  setScene(hubScene); hubScene.add(P.g); cvs.classList.remove('aim'); P.setArmed(false);
  audio.setRain(false); audio.muffle(false); audio.music('home'); audio.ambience('hub');
}
function quitToTitle() {
  if (mode !== 'title') saveNow();
  setPause(false); leaveWorld();
  mode = 'title'; $('hud').classList.add('hidden'); $('help').classList.add('hidden');
  for (const id of ['stick', 'act', 'aimstick', 'dashbtn', 'parrybtn', 'empbtn', 'healbtn']) $(id).classList.add('hidden');
  titleState(); $('overlay').classList.remove('hidden'); $('start').focus();
}
function loadSlot(n, fresh) {
  settings.slot = n; saveSettings(settings);
  if (mode !== 'title') { setPause(false); leaveWorld(); }
  save = fresh ? DEF() : merge(readSlot(n)); tripPerks = []; contract = null;
  if (fresh) saveNow();
  applyLook(); P.setGun(save.gun); P.setMelee?.(save.wield); pl.hp = save.hp || stats().maxHp;
  if (mode === 'title') { titleState(); setPause(false); banner(fresh ? `New game in slot ${n}` : `Slot ${n} loaded`, ''); }
  else { mode = 'hub'; begin(); banner(fresh ? `New game in slot ${n}` : `Slot ${n} loaded`, 'Welcome home'); }
}
function restartRun() {
  const c = contract; leaveWorld(); mode = 'hub'; contract = c;
  pl.hp = stats().maxHp; enterStreet(); camSnap = true;
}
function titleState() {
  const has = save.wave > 1 || save.chips || save.st.time > 30;
  $('loadtxt').textContent = has ? `Slot ${settings.slot}: level ${levelInfo(save.xp).lv}, wave ${save.wave}, ${save.chips} chips, played ${fmtTime(save.st.time)}` : `Slot ${settings.slot} is ready.`;
  const st = $('start'); st.disabled = false; st.textContent = has ? 'Continue' : 'Start';
  $('newgame').classList.toggle('hidden', !has);
}
// settings that change the page itself
let fpsT = 0, fpsN = 0;
function applySettings() {
  touch = settings.mobile === 'on' ? true : settings.mobile === 'off' ? false : touchDevice;
  document.body.classList.toggle('touch', touch);
  document.documentElement.style.setProperty('--ui', settings.textSize);
  if (mode !== 'title') { setHelp(); $('stick').classList.toggle('hidden', !touch); }
  $('fps').classList.toggle('hidden', !settings.fps);
  market.setRainVisible?.(settings.rain); city?.setRain(settings.rain);
  if (mode === 'market') audio.setRain(settings.rain);
  if (!settings.bubbles) { walkers.market.hideAll(); walkers.bar.hideAll(); }
}

$('pausebtn').addEventListener('click', () => setPause(!pmOpen));
$('bagbtn').addEventListener('click', () => $('invbtn').click());
$('invbtn').addEventListener('click', () => { if (menuOpen === 'inv') closeMenu(); else if (!menuOpen && !talk && !warp && (isSafe() || mode === 'street')) openMenu('inv'); });
$('titleset').addEventListener('click', () => setPause(true, 'audio'));
$('titleload').addEventListener('click', () => setPause(true, 'saves'));
$('titlehelp').addEventListener('click', () => setPause(true, 'help'));
$('titlecred').addEventListener('click', () => setPause(true, 'credits'));
// what's new on the title screen: the latest patch notes entry
{ const n = PATCH_NOTES[0]; $('whatsnew').innerHTML = `<div class="wnh"><b>What's new</b><span>${esc(n.title)} · ${esc(n.date)}</span></div><ul>${n.items.slice(0, 4).map(i => `<li>${esc(i)}</li>`).join('')}</ul><button id="titlenotes" type="button">All patch notes</button>`;
  $('titlenotes').addEventListener('click', () => setPause(true, 'notes')); }
function switchGun(i, step) {
  const owned = [...GUNS.filter(g => save.guns.includes(g.id)).map(g => ({ g })), ...MELEE.filter(m => save.melee.includes(m.id) && P.hasBlade?.(m.id)).map(m => ({ m }))];
  const cur = owned.findIndex(x => save.wield ? x.m?.id === save.wield : x.g?.id === save.gun);
  const pick = i == null ? owned[(cur + 1) % owned.length] : step ? owned[(cur + i + owned.length) % owned.length] : owned[i];
  if (!pick || pick === owned[cur]) return;
  if (pick.m) { save.wield = pick.m.id; save.meleeSel = pick.m.id; P.setMelee(pick.m.id); banner(pick.m.name, 'Left click to attack'); }
  else { save.wield = null; save.gun = pick.g.id; pl.fireCd = 0.15; P.setMelee(null); P.setGun(pick.g.id); banner(pick.g.name, ''); }
  hud();
}
// melee: left click with a melee weapon in hand, or E for a quick strike with her carried one while a gun is out
let meleeT = 0, meleeHit = null, comboI = -1, comboT = 0, comboQueued = false;
function meleeSwing(quick) {
  const W = meleeOf(quick ? save.meleeSel : save.wield); if (!W || mode !== 'street' || pl.stun > 0 || cut || menuOpen || talk) return false;
  if (meleeT > 0) { if (!quick && meleeT < 0.35) comboQueued = true; return true; }
  comboI = !quick && comboT > 0 ? (comboI + 1) % W.combo.length : 0;
  const mm = save.mods[W.id] || { dmg: 0, rate: 0 }, ts = W.ts * (1 + 0.05 * modEff(mm.rate));
  const clip = quick ? W.quick : W.combo[comboI], hf = (quick ? W.qhit : W.hit[comboI]) / 30 / ts;
  let dur = P.meleeAttack?.(W.id, clip, ts, quick) || 0;
  if (!dur) { dur = 0.45; P.melee?.(); } // no moveset loaded: a quick spin slash
  meleeT = dur; meleeHit = { t: Math.min(hf, dur * 0.6), W, fin: !quick && comboI === W.combo.length - 1 };
  if (has('parry')) parryT = 0.2;
  if (W.heavy) { sweepT = dur * 0.85; sweepW = W; } // the bat and the Riff swing long and wide, so the whole swing turns shots and blows aside
  audio.sfx('swish'); return true;
}
function meleeTick(dt) {
  if (meleeHit) { meleeHit.t -= dt; if (meleeHit.t <= 0) { const { W, fin } = meleeHit; meleeHit = null; const S = stats();
    const mm = save.mods[W.id] || { dmg: 0, rate: 0 }; const n = street.melee(pl.x, pl.z, pl.face, W.dmg * S.core * (1 + 0.08 * modEff(mm.dmg)) * (fin ? 1.5 : 1), { reach: W.reach * (fin ? 1.15 : 1), arc: W.arc, bleed: W.bleed, dismantle: W.dismantle, knock: (W.knock || 1) * (fin ? 1.4 : 1), color: W.id === 'sword' ? 0xff5cf0 : W.id === 'bottle' ? 0x8cffb0 : W.id === 'riff' ? 0x9a7aff : 0xffd0a0 });
    if (n) { shakeAmt = Math.max(shakeAmt, fin ? 0.45 : 0.25); hitStop = fin ? 0.08 : 0.04; } } }
  if (meleeT > 0) { meleeT -= dt; if (meleeT <= 0) { meleeT = 0; comboT = 0.45; if (comboQueued) { comboQueued = false; meleeSwing(false); } } }
  else if (comboT > 0) comboT -= dt;
}
$('gunchip').addEventListener('click', () => { if (mode === 'street') switchGun(null); });
// Rage: a free ultimate. Every kill fills 5%. At 100% the bar shakes red, and Q slows time while RAGE
// flashes across the screen with Nyx on the left, then every enemy alive goes up in a red blast and time snaps back
const RAGE_DUR = 2.6, RAGE_BLAST = 2.0; // a short cutscene: her eyes ignite, she screams, she slams in, then the blast
let rage = 0, rageT = 0, rageBlown = true, rageShown = '';
function gainRage(n = 0.05) {
  if (rageT > 0 || mode !== 'street') return;
  if (endlessRun) n = 0.01; // endless: rage fills five times slower, so it can't carry a high score
  const was = rage; rage = Math.min(1, rage + n);
  if (rage >= 1 && was < 1) { audio.sfx('empReady'); popText('Rage ready', pl.x, pl.z, 'big'); }
}
function useRage() {
  if (mode !== 'street' || rage < 1 || rageT > 0 || cut || paused || menuOpen || talk || warp || fading) return false;
  rage = 0; rageT = RAGE_DUR; rageBlown = false; save.st.rage = (save.st.rage || 0) + 1;
  const o = $('rageover'); o.classList.remove('hidden', 'go', 'blast'); void o.offsetWidth; o.classList.add('go'); document.body.classList.add('raging');
  rageFxStart(); audio.sfx('rage'); shakeAmt = Math.max(shakeAmt, 0.3);
  return true;
}
function rageTick(rdt) { // runs on real time; returns how fast the game clock should run
  if (rageT <= 0) return 1;
  rageT -= rdt;
  if (!rageBlown && (mode !== 'street' || RAGE_DUR - rageT >= RAGE_BLAST)) {
    rageBlown = true; $('rageover').classList.add('blast'); document.body.classList.remove('raging');
    if (mode === 'street') { const n = street.rage(pl.x, pl.z); shakeAmt = Math.max(shakeAmt, 0.9); hitStop = 0.05; if (n) popText(`RAGE · ${n} destroyed`, pl.x, pl.z, 'big'); }
    const v = new THREE.Vector3(pl.x, 1, pl.z).project(camera); RFX.bx = (v.x + 1) / 2 * innerWidth; RFX.by = (1 - v.y) / 2 * innerHeight;
  }
  rageFxDraw(RAGE_DUR - Math.max(0, rageT), rdt);
  if (rageT <= 0) { rageT = 0; const o = $('rageover'); o.classList.add('hidden'); o.classList.remove('go', 'blast'); document.body.classList.remove('raging'); }
  return rageBlown ? 1 : 0.12;
}
// the canvas half of the rage effect: speed lines rushing at Nyx, cracks splitting the screen, embers, and the shockwave
const RFX = { embers: [], lines: [], cracks: [], bx: 0, by: 0 };
function rageFxStart() {
  const cv = $('ragecv'), w = cv.width = innerWidth, h = cv.height = innerHeight, fx = w * 0.18, fy = h * 0.5, R = Math.hypot(w, h);
  RFX.fx = fx; RFX.fy = fy;
  RFX.lines = Array.from({ length: touch ? 46 : 80 }, () => ({ a: Math.random() * Math.PI * 2, r0: R * (0.28 + Math.random() * 0.25), len: R * (0.15 + Math.random() * 0.35), w: 1 + Math.random() * 4, ph: Math.random() * 6 }));
  RFX.embers = Array.from({ length: touch ? 70 : 140 }, () => ({ x: Math.random() * w, y: h * (0.4 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 60, vy: -(80 + Math.random() * 260), s: 1 + Math.random() * 3.5, l: Math.random() }));
  RFX.cracks = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + (Math.random() - 0.5) * 0.4, cx0 = w * 0.5, cy0 = h * 0.5, pts = [[cx0, cy0]]; let x = cx0, y = cy0, aa = a;
    for (let k = 0; k < 9; k++) { aa += (Math.random() - 0.5) * 0.7; const st = R * (0.04 + Math.random() * 0.05); x += Math.cos(aa) * st; y += Math.sin(aa) * st; pts.push([x, y]); } return { pts, d: Math.random() * 0.08 }; });
}
function rageFxDraw(t, dt) {
  const cv = $('ragecv'), c = cv.getContext('2d'), w = cv.width, h = cv.height; c.clearRect(0, 0, w, h);
  const B = RAGE_BLAST, into = Math.min(1, Math.max(0, (t - 0.55) / 0.15)), out = t < B ? 1 : Math.max(0, 1 - (t - B) / 0.5);
  RFX.fx = t < 1.2 ? w * 0.5 : w * 0.18; RFX.fy = h * 0.5;
  c.save(); c.globalCompositeOperation = 'lighter';
  // speed lines rushing in toward her
  c.lineCap = 'round';
  for (const L of RFX.lines) { const f = (Math.sin(t * 40 + L.ph) + 1) / 2; if (f < 0.25) continue; const r1 = L.r0 * (1 - into * 0.25), r2 = r1 + L.len;
    c.strokeStyle = `rgba(255,${120 + f * 100 | 0},${110 + f * 80 | 0},${0.5 * f * into * out})`; c.lineWidth = L.w;
    c.beginPath(); c.moveTo(RFX.fx + Math.cos(L.a) * r1, RFX.fy + Math.sin(L.a) * r1); c.lineTo(RFX.fx + Math.cos(L.a) * r2, RFX.fy + Math.sin(L.a) * r2); c.stroke(); }
  // cracks that split out from her chest
  for (const K of RFX.cracks) { const g = Math.max(0, Math.min(1, (t - 0.62 - K.d) / 0.25)); if (g <= 0) continue; const n = Math.max(2, Math.floor(K.pts.length * g));
    for (const [lw, col] of [[9, `rgba(255,30,40,${0.35 * out})`], [3, `rgba(255,235,225,${0.95 * out})`]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); K.pts.slice(0, n).forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } }
  // embers drifting up
  for (const E of RFX.embers) { E.x += E.vx * dt; E.y += E.vy * dt; E.l += dt * 0.8; if (E.y < -10) { E.y = h + 10; E.x = Math.random() * w; }
    const a = (0.5 + 0.5 * Math.sin(E.l * 12)) * Math.min(1, t / 0.3) * out; c.fillStyle = `rgba(255,${90 + E.s * 30 | 0},40,${a})`; c.fillRect(E.x, E.y, E.s, E.s * 2.2); }
  // the blast: two shockwave rings from Nyx and a burst of red light
  if (t >= B) { const k = Math.min(1, (t - B) / 0.5), R = Math.hypot(w, h);
    for (const [d, col, lw] of [[0, '255,50,50', 46], [0.06, '255,240,230', 12], [0.12, '255,120,60', 22]]) { const kk = Math.max(0, Math.min(1, (t - B - d) / 0.45)); if (kk <= 0) continue;
      c.strokeStyle = `rgba(${col},${(1 - kk) * 0.9})`; c.lineWidth = lw * (1 - kk) + 2; c.beginPath(); c.arc(RFX.bx, RFX.by, kk * R * 0.9, 0, 7); c.stroke(); }
    const gr = c.createRadialGradient(RFX.bx, RFX.by, 0, RFX.bx, RFX.by, R * 0.6); gr.addColorStop(0, `rgba(255,80,60,${0.7 * (1 - k)})`); gr.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
  c.restore();
}
function rageHud() {
  const show = mode === 'street', st = show ? `${Math.round(rage * 100)}|${touch}|${key('emp')}` : '';
  if (st === rageShown) return; rageShown = st;
  $('rage').classList.toggle('hidden', !show); if (!show) return;
  $('ragefill').style.width = (rage * 100) + '%'; $('rage').classList.toggle('full', rage >= 1);
  $('rageq').textContent = touch ? 'Tap' : `Press ${keyName(key('emp'))}`;
}
function useEmp() {
  const E = stats().emp; if (!E || empCd > 0 || cut || paused || menuOpen) return;
  empCd = E.cd; const n = street.emp(pl.x, pl.z, E); save.st.emp += n; P.shoot();
  if (n) popText(`EMP · ${n} stunned`, pl.x, pl.z, 'big');
}
// stim kits: carried, up to STIM_MAX; each one heals STIM_HEAL
const STIM_MAX = 5, STIM_HEAL = 40;
let stimCd = 0;
function useStim() {
  if (mode !== 'street' || cut || paused || menuOpen || stimCd > 0) return;
  const max = stats().maxHp;
  if (!(save.stims > 0)) { audio.sfx('empty'); popText('No stim kits', pl.x, pl.z); stimCd = 0.4; return; }
  if (pl.hp >= max) { audio.sfx('empty'); popText('Health is full', pl.x, pl.z); stimCd = 0.4; return; }
  const got = Math.min(STIM_HEAL, max - pl.hp);
  pl.hp += got; save.stims--; save.st.stims = (save.st.stims || 0) + 1; stimCd = 0.6;
  audio.sfx('stim'); P.stim?.(); street.stimFx(pl.x, pl.z);
  popText(`+${got} health`, pl.x, pl.z, 'big heal'); hud();
}
$('stimchip').addEventListener('click', () => useStim());
$('healbtn').addEventListener('pointerdown', e => { e.preventDefault(); useStim(); });
$('empchip').addEventListener('click', () => useEmp());
$('empbtn').addEventListener('pointerdown', () => useEmp());
function tryParry() {
  if (!has('parry') || parryCd > 0 || pl.stun > 0) return;
  // an enemy in arm's reach gets a heavy melee strike; shots are still parried either way
  const near = street.enemyList().some(e => Math.hypot(e.x - pl.x, e.z - pl.z) < (e.kind === 'boss' ? 3.4 : e.kind === 'brute' ? 2.4 : 1.9));
  if (near) {
    const S = stats(), n = street.melee(pl.x, pl.z, pl.face, 9 * S.dmg);
    pl.kbx += Math.sin(pl.face) * 6; pl.kbz += Math.cos(pl.face) * 6; P.melee?.();
    if (n) { shakeAmt = Math.max(shakeAmt, 0.3); hitStop = 0.06; }
    parryT = 0.2; parryCd = n ? 0.55 : 0; return; // a whiff costs nothing
  }
  parryT = 0.2; parryCd = 0; parryWin = true; P.shoot(); // the cooldown only starts if a shot is actually parried
  $('parryfx').classList.remove('on'); void $('parryfx').offsetWidth; $('parryfx').classList.add('on');
}
function showClearBox(n) {
  $('cleartitle').textContent = endlessRun ? `Wave ${n} survived · best ${save.endless.best}` : `Wave ${n} cleared`;
  $('clearsub').textContent = endlessRun ? `Next swarm in a few seconds. Going home ends the run.` : `Press ${keyName(key('home'))} to go home.`;
  $('clearbox').classList.remove('hidden');
}
$('homebtn').addEventListener('click', () => { if (mode === 'street') goHome(); });

// ---------- quests and influence ----------
const qState = id => save.quests[id] || null;
function questFor(npc) { // the first job of theirs not finished yet
  return QUESTS.filter(q => q.npc === npc).find(q => qState(q.id)?.state !== 'done') || null;
}
function questTick(type, kind, value) {
  let changed = false;
  for (const q of QUESTS) {
    const st = qState(q.id); if (!st || st.state !== 'active' || q.type !== type) continue;
    if (q.type === 'kill' && q.kind !== kind) continue;
    st.n = type === 'streak' ? Math.max(st.n, value) : st.n + 1;
    if (st.n >= q.goal) { st.n = q.goal; st.state = 'ready'; banner('Job done: ' + q.name, `Go see ${NPCS[q.npc].name} at The Last Call for your pay`); }
    changed = true;
  }
  if (changed) { hud(); saveNow(); }
}
const GREET = {
  rook: '"Back again? Pull up a stool."', juno: '"Nyx. Talk fast, I\'m busy."', dex: '"My favourite supplier! What\'s up?"', ferro: '"The girl with the good scrap. What can I do for you?"',
};
function whoOf(npc) { const N = NPCS[npc]; return { name: N.name, color: N.color }; }
function talkTo(npc, again) {
  if ((npc === 'dex' || npc === 'juno') && !save.tut.contracts) { save.tut.contracts = true; save.tut.market = true; saveNow(); setTimeout(() => banner('Contracts unlocked', 'Take jobs from the Contracts tab on your computer'), 400); }
  if (npc === 'dex' && allDone('dex') && !save.guild.invited) return guildInvite(); // he's been waiting to ask her
  const N = NPCS[npc], who = whoOf(npc), back = () => talkTo(npc, true);
  const met = save.talked['hi_' + npc]; save.talked['hi_' + npc] = true;
  const text = again ? `${N.name}: "Anything else?"` : met ? `${N.name}: ${GREET[npc] || '"Hey."'}` : N.hello;
  const ch = [];
  const fac = N.faction && FACTIONS.find(f => f.id === N.faction), joined = fac && facState(fac.id).joined;
  if (fac) ch.push({ t: `Sell scrap (${save.scrap} on you, ${scrapPrice()} chips each)`, fn: () => openMenu('ferro') });
  if (fac && !joined) ch.push({ t: `Tell me about ${fac.name}`, fn: () => pitchFaction(npc, fac) });
  if (npc === 'dex' && save.guild.member) ch.unshift({ t: 'Got any Net Guild work?', fn: () => { talk = null; $('talk').classList.add('hidden'); refillOps(); openMenu('ops'); } });
  if (npc === 'dex' && GUILD_JOBS.every(j => save.guild.done.includes(j)) && !save.guild.member) ch.push({ t: "I finished your three jobs. I'm ready to join the Net Guild.", fn: () => joinGuild() });
  const q = questFor(npc), st = q && qState(q.id);
  if (q && (!q.faction || joined)) {
    if (st?.state === 'ready') ch.push({ t: `I finished "${q.name}"`, fn: () => payQuest(npc, q) });
    else if (st?.state === 'active' && q.type === 'give') ch.push({ t: save.scrap >= q.goal ? `Hand over ${q.goal} scrap` : `About "${q.name}" (${save.scrap}/${q.goal} scrap)`, fn: () => {
      if (save.scrap < q.goal) return say([`${N.name}: "${q.desc}. You've got ${save.scrap} on you. Come back with ${q.goal}."`], back, who);
      save.scrap -= q.goal; st.state = 'ready'; payQuest(npc, q); } });
    else if (st?.state === 'active') ch.push({ t: `How is "${q.name}" going?`, fn: () => say([`${N.name}: "${q.desc}. You're at ${st.n} of ${q.goal}."`], back, who) });
    else ch.push({ t: 'Got any work for me?', fn: () => offerJob(npc, q) });
  } else if (!q && !fac) ch.push({ t: 'Got any work for me?', fn: () => say([`${N.name}: "That's everything I've got for now. You've earned your name around here."`], back, who) });
  if (CHATS[npc] && !save.talked[npc]) ch.push({ t: 'Got a minute to talk?', fn: () => chat(npc, CHATS[npc], who, back) });
  if (RUMOURS[npc]) ch.push({ t: "What's the word on the street?", fn: () => { const r = RUMOURS[npc]; say([`${N.name}: ${r[Math.floor(Math.random() * r.length)]}`], back, who); } });
  ch.push({ t: 'See you later.', fn: null });
  ask(who, text, ch);
}
function offerJob(npc, q) {
  const N = NPCS[npc], who = whoOf(npc), lock = (q.needInf || 0) > save.inf;
  const pay = [q.inf ? `${q.inf} influence` : '', `${q.chips} chips`, q.rep ? `${q.rep} reputation with ${FACTIONS.find(f => f.id === q.faction).name}` : ''].filter(Boolean).join(', ');
  ask(who, `${N.name}: "${q.name}. ${q.desc}. Pays ${pay}."`, [
    { t: lock ? `I'm in (needs ${q.needInf} influence)` : "I'm in.", off: lock, fn: () => { save.quests[q.id] = { state: 'active', n: 0 }; saveNow(); hud(); banner('New job', q.desc); audio.sfx('buy'); } },
    { t: 'Not right now.', fn: () => talkTo(npc, true) },
  ]);
}
function payQuest(npc, q) {
  const N = NPCS[npc], st = qState(q.id); st.state = 'done';
  save.inf += q.inf || 0; save.chips += q.chips; if (q.rep) addRep(q.faction, q.rep);
  saveNow(); hud(); audio.sfx('buy');
  banner(`Job done: ${q.name}`, [q.inf ? `+${q.inf} influence` : '', `+${q.chips} chips`, q.rep ? `+${q.rep} reputation` : ''].filter(Boolean).join(' · '));
  const next = questFor(npc);
  const invite = npc === 'dex' && allDone('dex') && !save.guild.invited;
  say([`${N.name}: "${q.name}, done. Here's your cut."`, invite ? `${N.name}: "Actually... sit down a second. I want to talk to you about something."` : next ? `${N.name}: "Come back when you want the next one."` : `${N.name}: "That's all the work I have. For now."`], () => invite ? guildInvite() : talkTo(npc, true), whoOf(npc));
}
// a one-off chat with answers; the reward only comes the first time
function chat(key, C, who, back) {
  const first = !save.talked[key];
  ask(who, C.ask, C.a.map(a => ({
    t: a.t + (first && a.chips ? ` (${-a.chips} chips)` : ''), off: first && a.chips && save.chips < -a.chips,
    fn: () => {
      if (first) {
        save.talked[key] = true;
        if (a.chips) save.chips += a.chips;
        if (a.inf) { save.inf += a.inf; banner(`+${a.inf} influence`, `${who.name} will remember that`); }
        if (a.rep) addRep('rust', a.rep);
        saveNow(); hud();
      }
      say([`${who.name}: ${a.r.startsWith('"') ? a.r : a.r}`], back, who);
    },
  })));
}
function pitchFaction(npc, fac) {
  const N = NPCS[npc], who = whoOf(npc);
  ask(who, `${N.name}: "${fac.name}. ${fac.desc} Join us and I pay you more for scrap, and the Choir gives you work. The higher you climb, the more it looks after you."`, [
    { t: 'Count me in.', fn: () => { facState(fac.id).joined = true; saveNow(); hud(); audio.sfx('level'); banner(`Joined ${fac.name}`, `Rank: ${fac.ranks[0].name}. ${fac.ranks[0].perk}`);
      say([`${N.name}: "Welcome to the Choir, kid. You don't have to sing. Most of us can't."`, `${N.name}: "Bring me scrap, do my jobs, and you'll climb the ranks."`], () => talkTo(npc, true), who); } },
    { t: 'What are the ranks?', fn: () => say(fac.ranks.map((r, i) => `${r.name}${i ? ` (${r.rep} reputation)` : ''}: ${r.perk}`), () => pitchFaction(npc, fac), who) },
    { t: 'Not yet.', fn: () => talkTo(npc, true) },
  ]);
}
function talkToWalker(w) {
  const p = w.p, who = { name: p.name, color: '#' + new THREE.Color(p.look.accent).getHexString() };
  w.stopT = 12;
  const back = () => { w.stopT = 1.5; };
  if (save.talked[p.id]) return say([`${p.name}: "${p.lines[Math.floor(Math.random() * p.lines.length)]}"`], back, who);
  chat(p.id, p.talk, who, back);
}
let qOffer = null;

function setHelp() {
  const K = a => `<b>${esc(keyName(key(a)))}</b>`, mv = ['up', 'left', 'down', 'right'].map(a => esc(keyName(key(a)))).join('');
  const tail = ` · ${K('inv')} inventory · <b>Esc</b> menu`;
  $('help').innerHTML = mode === 'street'
    ? `<b>${mv}</b> move · <b>Mouse</b> aim · <b>Click</b> shoot · ${K('dash')} dash · <b>Wheel</b> or <b>1-5</b> switch gun` + (has('emp') ? ` · ${K('emp')} EMP` : '') + ` · ${K('heal')} stim` + (has('parry') ? ` · ${K('use')} parry, or melee up close` : '') + (contract ? '' : ` · ${K('next')} next wave early · ${K('home')} home after a wave`) + tail
    : mode === 'hub' ? `<b>${mv}</b> move · ${K('use')} use · Desk, mirror, nightstand, bed · Arcade machine: pick a stage and fight · Cyan door: market` + tail
    : `<b>${mv}</b> move · ${K('use')} use shops, doors and talk to people · <b>1-6</b> pick an answer` + tail;
  $('help').classList.toggle('hidden', touch);
  $('aimstick').classList.toggle('hidden', !touch || mode !== 'street');
  $('dashbtn').classList.toggle('hidden', !touch || (mode !== 'street' && mode !== 'market'));
  $('parrybtn').classList.toggle('hidden', !touch || mode !== 'street' || !has('parry'));
  $('empbtn').classList.toggle('hidden', !touch || mode !== 'street' || !has('emp'));
  $('healbtn').classList.toggle('hidden', !touch || mode !== 'street');
  $('act').classList.toggle('hidden', !touch || mode === 'street');
  $('bagbtn').classList.toggle('hidden', !touch || mode === 'title');
}

function begin() {
  $('overlay').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('stick').classList.toggle('hidden', !touch); $('act').classList.toggle('hidden', !touch);
  mode = 'hub'; setScene(hubScene); audio.ambience('hub');
  pl.x = 0.3; pl.z = 0.3; pl.face = Math.PI; camSnap = true;
  setHelp(); hud(); cvs.tabIndex = 0; cvs.focus();
  if (!save.met) {
    save.met = true; saveNow();
    setTimeout(() => mode === 'hub' && !fading && say(['Home. The one place in this city where nothing is trying to kill me.',
      'Computer for upgrades. Mirror for a new look. Snacks in the nightstand. Bed to rest and save.',
      'The arcade machine by the door: pick a stage and it pulls me into the fight. Chips from the drones pay for everything.']), 400);
  }
}
function startGame() { audio.init(); audio.setVolumes(); audio.music('home'); begin(); }
$('start').addEventListener('click', startGame);
$('newgame').addEventListener('click', () => setPause(true, 'saves'));

// ---------- arrows at the screen edge for enemies out of view ----------
const arrowEls = [], av = new THREE.Vector3();
// ---------- the first-night tutorial ----------
const ITEM_DESC = {
  desk: 'Computer: buy upgrades with chips, check achievements and factions, and take contracts.',
  mirror: 'Mirror: change your outfit, for free.',
  food: 'Nightstand: eat a snack for a bonus on your next trip out.',
  bed: 'Bed: rest to restore your health and save the game.',
  door: 'Arcade machine: pick a stage and it warps you into the fight.',
  market: 'Front door: walk down to the night market, with shops and the Last Call bar.',
  window: 'Window: look out over the city.',
};
const contractsTip = () => save.tut.stage === 'done' ? 'Visit the Last Call and speak to Dex or Juno to access the contracts.' : 'Finish your first night at the arcade machine first.';
const tutorialOn = () => mode === 'street' && street.tutorial();
let toastT = 0;
function toast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); toastT = 5; }
function controlsCard() {
  if (warp || fading) return setTimeout(controlsCard, 300); // wait until the warp has finished
  if (mode !== 'street') return;
  const K = k => keyName(key(k));
  const lines = touch ? [
    { who: 'nyx', text: 'Left stick to move. Right stick to aim, and push it further to shoot.' },
    { who: 'nyx', text: 'Tap DASH to dodge through shots. Tap a stim to heal, and when the rage bar fills, tap it.' },
    { who: 'nyx', text: 'Six drones. Clear them out and the night is mine. Tap to start.' },
  ] : [
    { who: 'nyx', text: `Move with ${K('up')}${K('left')}${K('down')}${K('right')}. Aim with the mouse and left click to shoot.` },
    { who: 'nyx', text: `${K('dash')} or right click to dash through shots. ${K('heal')} uses a stim kit. Wheel or 1-5 switches guns.` },
    { who: 'nyx', text: `Kills fill the rage bar under my health. When it shakes, ${K('emp')} lets it all out.` },
    { who: 'nyx', text: 'Six drones. Clear them out and the night is mine. Click to start.' },
  ];
  cutscene('story', 1, () => street.startTutorial(), { id: 'tutorial', title: 'First night · How to fight', full: PLAYER_NAME, lines, pic: '' });
}
function tutWaypoint() {
  const T = save.tut;
  if (mode === 'hub' && T.stage !== 'done') { const s = STATIONS.find(x => x.id === 'door'); return { title: 'Tutorial', text: 'Play the arcade machine: +100 chips', wp: { x: s.at[0], z: s.at[1], label: 'Arcade · +100 chips', y: 2.4 } }; }
  if (T.stage === 'done' && !T.contracts) {
    if (mode === 'hub') { const s = STATIONS.find(x => x.id === 'market'); return { title: 'Next', text: 'Explore the night market', wp: { x: s.at[0], z: s.at[1], label: 'Night market' } }; }
    if (mode === 'market') { const s = market.stations.find(x => x.id === 'bar'); return { title: 'Next', text: 'Find Dex or Juno in the Last Call', wp: s ? { x: s.at[0], z: s.at[1], label: 'The Last Call' } : null }; }
    if (mode === 'bar') { const s = barPlace.stations.find(x => x.id === 'npc:dex'); return { title: 'Next', text: 'Talk to Dex or Juno to unlock contracts', wp: s ? { x: s.at[0], z: s.at[1], label: 'Dex' } : null }; }
  }
  return null;
}
// the objective box at the top centre, and a waypoint marker for where to go next
let objKey = '', objFlashT = 0; const wv = new THREE.Vector3();
function questHud() {
  let title = '', text = '', wp = null;
  if (mode === 'street' && !cut && !warp) {
    const M = street.mission();
    if (M) { title = contract?.op ? 'Net Guild op' : contract?.guild ? 'Guild job' : 'Contract'; text = M.status(); wp = M.waypoint?.({ x: pl.x, z: pl.z }, street.home, street.enemyList()) || null; }
    else if (tutorialOn()) { title = 'Tutorial'; text = 'Clear the wave: shoot every drone'; }
  } else if (isSafe() && !menuOpen && !talk && !cut && !warp) { const q = tutWaypoint(); if (q) { title = q.title; text = q.text; wp = q.wp; } }
  const ob = $('objective');
  if (!text) { ob.classList.add('hidden'); objKey = ''; }
  else {
    ob.classList.remove('hidden'); $('objtitle').textContent = title; if ($('objtext').textContent !== text) $('objtext').textContent = text;
    const key = title + text.replace(/\d+%?|\d+s/g, '#');
    if (objKey && key !== objKey) { ob.classList.remove('flash'); void ob.offsetWidth; ob.classList.add('flash'); audio.sfx('click'); }
    objKey = key;
  }
  const el = $('wpt');
  if (!wp) { el.classList.add('hidden'); return; }
  const r = cvs.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, m = 46;
  wv.set(wp.x, wp.y ?? 2.2, wp.z).project(camera);
  let x = wv.x, y = wv.y; const behind = wv.z > 1; if (behind) { x = -x; y = -y; }
  const on = !behind && Math.abs(x) < 0.92 && Math.abs(y) < 0.86;
  let px = cx + x * cx, py = cy - y * cy;
  if (!on) { const dx = x * cx, dy = -y * cy, k = Math.min((cx - m) / Math.max(1e-6, Math.abs(dx)), (cy - m) / Math.max(1e-6, Math.abs(dy))); px = cx + dx * k; py = cy + dy * k; el.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); }
  el.classList.remove('hidden'); el.classList.toggle('edge', !on);
  el.style.transform = `translate(${px}px,${py}px) translate(-50%,-100%)`;
  $('wptlabel').textContent = wp.label; $('wptdist').textContent = Math.round(Math.hypot(wp.x - pl.x, wp.z - pl.z)) + ' m';
}
function arrows() {
  const list = mode === 'street' && !cut ? street.enemyList() : [];
  { const M = mode === 'street' && !cut ? street.mission() : null; if (M?.type === 'escort' && M.core) list.unshift({ x: M.core.x, z: M.core.z, kind: M.core.hitT > 0 ? 'courier hurt' : 'courier' }); } // the courier bot gets its own arrow
  const r = cvs.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, m = 28;
  let n = 0;
  for (const e of list) {
    av.set(e.x, 1, e.z).project(camera);
    let x = av.x, y = av.y; const behind = av.z > 1;
    if (behind) { x = -x; y = -y; }
    if (!behind && Math.abs(x) < 1 && Math.abs(y) < 1) continue;
    const dx = x * cx, dy = -y * cy, k = Math.min((cx - m) / Math.max(1e-6, Math.abs(dx)), (cy - m) / Math.max(1e-6, Math.abs(dy)));
    const ang = Math.atan2(dy, dx), px = cx + dx * k, py = cy + dy * k;
    let el = arrowEls[n];
    if (!el) { el = document.createElement('div'); el.className = 'arrow'; $('arrows').appendChild(el); arrowEls.push(el); }
    el.style.display = 'block'; el.className = 'arrow ' + e.kind;
    el.style.transform = `translate(${Math.max(m, Math.min(r.width - m, px))}px,${Math.max(m, Math.min(r.height - m, py))}px) rotate(${ang}rad)`;
    if (++n >= 24) break;
  }
  for (let i = n; i < arrowEls.length; i++) arrowEls[i].style.display = 'none';
}

// ---------- loop ----------
const clock = new THREE.Clock();
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.15), hit = new THREE.Vector3();
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tv = new THREE.Vector3(), tl = new THREE.Vector3(), muz = new THREE.Vector3();
const TEXT_SPEED = { slow: 24, normal: 50, fast: 110, instant: 1e4 };
let cityTick = 0, camSnap = true, stepAcc = 0, thunderT = 12, achT = 1, hitStop = 0;

// ability cooldowns on the HUD and the touch buttons: a radial sweep with the seconds left, and a flash when ready again
const cdWas = {};
function cdShow(ids, left, total) {
  const on = left > 0.02, p = on ? Math.min(1, left / total) : 0, txt = on ? (left >= 1 ? Math.ceil(left) + 's' : left.toFixed(1)) : '';
  for (const id of ids) { const el = $(id); if (!el) continue; const ov = el.querySelector('.cdov'); el.classList.toggle('cooling', on); if (ov) { ov.style.setProperty('--p', p); ov.textContent = txt; }
    if (cdWas[id] && !on) { el.classList.remove('ready-flash'); void el.offsetWidth; el.classList.add('ready-flash'); } cdWas[id] = on; }
}
function abilHud() {
  const show = mode === 'street' && !cut && !menuOpen; $('abilbar').classList.toggle('hidden', !show); if (!show) return;
  const S = stats();
  $('ab_parry').style.display = has('parry') ? '' : 'none'; $('ab_emp').style.display = S.emp ? '' : 'none';
  $('abk_dash').textContent = keyName(key('dash')); $('abk_parry').textContent = keyName(key('use')); $('abk_emp').textContent = keyName(key('emp'));
  cdShow(['ab_dash', 'dashbtn'], pl.dashCd, S.dashCd || 0.9);
  cdShow(['ab_parry', 'parrybtn'], parryCd, 0.7);
  if (S.emp) cdShow(['ab_emp', 'empbtn'], empCd, S.emp.cd);
}
let loadTick = 0;
function frame() {
  let dt = Math.min(clock.getDelta(), 0.05); const t = clock.elapsedTime;
  const rdt = dt; // real time, before slow motion
  if (hitStop > 0) { hitStop -= dt; dt *= 0.15; } // a tiny freeze sells a heavy hit
  const active = (isSafe() || mode === 'street') && !menuOpen && !talk && !fading && !cut && !paused && !warp;
  fpsN++; fpsT += dt; if (fpsT >= 0.5) { if (settings.fps) $('fps').textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; }
  if (paused) { composer.render(0); requestAnimationFrame(frame); return; }
  dt *= rageTick(rdt); rageHud();
  if (mode !== 'title') save.st.time += dt;
  parryT = Math.max(0, parryT - dt); if (parryT <= 0) parryWin = false; parryCd = Math.max(0, parryCd - dt); sweepT = mode === 'street' ? Math.max(0, sweepT - dt) : 0;
  if (empCd > 0 && mode === 'street' && !cut && menuOpen !== 'inv') { empCd -= dt; if (empCd <= 0) audio.sfx('empReady'); }
  if (stimCd > 0) stimCd -= dt;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  achT -= dt; if (achT <= 0 && mode !== 'title') { achT = 0.5; achCheck(); }
  const S = stats();

  // movement input
  let ix = 0, iz = 0;
  if (active) {
    if (keys.has(key('up')) || keys.has('arrowup')) iz -= 1;
    if (keys.has(key('down')) || keys.has('arrowdown')) iz += 1;
    if (keys.has(key('left')) || keys.has('arrowleft')) ix -= 1;
    if (keys.has(key('right')) || keys.has('arrowright')) ix += 1;
    ix += moveStick.x; iz += moveStick.y;
  }
  let len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; len = 1; }
  const speed = isSafe() ? PLACES[mode].speed : S.speed;
  let vx = ix * speed, vz = iz * speed;
  pl.dashCd = Math.max(0, pl.dashCd - dt); pl.inv = Math.max(0, pl.inv - dt);
  if (mode === 'street' && !cut && !warp && !loading.on) {
    pl.stunImm = Math.max(0, pl.stunImm - dt);
    if (pl.stun > 0) { pl.stun = Math.max(0, pl.stun - dt); vx = vz = 0; }
    if (pl.bleed > 0) { const k = Math.min(dt, pl.bleed); pl.bleed -= dt; pl.hp -= S.maxHp * 0.03 * k; secondWind(); if (pl.hp <= 0) { pl.bleed = 0; die(); } else if (Math.random() < dt * 3) hud(); }
  } else if (mode !== 'street') { pl.bleed = pl.stun = pl.stunImm = 0; }
  statusHud(); statusFx(dt, t); if (mode === 'street') meleeTick(dt); else { meleeT = 0; meleeHit = null; }
  if (meleeT > 0) { vx *= 0.45; vz *= 0.45; }
  abilHud();
  if (pl.dashT > 0) { pl.dashT -= dt; vx = pl.dx * 15; vz = pl.dz * 15; }
  vx += pl.kbx; vz += pl.kbz; pl.kbx *= Math.exp(-dt * 10); pl.kbz *= Math.exp(-dt * 10);
  pl.vx += (vx - pl.vx) * Math.min(1, dt * 16); pl.vz += (vz - pl.vz) * Math.min(1, dt * 16);
  if (isSafe() || mode === 'street') {
    const place = isSafe() ? PLACES[mode] : street, boxes = place.boxes, bounds = place.bounds;
    [pl.x, pl.z] = collide(pl.x + pl.vx * dt, pl.z + pl.vz * dt, RADIUS, boxes, bounds);
  }

  // facing and aiming
  let aiming = false, firing = false;
  if (mode === 'street') {
    aiming = true;
    let ax = 0, az = 0;
    if (Math.hypot(aimStick.x, aimStick.y) > 0.25) { ax = aimStick.x; az = aimStick.y; firing = Math.hypot(ax, az) > 0.45; }
    else if (mouse.seen) {
      const r = cvs.getBoundingClientRect();
      ndc.set((mouse.x - r.left) / r.width * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(aimPlane, hit)) { ax = hit.x - pl.x; az = hit.z - pl.z; }
      firing = mouse.down;
    } else if (len > 0.1) { ax = ix; az = iz; }
    if (settings.aimAssist && Math.hypot(ax, az) > 0.05) { // aim assist: lean toward the closest enemy near the cursor's line
      const a0 = Math.atan2(ax, az); let best = null, bs = 0.32;
      for (const e of street.enemyList()) { const ex = e.x - pl.x, ez = e.z - pl.z, dd = Math.hypot(ex, ez); if (dd > 14) continue; let da = Math.atan2(ex, ez) - a0; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < bs) { bs = da; best = [ex, ez]; } }
      if (best) { const l = Math.hypot(ax, az), bl = Math.hypot(...best); ax = ax / l * 0.35 + best[0] / bl * 0.65; az = az / l * 0.35 + best[1] / bl * 0.65; }
    }
    if (Math.hypot(ax, az) > 0.05) {
      const want = Math.atan2(ax, az); let d = want - pl.face; d = Math.atan2(Math.sin(d), Math.cos(d));
      pl.face += d * Math.min(1, dt * 22);
    }
    pl.fireCd -= dt;
    if (active && firing && save.wield && pl.stun <= 0) meleeSwing(false);
    else if (active && firing && pl.fireCd <= 0 && pl.stun <= 0 && meleeT <= 0) {
      pl.fireCd = S.interval; P.shoot(); P.muzzle(muz); audio.sfx(S.gun.id);
      street.fire(muz, tv.set(Math.sin(pl.face), 0, Math.cos(pl.face)), S);
    }
  } else if (len > 0.05) {
    const want = Math.atan2(ix, iz); let d = want - pl.face; d = Math.atan2(Math.sin(d), Math.cos(d));
    pl.face += d * Math.min(1, dt * 12);
  }

  const mv = Math.hypot(pl.vx, pl.vz);
  if (mv > 0.5 && pl.dashT <= 0 && (isSafe() || mode === 'street')) { stepAcc += mv * dt; if (stepAcc > (mv > 3 ? 0.85 : 0.6)) { stepAcc = 0; audio.sfx('step', mode === 'market'); } }
  if (mode === 'market') { thunderT -= dt; if (thunderT <= 0) { thunderT = 25 + Math.random() * 30; audio.sfx('thunder'); } }
  if (P) {
    P.g.position.set(pl.x, 0, pl.z); P.g.rotation.y = pl.face;
    P.g.visible = !(pl.inv > 0 && mode === 'street' && Math.floor(t * 20) % 2 === 0 && pl.inv < 0.65);
    P.animate({ dt, vx: pl.vx, vz: pl.vz, aiming, firing: firing && active, dash: pl.dashT > 0, stun: pl.stun > 0 && mode === 'street' });
  }
  if (warp) warpFrame(dt);
  if (mode === 'hub' && city && !paused) {
    city.update(dt, (camera.position.x - 0.9) / 3, (camera.position.y - 5.6) / 3); city.glass.offset.y += dt * 0.04;
    if (settings.quality !== 'low' || (cityTick = (cityTick + 1) % 2) === 0) city.render();
  }
  if (mode === 'hub' && arcade.cv) { arcade.t += dt; if ((arcade.tick = (arcade.tick || 0) + dt) > 0.1 || arcade.flash > 0) { arcade.tick = 0; drawArcade(arcade.t); } arcade.light.intensity = 2.2 + Math.sin(arcade.t * 7) * 0.3 + arcade.flash * 6; }
  if (mode === 'street') {
    if (endlessRun && !cut && !loading.on && menuOpen !== 'inv' && !paused) endlessRun.time += dt;
    if (!cut && !loading.on && menuOpen !== 'inv') street.update(dt, { x: pl.x, z: pl.z, hurt, parry: parryT, sweep: sweepT > 0 && sweepW ? { r: sweepW.reach, arc: sweepW.arc, face: pl.face } : null }, S);
    hud();
    $('prompt').classList.toggle('hidden', !street.nearHome(pl.x, pl.z) || !active);
    if (street.nearHome(pl.x, pl.z)) { const w = street.status(); $('ptext').textContent = w && w.mission ? (w.phase === 'fight' ? 'Finish the contract first' : 'Extract') : w && w.phase === 'fight' ? 'Clear the wave to go home' : 'Go home'; }
  }

  // markers
  if (isSafe()) for (const s of PLACES[mode].stations) s.sprite.position.y = s.mark[1] + Math.sin(t * 2.2 + s.at[0]) * 0.04;
  if (mode === 'market') market.update(dt, pl.x, pl.z);
  if (mode === 'bar') barPlace.update(dt, pl.x, pl.z);
  if (walkers[mode]) walkers[mode].update(dt, pl.x, pl.z, project, settings.bubbles && !menuOpen && !paused && !fading && !talk);
  if (isSafe() && !active) $('prompt').classList.add('hidden');
  if (isSafe() && active) {
    const s = nearest();
    $('prompt').classList.toggle('hidden', !s);
    if (s) $('ptext').textContent = s.label;
  }
  $('pkey').textContent = touch ? 'USE' : 'E';

  // dialogue
  if (talk) {
    const line = talk.lines[talk.i];
    talk.shown = Math.min(line.length, talk.shown + dt * TEXT_SPEED[settings.textSpeed || 'normal']);
    const txt = line.slice(0, Math.floor(talk.shown));
    if ($('ttext').textContent !== txt) { $('ttext').textContent = txt; if (txt.length % 3 === 0) audio.sfx('talk'); }
    const full = talk.shown >= line.length, last = talk.i === talk.lines.length - 1;
    $('tmore').style.visibility = full && !(talk.choices && last) ? 'visible' : 'hidden';
    if (talk.choices && last && full && !talk.ready) {
      talk.ready = true;
      $('tchoices').innerHTML = talk.choices.map((c, i) => `<button class="px" data-i="${i}" ${c.off ? 'aria-disabled="true"' : ''}><kbd>${i + 1}</kbd>${esc(c.t)}</button>`).join('');
      $('tchoices').classList.remove('hidden'); $('talk').classList.add('choosing');
    }
  }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('show'); }

  // camera
  if (mode === 'street' || mode === 'dead') {
    camera.fov = camera.aspect < 0.8 ? 62 : 48;
    tv.set(pl.x, 9.2, pl.z + 6.6); tl.set(pl.x, 0.6, pl.z + 0.2);
  } else if (isSafe()) camera.fov = PLACES[mode].cam(pl, tv, tl, camera.aspect);
  camera.updateProjectionMatrix();
  const k = camSnap ? 1 : 1 - Math.exp(-dt * 6); camSnap = false;
  camPos.lerp(tv, k); camLook.lerp(tl, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
  if (shakeAmt > 0.001) { const sh = shakeAmt * settings.shake; camera.position.x += (Math.random() - 0.5) * sh * 0.6; camera.position.y += (Math.random() - 0.5) * sh * 0.4; shakeAmt *= Math.exp(-dt * 9); }
  if (cut) { const l = cut.lines[cut.i]; cut.shown = Math.min(l.text.length, cut.shown + dt * TEXT_SPEED[settings.textSpeed || 'normal'] * 0.9); const tx = l.text.slice(0, Math.floor(cut.shown)); if ($('cuttext').textContent !== tx) $('cuttext').textContent = tx; }

  questHud();
  if (!loading.on || (loadTick = (loadTick + 1) % 3) === 0) composer.render(dt); // no need for every frame behind a loading screen
  arrows();
  requestAnimationFrame(frame);
}
}
