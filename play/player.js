// The player: loads punk_character.glb, recolours its outfit, and animates it from its bones in code.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { decodeB64, blobShadow } from './world.js';
import { makeGun } from './guns.js';

// Outfit colours offered at the mirror. hue: null keeps the original texture.
export const ACCENTS = [
  { id: 'violet', name: 'Violet', hue: null, css: '#8a4dff' },
  { id: 'cyan', name: 'Ice', hue: 186, css: '#37d9ea' },
  { id: 'red', name: 'Ember', hue: 356, css: '#ff3b55' },
  { id: 'lime', name: 'Toxic', hue: 96, css: '#8cff3a' },
  { id: 'gold', name: 'Gold', hue: 44, css: '#ffbf2e' },
  { id: 'pink', name: 'Bubblegum', hue: 318, css: '#ff4fc8' },
];
export const TRIMS = [
  { id: 'cyan', name: 'Cyan', hue: null, css: '#37e0ea' },
  { id: 'violet', name: 'Violet', hue: 272, css: '#a070ff' },
  { id: 'red', name: 'Red', hue: 356, css: '#ff3b55' },
  { id: 'lime', name: 'Lime', hue: 96, css: '#8cff3a' },
  { id: 'gold', name: 'Gold', hue: 44, css: '#ffbf2e' },
  { id: 'white', name: 'White', hue: -1, css: '#f2f2f2' },
];

function rgb2hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx / 255];
}
function hsv2rgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

// Nyx v8: one rig with separate tops and bottoms, picked at the mirror
export const TOPS = [
  { id: 'jacket', mesh: 'Top_Jacket', name: 'Cropped jacket' },
  { id: 'tank', mesh: 'Top_Tank', name: 'Tank top' },
];
export const BOTTOMS = [
  { id: 'pants', mesh: 'Bottom_Pants', name: 'Cargo pants' },
  { id: 'skirt', mesh: 'Bottom_Skirt', name: 'Pleated skirt' },
];
// Guild reward outfits: whole sets (top and bottoms together), earned from guild quests and never sold.
export const SETS = [
  { id: 'arcade', name: 'Cozy Arcade', meshes: ['Quest_Arcade_Sweater', 'Quest_Arcade_Shorts', 'Quest_Arcade_LegWarmers'], desc: 'Oversized knit sweater, shorts and leg warmers' },
  { id: 'racer', name: 'Street Racer', meshes: ['Quest_Racer_Bandeau', 'Quest_Racer_Vest', 'Quest_Racer_Shorts'], desc: 'Cyber-leather vest and shorts over a bandeau' },
  { id: 'tide', name: 'Neon Tide', meshes: ['Quest_Bikini_Top', 'Quest_Bikini_Bottom', 'Quest_Bikini_Kimono'], desc: 'Tech bikini under a sheer neon kimono' },
  { id: 'egg', name: 'Eggplant Onesie', meshes: ['Quest_Eggplant_Onesie', 'Quest_Eggplant_Socks'], desc: 'Short onesie with leaf trim and eggplant socks', secret: true },
  { id: 'eggfull', name: 'Eggplant Onesie, full length', meshes: ['Quest_Eggplant_Onesie_Baggy'], desc: 'Baggy full-length pyjama onesie', secret: true },
];
// Colourways from her colour sheet: a target colour for each garment's main fabric (base), trims (accent) and cyan details (glow).
// null keeps the painted colour. Sold as dyes at Threadworks.
export const COLOURWAYS = [
  { id: 'midnight', name: 'Midnight', base: null, accent: null, glow: null },
  { id: 'blood', name: 'Blood', base: null, accent: [205, 34, 48], glow: [255, 70, 70] },
  { id: 'bubblegum', name: 'Bubblegum', base: [236, 128, 176], accent: [250, 244, 250], glow: null },
  { id: 'ghost', name: 'Ghost', base: [226, 224, 232], accent: [150, 112, 206], glow: null },
  { id: 'toxic', name: 'Toxic', base: null, accent: [138, 222, 52], glow: [170, 255, 80] },
  { id: 'royal', name: 'Royal', base: [30, 38, 84], accent: [222, 176, 64], glow: null },
  { id: 'crimson', name: 'Crimson', base: [148, 22, 36], accent: [24, 22, 26], glow: null },
  { id: 'lilac', name: 'Lilac', base: [186, 158, 226], accent: [88, 52, 140], glow: null },
  { id: 'cyber', name: 'Cyber', base: null, accent: [40, 206, 214], glow: [255, 80, 200] },
];
export const HAIRS = [
  { id: 'black', name: 'Black', base: null, accent: null },
  { id: 'violet', name: 'Violet', base: [74, 40, 120], accent: [170, 120, 230] },
  { id: 'pink', name: 'Pink', base: [214, 92, 150], accent: [250, 170, 210] },
  { id: 'platinum', name: 'Platinum', base: [214, 208, 196], accent: [246, 242, 236] },
  { id: 'blue', name: 'Blue', base: [34, 60, 140], accent: [80, 150, 240] },
  { id: 'red', name: 'Red', base: [140, 26, 30], accent: [220, 70, 60] },
];
const swatch = c => c ? `rgb(${c.join(',')})` : null;
for (const c of COLOURWAYS) { c.css = swatch(c.base) || '#1c1a22'; c.css2 = swatch(c.accent) || '#8a4dff'; }
for (const c of HAIRS) { c.css = swatch(c.base) || '#16141a'; c.css2 = swatch(c.accent) || '#3a3444'; }
const GARMENT_IDS = { hair: 1, jacket: 2, crop_top: 3, tank_top: 4, pants: 5, skirt: 6, panties: 7, boots: 8, gloves: 9 };

const BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'Forearm.L', 'Hand.L',
  'Shoulder.R', 'UpperArm.R', 'Forearm.R', 'Hand.R', 'Thigh.L', 'Shin.L', 'Foot.L', 'Thigh.R', 'Shin.R', 'Foot.R'];

export const loadMeleeKit = b64 => new GLTFLoader().parseAsync(decodeB64(b64), '');
export async function loadPlayer(b64, maskUrl) {
  const gltf = await new GLTFLoader().parseAsync(decodeB64(b64), '');
  const model = gltf.scene;
  let mesh = null;
  let pistol = null, skinBody = null;
  model.traverse(o => {
    if (o.isMesh) { o.frustumCulled = false; if (o.material && o.material.map && (!mesh || (o.material.name === 'Character' && mesh.material.name !== 'Character'))) mesh = o; }
    if (o.isMesh && o.material && o.material.name === 'BaseBody_Skin') skinBody = o;
    if (o.name === 'Pistol') pistol = o;
  });
  // the detailed body (v13+) has its own skin maps. Its 'normal' map is really a height map, so use it as a bump map;
  // on phones and tablets the maps are shrunk to 1024 and the roughness map is dropped to save memory.
  if (skinBody) {
    const sm = skinBody.material, phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (sm.normalMap) { sm.bumpMap = sm.normalMap; sm.bumpScale = 0.6; sm.normalMap = null; }
    const shrink = t => { if (!t || !t.image || t.image.width <= 1024) return t; const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); const n = new THREE.CanvasTexture(c); n.colorSpace = t.colorSpace; n.flipY = t.flipY; n.wrapS = t.wrapS; n.wrapT = t.wrapT; t.dispose(); return n; };
    if (phone) { sm.map = shrink(sm.map); sm.bumpMap = shrink(sm.bumpMap); if (sm.roughnessMap) { sm.roughnessMap.dispose(); sm.roughnessMap = null; sm.roughness = 0.6; } }
    sm.emissive = new THREE.Color(0xffffff); sm.emissiveMap = sm.map; sm.emissiveIntensity = 0.16;   // the same soft self-light as the outfit
    sm.needsUpdate = true;
  }
  const pistolMats = {};
  if (pistol) pistol.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { pistolMats[m.name] = m; }); });
  // the updated model ships its own clips: Idle, Walk, Run, Shoot, Run_Shoot
  const mixer = gltf.animations.length ? new THREE.AnimationMixer(model) : null;
  // every bone's own rest pose: bones that the playing clips don't animate (fingers after a melee grip, say) go back to it each frame instead of staying stuck
  const allBones = []; model.traverse(o => { if (o.isBone) { o.userData.q0 = o.quaternion.clone(); o.userData.p0 = o.position.clone(); allBones.push(o); } });
  const acts = {};
  if (mixer) for (const c of gltf.animations) acts[c.name.split('|').pop()] = mixer.clipAction(c);   // newer exports name clips 'Rig|Rig|Idle'
  // fluid blending: every clip has its own weight that eases toward a target each frame, and the weights are
  // normalised so she never sags toward the bind pose mid-blend. Walk and run share one stride phase, so her feet
  // stay in step as she speeds up or slows down instead of popping from one cycle to the other.
  let cur = null; const wt = new Map(), tgt = new Map(); let fadeRate = 7;
  const loc = { phase: 0, aphase: 0 };
  function want(name, w) { const a = acts[name]; if (a && w > 0.001) tgt.set(a, (tgt.get(a) || 0) + w); }
  function blend(dt) {
    for (const a of tgt.keys()) if (!wt.has(a)) { wt.set(a, 0); a.enabled = true; if (!a.isRunning()) a.play(); }
    let sum = 0;
    for (const [a, w] of wt) { const t = tgt.get(a) || 0, r = a === atk?.a ? 16 : fadeRate; const nw = w + (t - w) * Math.min(1, dt * r); if (t === 0 && nw < 0.01) { wt.delete(a); a.stop(); continue; } wt.set(a, nw); sum += nw; }
    for (const [a, w] of wt) a.setEffectiveWeight(w / Math.max(sum, 1e-4));
    tgt.clear();
  }
  function stepped(name, phase) { const a = acts[name]; if (!a) return; a.timeScale = 0; const d = a.getClip().duration; a.time = ((phase % 1) + 1) % 1 * d; }
  function playClip(name, ts) { want(name, 1); const a = acts[name]; if (a) { a.timeScale = ts; cur = a; } } // kept for old callers
  // melee: weapons on a socket in her right hand, each with its own guard, runs and attacks
  const MELEE_MESH = { sword: 'Melee_PlasmaSword', bat: 'Melee_Encore', riff: 'Melee_Riff', bottle: 'Melee_LastCall' };
  const MELEE_GUARD = { sword: 'Sword_Idle', bat: 'Bat_Idle', riff: 'Riff_Idle', bottle: 'Bottle_Idle' };
  const MELEE_RUN = { sword: 'Melee_Run', bat: 'Heavy_Run', riff: 'Heavy_Run', bottle: 'Melee_Run' };
  const blades = {}; let wield = null, atk = null, kitSrc = null;
  function addMelee(kit) {
    const hand = model.getObjectByName('HandR'), src = kit.scene.getObjectByName('MeleeSocket'); if (!hand || !src || !mixer) return false;
    kitSrc = src;
    const sock = new THREE.Object3D(); sock.name = 'MeleeR'; sock.position.copy(src.position); sock.quaternion.copy(src.quaternion); hand.add(sock);
    for (const id in MELEE_MESH) { const m = src.getObjectByName(MELEE_MESH[id]); if (!m) continue; const c = m.clone(); c.visible = false; c.traverse(o => { if (o.isMesh) o.castShadow = true; }); sock.add(c); blades[id] = c; }
    for (const c of kit.animations) { // only her own bones (the file's armature object would tip her over)
      c.tracks = c.tracks.filter(t => { const n = t.name.slice(0, t.name.lastIndexOf('.')); return n === 'MeleeR' || model.getObjectByName(n)?.isBone; });
      acts[c.name.split('|').pop()] = mixer.clipAction(c); }
    return true;
  }
  function showBlade() { let q = atk?.quick ? atk.id : wield; if (q && !blades[q]) q = null; for (const id in blades) blades[id].visible = armed && id === q; for (const k in guns) guns[k].visible = armed && !q && guns[k] === held; }
  function setMelee(id) { wield = id || null; showBlade(); }
  function meleeAttack(id, clip, ts, quick) { // returns how long the swing takes
    const a = acts[clip]; if (!a || !blades[id]) return 0;
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.reset(); a.timeScale = ts; a.play(); a.enabled = true; if (!wt.has(a)) wt.set(a, 0);
    cur = a; atk = { a, id, quick, end: a.getClip().duration / ts }; showBlade();
    return atk.end;
  }
  function meleePreview(id) { const m = kitSrc?.getObjectByName(MELEE_MESH[id]); return m ? m.clone() : null; }

  // copy the texture into a canvas so the outfit can be recoloured
  const mat = mesh.material, src = mat.map.image;
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(src, 0, 0);
  const base = cx.getImageData(0, 0, cv.width, cv.height);
  const work = cx.createImageData(cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = mat.map.flipY; tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  mat.map = tex;
  model.traverse(o => { if (o.isMesh && o.material && o.material !== mat && o.material.name === mat.name) o.material = mat; });
  mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = tex; mat.emissiveIntensity = 0.16;
  mat.roughness = 0.8; mat.metalness = 0;
  mat.needsUpdate = true;

  // colour swaps: garment_mask.png says which garment owns each atlas pixel. Each pixel is sorted into skin, metal,
  // glow, accent or base, and a colourway's target colour replaces base/accent/glow while keeping the pixel's shading.
  const W0 = cv.width, H0 = cv.height, N0 = W0 * H0;
  let gmask = null; const cls = new Uint8Array(N0), lum = new Float32Array(N0), refs = {};
  try {
    const mi = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = maskUrl; });
    const mc = document.createElement('canvas'); mc.width = W0; mc.height = H0; const mx = mc.getContext('2d', { willReadFrequently: true });
    mx.imageSmoothingEnabled = false; mx.drawImage(mi, 0, 0, W0, H0);
    const md = mx.getImageData(0, 0, W0, H0).data; gmask = new Uint8Array(N0);
    for (let i = 0; i < N0; i++) gmask[i] = md[i * 4];
  } catch (e) { gmask = null; }
  if (gmask) {
    const hist = {}, d = base.data;
    for (let i = 0; i < N0; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), L = 0.299 * r + 0.587 * g + 0.114 * b;
      const skin = r > g && g > b && r - b > 35 && r > 70, glow = g > r + 60 && b > r + 60, accent = b > g + 22 && r > g + 8 && !glow, metal = L > 112 && mx - mn < 30;
      const c = skin ? 0 : glow ? 3 : accent ? 2 : metal ? 4 : 1; // 1 base, 2 accent, 3 glow
      cls[i] = c; lum[i] = L;
      const key = gmask[i] * 8 + c; (hist[key] ||= new Uint32Array(256))[Math.min(255, L | 0)]++;
    }
    for (const k in hist) { const h = hist[k]; let tot = 0; for (const v of h) tot += v; let acc = 0, m = 0; for (; m < 256; m++) { acc += h[m]; if (acc * 2 >= tot) break; } refs[k] = m + 0.5; }
  }
  function paint(colourId, hairId) {
    const cw = COLOURWAYS.find(x => x.id === colourId) || COLOURWAYS[0], hr = HAIRS.find(x => x.id === hairId) || HAIRS[0];
    work.data.set(base.data);
    if (gmask) {
      const d = work.data, specFor = new Array(10).fill(null);
      for (const g of ['jacket', 'crop_top', 'tank_top', 'pants', 'skirt', 'panties', 'boots', 'gloves']) specFor[GARMENT_IDS[g]] = cw;
      specFor[GARMENT_IDS.hair] = hr;
      const K = [null, [1, 0.45], [0.8, 0.6], [0.6, 0.6]];
      for (let i = 0; i < N0; i++) {
        const sp = specFor[gmask[i]], c = cls[i]; if (!sp || !c || c > 3) continue;
        const t = c === 1 ? sp.base : c === 2 ? sp.accent : sp.glow; if (!t) continue;
        const ref = refs[gmask[i] * 8 + c] || 128, tl = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2], k = tl < 90 ? K[c][0] : K[c][1];
        const f = 1 + k * (lum[i] / ref - 1), o = i * 4;
        d[o] = Math.min(255, Math.max(0, t[0] * f)); d[o + 1] = Math.min(255, Math.max(0, t[1] * f)); d[o + 2] = Math.min(255, Math.max(0, t[2] * f));
      }
    }
    cx.putImageData(work, 0, 0); tex.needsUpdate = true;
    const gl = cw.glow || [55, 224, 234], ac = cw.accent || [106, 63, 208];
    if (pistolMats.Pistol_Purple) pistolMats.Pistol_Purple.color.setRGB(ac[0] / 255, ac[1] / 255, ac[2] / 255).convertSRGBToLinear().multiplyScalar(0.6);
    if (pistolMats.Pistol_Cyan) { pistolMats.Pistol_Cyan.color.setRGB(gl[0] / 255, gl[1] / 255, gl[2] / 255).convertSRGBToLinear(); pistolMats.Pistol_Cyan.emissive.copy(pistolMats.Pistol_Cyan.color); }
  }
  function recolor() {} // older saves called this; colours now come from paint()

  // show one top and one bottom
  function setOutfit(top, bottom) {   // top 'set:<id>' wears a whole guild outfit
    const set = typeof top === 'string' && top.startsWith('set:') ? SETS.find(x => 'set:' + x.id === top) : null;
    const t = set ? null : TOPS.find(x => x.id === top) || TOPS[0], b = set ? null : BOTTOMS.find(x => x.id === bottom) || BOTTOMS[1];
    for (const x of TOPS) { const m = model.getObjectByName(x.mesh); if (m) m.visible = x === t; }
    for (const x of BOTTOMS) { const m = model.getObjectByName(x.mesh); if (m) m.visible = x === b; }
    { const m = model.getObjectByName('Bottom_Panties'); if (m) m.visible = false; } // that bottom is out of the game: the mesh stays hidden everywhere
    for (const x of SETS) for (const n of x.meshes) { const m = model.getObjectByName(n); if (m) m.visible = x === set; }
  }
  const hasSet = id => { const x = SETS.find(k => k.id === id); return !!x && x.meshes.every(n => model.getObjectByName(n)); };
  setOutfit('jacket', 'skirt');

  const g = new THREE.Group();
  g.add(model);
  g.add(blobShadow(0.8, 0.65));
  const bone = {};
  for (const n of BONES) {
    const b = model.getObjectByName(n) || model.getObjectByName(n.replace('.', ''));
    if (b) { bone[n] = b; b.userData.rest = b.quaternion.clone(); b.userData.restPos = b.position.clone(); }
  }

  // a small pistol held in the right hand
  const gun = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0x1b1a22, roughness: 0.5, metalness: 0.6 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x37e0ea, emissive: 0x37e0ea, emissiveIntensity: 1.6 });
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.22), gm); barrel.position.z = 0.06; gun.add(barrel);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), gm); grip.position.set(0, -0.06, -0.02); gun.add(grip);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.16), glow); strip.position.set(0, 0.025, 0.07); gun.add(strip);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xbffbff, transparent: true, opacity: 0 }));
  flash.position.z = 0.2; gun.add(flash);
  gun.visible = false;
  g.add(gun);

  // ----- procedural animation -----
  const rootInv = new THREE.Quaternion(), pq = new THREE.Quaternion(), tq = new THREE.Quaternion(), rq = new THREE.Quaternion();
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), axis = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);

  function rotRoot(b, q) { // apply rotation q, given in the character's own space, to bone b
    b.parent.getWorldQuaternion(pq); pq.premultiply(rootInv);
    tq.copy(pq).invert().multiply(q).multiply(pq);
    b.quaternion.premultiply(tq);
    b.updateMatrixWorld(true);
  }
  function rotAxis(b, ax, ang) { if (b && ang) rotRoot(b, rq.setFromAxisAngle(ax, ang)); }
  function point(b, child, dir) { // turn bone b so it points along dir (character space)
    if (!b || !child) return;
    b.getWorldPosition(va); child.getWorldPosition(vb);
    vb.sub(va).normalize().applyQuaternion(rootInv);
    rotRoot(b, rq.setFromUnitVectors(vb, dir));
  }
  const toLocal = v => v.applyQuaternion(rootInv);

  const st = { phase: 0, aim: 0, recoil: 0, t: 0, flash: 0 };
  // o: { vx, vz } velocity in world, aiming (bool), dt
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mot = { lean: 0, bank: 0, yaw: null, spd: 0, flinch: 0, stun: 0 };
  function animateClips(o) {
    const dt = o.dt; st.t += dt;
    model.getWorldQuaternion(rootInv); rootInv.invert();
    const v = vc.set(o.vx, 0, o.vz); toLocal(v);
    const raw = Math.hypot(v.x, v.z), back = v.z < -0.3 * raw ? -1 : 1;
    mot.spd += (raw - mot.spd) * Math.min(1, dt * 12); const speed = Math.min(mot.spd, o.dash ? 5.2 : 9); // a dash doesn't send her legs into a blur
    if (atk) { atk.end -= dt; if (atk.end <= 0.1) { const q = atk.quick; atk = null; if (q) showBlade(); } } // the swing fades out into whatever comes next
    if (atk) tgt.set(atk.a, 1);
    else if (wield && o.aiming) {
      const m = ss(0.15, 0.7, speed); want(MELEE_GUARD[wield], 1 - m);
      if (m > 0) { loc.phase += dt * Math.max(0.6, speed / 4.2) / (acts[MELEE_RUN[wield]]?.getClip().duration || 1); stepped(MELEE_RUN[wield], loc.phase); want(MELEE_RUN[wield], m); }
    } else if (o.aiming) {
      const m = ss(0.25, 0.9, speed);
      if (m < 1) { const a = acts.Shoot; if (a) { if (o.firing) a.timeScale = 1; else { a.timeScale = 0; a.time += (0.02 - a.time) * Math.min(1, dt * 10); } } want('Shoot', 1 - m); }
      if (m > 0) { const d = acts.Run_Shoot?.getClip().duration || 1; loc.aphase += back * dt * Math.max(0.5, speed / 4.2) / d; stepped('Run_Shoot', loc.aphase); want('Run_Shoot', m); }
    } else {
      const idle = 1 - ss(0.08, 0.5, speed), run = ss(1.7, 3.3, speed), walk = (1 - idle) * (1 - run);
      const wd = acts.Walk?.getClip().duration || 1, rd = acts.Run?.getClip().duration || 1;
      const rate = (1 - run) * Math.max(0.35, speed / 1.5) / wd + run * Math.max(0.5, speed / 4.2) / rd; // strides per second, blended
      loc.phase += dt * rate; stepped('Walk', loc.phase); stepped('Run', loc.phase);
      if (acts.Idle) acts.Idle.timeScale = 1;
      want('Idle', idle); want('Walk', walk); want('Run', run * (1 - idle));
    }
    blend(dt);
    for (const b of allBones) { b.quaternion.copy(b.userData.q0); b.position.copy(b.userData.p0); }
    mixer.update(dt);
    // a procedural layer on top: lean into speed, bank into turns, flinch when hit, wobble when stunned
    const yaw = g.rotation.y; if (mot.yaw == null) mot.yaw = yaw; let dy = yaw - mot.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); mot.yaw = yaw;
    const yawRate = dt > 0 ? dy / dt : 0, sp = Math.min(1, raw / 4.2);
    mot.lean += ((o.dash ? 0.22 : 0.07 * sp) - mot.lean) * Math.min(1, dt * 8);
    mot.bank += (Math.max(-0.14, Math.min(0.14, -yawRate * 0.025 * sp)) - mot.bank) * Math.min(1, dt * 6);
    mot.flinch = Math.max(0, mot.flinch - dt * 4); mot.stun = o.stun ? Math.min(1, mot.stun + dt * 6) : Math.max(0, mot.stun - dt * 4);
    model.rotation.x = mot.lean - Math.sin(mot.flinch * Math.PI) * 0.12; model.rotation.z = mot.bank + Math.sin(st.t * 9) * 0.06 * mot.stun;
    if (bone.Spine && mot.flinch > 0) bone.Spine.rotateX(-Math.sin(mot.flinch * Math.PI) * 0.25);
    if (bone.Head && mot.stun > 0) bone.Head.rotateZ(Math.sin(st.t * 7) * 0.18 * mot.stun);
    st.flash = Math.max(0, st.flash - dt * 12);
    flash.material.opacity = st.flash;
    if (held && held.userData.spin) held.userData.spin.rotation.z += dt * (o.firing ? 30 : 2);
    const mz = held && held.userData.muzzle;
    if (mz) { mz.getWorldPosition(va); g.worldToLocal(va); flash.position.copy(va); }
    else if (pistol) { pistol.getWorldPosition(va); g.worldToLocal(va); flash.position.copy(va).add(vb.set(0, 0.03, 0.2)); }
  }
  function flinch() { mot.flinch = 1; }
  // melee: a fast spinning slash of the whole body
  let spin = 0; const rot0 = model.rotation.y;
  function melee() { spin = 1; }
  // stim: a quick dip with a green aura that rises up her body
  let stimK = 0;
  const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.5, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  aura.visible = false; g.add(aura);
  const y0 = model.position.y;
  function stim() { stimK = 1; aura.visible = true; }
  function animate(o) {
    if (stimK > 0) {
      stimK = Math.max(0, stimK - o.dt * 2); const k = 1 - stimK;
      model.position.y = y0 - Math.sin(Math.min(1, k * 2) * Math.PI) * 0.07;
      aura.position.y = 0.2 + k * 1.5; aura.scale.set(1 - k * 0.35, 1, 1 - k * 0.35); aura.material.opacity = Math.sin(k * Math.PI) * 0.55;
      if (!stimK) { aura.visible = false; model.position.y = y0; }
    }
    if (spin > 0) { spin = Math.max(0, spin - o.dt * 4.2); const k = 1 - spin; model.rotation.y = rot0 + (1 - Math.pow(1 - k, 3)) * Math.PI * 2; } else model.rotation.y = rot0;
    if (mixer) return animateClips(o);
    const dt = o.dt; st.t += dt;
    for (const n in bone) { bone[n].quaternion.copy(bone[n].userData.rest); bone[n].position.copy(bone[n].userData.restPos); }
    model.updateMatrixWorld(true);
    model.getWorldQuaternion(rootInv); rootInv.invert();

    const v = vc.set(o.vx, 0, o.vz); toLocal(v);
    const speed = Math.hypot(v.x, v.z);
    const m = Math.min(1, speed / 3.6);
    st.phase += speed * dt * (Math.PI * 2 / 1.5);
    st.aim += ((o.aiming ? 1 : 0) - st.aim) * Math.min(1, dt * 14);
    st.recoil = Math.max(0, st.recoil - dt * 6);
    const s = Math.sin(st.phase), c = Math.cos(st.phase);

    // hips bob and sway
    if (bone.Hips) {
      bone.Hips.position.y += (-Math.abs(s) * 0.035 + 0.012) * m + Math.sin(st.t * 2) * 0.003;
      bone.Hips.updateMatrixWorld(true);
    }
    if (speed > 0.05) axis.set(v.z, 0, -v.x).normalize(); else axis.copy(X);
    const sw = s * 0.5 * m;
    rotAxis(bone['Thigh.L'], axis, -sw);
    rotAxis(bone['Thigh.R'], axis, sw);
    rotAxis(bone['Shin.L'], axis, m * (0.12 + 0.95 * Math.max(0, c)));
    rotAxis(bone['Shin.R'], axis, m * (0.12 + 0.95 * Math.max(0, -c)));
    // upper body
    rotAxis(bone.Spine, axis, 0.1 * m);
    rotAxis(bone.Chest, X, Math.sin(st.t * 2.1) * 0.02);
    if (bone.Chest) rotAxis(bone.Chest, vb.set(0, 1, 0), s * 0.1 * m * (1 - st.aim));

    const A = st.aim;
    if (A > 0.02) {
      // both hands forward on the pistol
      const up = -st.recoil * 0.6;
      const rd = va.set(0.06, -0.08 + st.recoil * 0.5, 1).normalize();
      const dirR = new THREE.Vector3(-0.35, -0.95, 0.05).normalize().lerp(rd, A).normalize();
      point(bone['UpperArm.R'], bone['Forearm.R'], dirR);
      point(bone['Forearm.R'], bone['Hand.R'], dirR);
      // left hand reaches toward the right hand
      const dirL1 = new THREE.Vector3(0.35, -0.95, 0.05).normalize().lerp(vb.set(-0.42, -0.2, 0.88).normalize(), A).normalize();
      point(bone['UpperArm.L'], bone['Forearm.L'], dirL1);
      const dirL2 = new THREE.Vector3(0.3, -0.95, 0.1).normalize().lerp(vb.set(-0.55, -0.05, 0.83).normalize(), A).normalize();
      point(bone['Forearm.L'], bone['Hand.L'], dirL2);
      rotAxis(bone.Head, X, up * 0.2);
    } else {
      rotAxis(bone['UpperArm.L'], X, sw * 0.85);
      rotAxis(bone['UpperArm.R'], X, -sw * 0.85);
      rotAxis(bone['Forearm.L'], X, -0.18 - Math.max(0, -s) * 0.4 * m);
      rotAxis(bone['Forearm.R'], X, -0.18 - Math.max(0, s) * 0.4 * m);
      rotAxis(bone.Head, vb.set(0, 1, 0), Math.sin(st.t * 0.5) * 0.15 * (1 - m));
    }

    // place the gun in the right hand
    gun.visible = A > 0.3;
    if (gun.visible && bone['Hand.R']) {
      bone['Hand.R'].getWorldPosition(va);
      g.worldToLocal(va);
      gun.position.copy(va).add(vb.set(0, 0.01, 0.05));
      gun.rotation.set(-st.recoil * 0.5, 0, 0);
    }
    st.flash = Math.max(0, st.flash - dt * 12);
    flash.material.opacity = st.flash;
  }
  function shoot() { st.recoil = 0.5; st.flash = 1; }
  function muzzle(out) { return flash.getWorldPosition(out); }
  // each gun gets its own model, mounted where her pistol sits
  const guns = {}; let held = null, armed = false, gunId = 'stinger';
  if (pistol) {
    const pm = new THREE.Object3D(); pm.position.set(0, 0.03, -0.17); pistol.add(pm); pistol.userData.muzzle = pm;
  }
  function setGun(id) {
    gunId = id;
    if (pistol && !guns[id]) {
      if (id === 'stinger') guns[id] = pistol;
      else { const m = makeGun(id); if (m) { m.position.copy(pistol.position); m.quaternion.copy(pistol.quaternion); pistol.parent.add(m); guns[id] = m; } }
    }
    held = guns[id] || pistol;
    for (const k in guns) guns[k].visible = armed && guns[k] === held;
    showBlade();
  }
  function setArmed(on) { armed = on; if (!on) { atk = null; } setGun(gunId); } // unarmed (at home): drop any swing so her hands come back empty and relaxed
  function gunPreview(id) { // a copy of a gun's model, for the shop pictures
    if (id === 'stinger') return pistol ? pistol.clone() : null;
    return makeGun(id);
  }
  if (pistol) { gun.visible = false; g.add(flash); flash.position.set(0, 1.2, 0.5); }

  return { g, model, mesh, bone, recolor, paint, setOutfit, hasSet, animate, shoot, melee, flinch, stim, muzzle, gun, setArmed, setGun, gunPreview, addMelee, setMelee, meleeAttack, meleePreview, hasBlade: id => !!blades[id], swinging: () => !!atk, hasClips: !!mixer };
}
