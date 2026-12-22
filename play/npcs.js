// People: a more detailed person model (used for the bar regulars, Ferro and passers-by),
// plus ambient walkers who wander the safe places and talk to themselves in speech bubbles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, blobShadow, collide } from './world.js';

const geoCache = new Map();
function rbox(w, h, d) {
  const k = `${w}|${h}|${d}`;
  if (!geoCache.has(k)) { const mn = Math.min(w, h, d); geoCache.set(k, mn >= 0.05 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.04, mn * 0.3)) : new THREE.BoxGeometry(w, h, d)); }
  return geoCache.get(k);
}
const part = (w, h, d, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(rbox(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; parent && parent.add(o); return o; };
const fabric = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < w; i += 4) { x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1); } }, { repeat: [2, 2] });
const mat = (c, o = {}) => { const { plain, ...rest } = o; return new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, map: plain ? null : fabric, ...rest }); };

// A person built from smooth shapes, in the same chunky-cyberpunk style as Nyx.
// c: { skin, cloth, pants, hair, accent, shirt, shoe, build: 'slim'|'average'|'broad'|'stocky'|'lanky', height,
//      hairStyle: 'short'|'long'|'mohawk'|'buns'|'hood'|'bald'|'braid'|'spiky'|'bob', beard, moustache,
//      coat, apron, vest, hoodie, overalls, dress, skirt, scarf, backpack, umbrella, phone, gloves, cyberArm, cables,
//      visor, goggles, glasses, cap, hat, earring, tattoo, name, tag }
const BUILDS = { slim: [0.86, 0.95], average: [1, 1], broad: [1.22, 1.05], stocky: [1.18, 0.92], lanky: [0.85, 1.08] };
const caps = (r, len, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
const sph = (r, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
// a torso shape: hips, waist and chest, flattened front to back
function torsoGeo(w, chest, waist, hips, h) {
  const pts = [[0, 0], [hips, 0.02], [hips * 1.02, h * 0.18], [waist, h * 0.42], [chest, h * 0.72], [chest * 1.02, h * 0.86], [chest * 0.78, h * 0.97], [0.04, h]].map(([x, y]) => new THREE.Vector2(x * w, y));
  const g = new THREE.LatheGeometry(pts, 18); g.scale(1, 1, 0.62); return g;
}
export function makePerson(c) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const [wide, tall] = BUILDS[c.build || 'average'], sc = (c.height || 1) * tall; body.scale.set(sc * (0.92 + 0.08 * wide), sc, sc * (0.92 + 0.08 * wide));
  const W = wide; // shoulder and hip width
  const skin = mat(c.skin, { plain: true, roughness: 0.55 }), cloth = mat(c.cloth), pants = mat(c.pants ?? 0x1c1a24), hair = mat(c.hair, { plain: true, roughness: 0.45 });
  const shirt = mat(c.shirt ?? 0x14121a), dark = mat(0x121018, { roughness: 0.5 }), boot = mat(c.shoe ?? 0x0c0b10, { plain: true, roughness: 0.3, metalness: 0.25 });
  const glow = new THREE.MeshStandardMaterial({ color: c.accent, emissive: c.accent, emissiveIntensity: 1.2 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8e9a, metalness: 0.9, roughness: 0.25 });
  const legs = [], arms = [];
  // legs: thigh and shin capsules on pivots, boots with soles
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.1 * W * s, 0.9, 0); body.add(hip);
    caps(0.085 * W, 0.28, c.dress ? skin : pants, hip, 0, -0.21);
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    caps(0.07 * W, 0.28, c.dress ? skin : pants, knee, 0, -0.18);
    const bt = part(0.15 * W, 0.13, 0.27, boot, 0, -0.37, 0.035, knee); bt.castShadow = true;
    part(0.155 * W, 0.035, 0.28, mat(0x050408, { plain: true }), 0, -0.43, 0.035, knee);
    if (!c.dress) part(0.16 * W, 0.025, 0.02, glow, 0, -0.33, 0.175, knee).castShadow = false;
    legs.push({ hip, knee });
  }
  // torso, with the shirt showing where the jacket opens
  const tH = 0.62, torso = new THREE.Mesh(torsoGeo(1, 0.2 * W, 0.15 * W, 0.17 * W, tH), c.overalls || c.dress ? cloth : shirt); torso.position.y = 0.86; torso.castShadow = true; body.add(torso);
  if (!c.dress && !c.overalls) { // the jacket: two front panels and a back panel over the shirt
    const jk = new THREE.Mesh(torsoGeo(1.06, 0.2 * W, 0.155 * W, 0.17 * W, tH * 0.97), cloth); jk.position.y = 0.87; jk.castShadow = true; body.add(jk);
    const gap = part(0.1 * W, 0.42, 0.03, c.hoodie ? cloth : shirt, 0, 1.12, 0.13); gap.castShadow = false;
    for (const s of [-1, 1]) { const lap = part(0.05, 0.22, 0.02, cloth, 0.06 * s, 1.33, 0.125); lap.rotation.z = 0.35 * s; }
  }
  if (c.dress || c.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * W, 0.3 * W, c.dress ? 0.5 : 0.36, 16, 1, true), mat(c.dress ? c.cloth : c.skirt, { side: THREE.DoubleSide })); sk.position.y = c.dress ? 0.66 : 0.74; sk.scale.z = 0.75; sk.castShadow = true; body.add(sk); }
  if (c.overalls) { for (const s of [-1, 1]) part(0.05, 0.36, 0.02, cloth, 0.08 * s, 1.26, 0.13).rotation.z = -0.1 * s; part(0.22 * W, 0.16, 0.03, cloth, 0, 1.02, 0.12); }
  if (c.vest) { const v = new THREE.Mesh(torsoGeo(1.09, 0.2 * W, 0.155 * W, 0.16 * W, tH * 0.8), mat(c.vest)); v.position.y = 0.95; body.add(v); }
  part(0.36 * W, 0.06, 0.24, dark, 0, 0.9, 0); // belt
  part(0.06, 0.045, 0.02, metal, 0, 0.9, 0.12);
  part(0.37 * W, 0.022, 0.25, glow, 0, 0.96, 0).castShadow = false;
  if (c.coat) for (const s of [-1, 1]) { const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * W, 0.27 * W, 0.62, 12, 1, true, s < 0 ? Math.PI * 0.08 : Math.PI * 1.08, Math.PI * 0.84), mat(c.cloth, { side: THREE.DoubleSide })); tail.position.y = 0.6; tail.scale.z = 0.72; tail.castShadow = true; body.add(tail); }
  if (c.apron) { const a = part(0.32 * W, 0.62, 0.02, mat(c.apron === true ? 0x5a3a24 : c.apron), 0, 0.82, 0.135); a.castShadow = true; }
  if (c.scarf) { const sf = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 8, 16), mat(c.scarf)); sf.rotation.x = Math.PI / 2; sf.position.y = 1.5; body.add(sf); part(0.08, 0.26, 0.04, mat(c.scarf), 0.05, 1.36, 0.12); }
  if (c.backpack) { part(0.3 * W, 0.38, 0.15, mat(c.backpack === true ? 0x2a2632 : c.backpack), 0, 1.15, -0.2); part(0.2, 0.025, 0.02, glow, 0, 1.24, -0.28).castShadow = false; }
  if (c.cables) for (let i = 0; i < 3; i++) { const cb = new THREE.Mesh(new THREE.TorusGeometry(0.16 + i * 0.02, 0.012, 4, 16, Math.PI), i === 1 ? glow : dark); cb.position.set(-0.05 + i * 0.05, 1.45, -0.12); cb.rotation.y = Math.PI / 2; body.add(cb); }
  // arms on shoulder and elbow pivots
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.23 * W * s, 1.42, 0); body.add(sh);
    sph(0.075 * W, cloth, sh, 0, 0, 0);
    const cyber = c.cyberArm && s > 0;
    caps(0.058 * W, 0.2, cyber ? metal : cloth, sh, 0, -0.15);
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    caps(0.05 * W, 0.18, cyber ? metal : c.rolled ? skin : cloth, el, 0, -0.12);
    if (cyber) for (let k = 0; k < 3; k++) part(0.1, 0.012, 0.1, glow, 0, -0.05 - k * 0.07, 0).castShadow = false;
    if (c.tattoo && s < 0) part(0.104, 0.08, 0.104, glow, 0, -0.1, 0).castShadow = false;
    sph(0.05, c.gloves ? dark : cyber ? metal : skin, el, 0, -0.28, 0.01, 1, 1.15, 0.8);
    arms.push({ sh, el });
  }
  if (c.phone) { const ph = part(0.05, 0.09, 0.012, glow, 0, -0.33, 0.06, arms[0].el); ph.castShadow = false; arms[0].sh.rotation.x = -0.4; arms[0].el.rotation.x = -1.2; arms[0].fixed = true; }
  // head: skull, jaw, ears, eyes, brows, nose, mouth, then hair and headwear
  const neck = caps(0.045, 0.06, skin, body, 0, 1.53);
  const head = new THREE.Group(); head.position.y = 1.68; body.add(head);
  sph(0.115, skin, head, 0, 0.01, 0, 0.95, 1.05, 1);
  sph(0.085, skin, head, 0, -0.055, 0.03, 1.05, 0.8, 0.95);
  for (const s of [-1, 1]) {
    sph(0.025, skin, head, 0.112 * s, 0, -0.005, 0.5, 1, 0.8);
    sph(0.018, mat(0xf4f2ff, { plain: true }), head, 0.042 * s, 0.015, 0.098, 1.2, 0.9, 0.5);
    sph(0.011, mat(c.eyes ?? 0x241a12, { plain: true }), head, 0.042 * s, 0.015, 0.107, 1, 1, 0.5);
    part(0.045, 0.011, 0.012, hair, 0.043 * s, 0.05, 0.103).rotation.z = 0.12 * s;
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.045, 6), skin); nose.position.set(0, -0.012, 0.118); nose.rotation.x = Math.PI / 2.3; head.add(nose);
  part(0.045, 0.01, 0.01, mat(c.lips ?? 0x7a3a3a, { plain: true }), 0, -0.06, 0.105);
  if (c.beard) sph(0.09, hair, head, 0, -0.08, 0.035, 1.05, 0.85, 0.9);
  if (c.moustache) part(0.07, 0.016, 0.02, hair, 0, -0.04, 0.11);
  const hs = c.hairStyle || (c.long ? 'long' : 'short');
  const cap = r => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 10, 0, Math.PI * 2, 0, Math.PI * r), hair); m.position.y = 0.012; m.rotation.x = -0.25; m.castShadow = true; head.add(m); return m; };
  if (hs === 'short' || hs === 'long' || hs === 'buns' || hs === 'bob' || hs === 'braid' || hs === 'spiky') cap(0.55);
  if (hs === 'long') { caps(0.085, 0.22, hair, head, 0, -0.12, -0.06).scale.z = 0.6; for (const s of [-1, 1]) caps(0.03, 0.22, hair, head, 0.095 * s, -0.11, 0.02); }
  if (hs === 'bob') for (const s of [-1, 0, 1]) caps(0.06, 0.06, hair, head, 0.08 * s, -0.05, s ? 0 : -0.07);
  if (hs === 'braid') { for (let k = 0; k < 5; k++) sph(0.035, hair, head, 0, -0.06 - k * 0.06, -0.12 - k * 0.012); part(0.04, 0.04, 0.04, glow, 0, -0.36, -0.18); }
  if (hs === 'buns') for (const s of [-1, 1]) sph(0.05, hair, head, 0.085 * s, 0.1, -0.03);
  if (hs === 'spiky') for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), hair); sp.position.set(Math.sin(a) * 0.07, 0.11, Math.cos(a) * 0.07 - 0.02); sp.rotation.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); head.add(sp); }
  if (hs === 'mohawk') { for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12 + (k % 2) * 0.04, 5), c.glowHair ? glow : hair); sp.position.set(0, 0.13, 0.08 - k * 0.04); head.add(sp); } }
  if (hs === 'hood') { const hd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth); hd.position.set(0, 0.0, -0.015); hd.rotation.x = -0.45; head.add(hd); part(0.2, 0.02, 0.02, glow, 0, 0.1, 0.1).castShadow = false; }
  if (c.visor) part(0.22, 0.045, 0.03, glow, 0, 0.02, 0.11).castShadow = false;
  if (c.goggles) { part(0.24, 0.025, 0.24, dark, 0, 0.075, 0); for (const s of [-1, 1]) { const gg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), glow); gg.rotation.x = Math.PI / 2 - 0.5; gg.position.set(0.045 * s, 0.1, 0.1); head.add(gg); } }
  if (c.glasses) for (const s of [-1, 1]) { const gl = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 14), dark); gl.position.set(0.042 * s, 0.015, 0.112); head.add(gl); }
  if (c.cap) { const cp = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c.cap)); cp.position.y = 0.03; head.add(cp); part(0.16, 0.012, 0.11, mat(c.cap), 0, 0.035, 0.12); }
  if (c.hat) { const hm = mat(c.hat); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 20), hm); br.position.y = 0.07; head.add(br); const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 16), hm); cr.position.y = 0.13; head.add(cr); part(0.24, 0.02, 0.24, glow, 0, 0.085, 0).castShadow = false; }
  if (c.earring) sph(0.012, glow, head, 0.115, -0.035, 0);
  let umbrella = null;
  if (c.umbrella) { // see-through neon umbrella, held in the right hand
    umbrella = new THREE.Group();
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.28, 12, 1, true), new THREE.MeshStandardMaterial({ color: c.accent, emissive: c.accent, emissiveIntensity: 0.35, transparent: true, opacity: 0.45, side: THREE.DoubleSide, roughness: 0.1 }));
    canopy.position.y = 0.95; umbrella.add(canopy);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 4, 24), glow); rim.rotation.x = Math.PI / 2; rim.position.y = 0.81; umbrella.add(rim);
    { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 5), dark); m.position.y = 0.5; umbrella.add(m); }
    umbrella.position.set(0, -0.3, 0.02); arms[1].el.add(umbrella);
    arms[1].sh.rotation.x = -0.6; arms[1].el.rotation.x = -0.9; umbrella.rotation.x = 1.5; arms[1].fixed = true;
  }
  g.add(blobShadow(0.7 * W, 0.5));
  if (c.name) {
    const t = canvasTex(256, 64, (x, w, h) => {
      x.font = '700 34px "Pixelify Sans", Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(8,5,14,.75)'; x.fillRect(30, 6, w - 60, h - 12);
      x.fillStyle = c.tag || '#fff'; x.fillText(c.name, w / 2, h / 2 + 2);
    });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); tag.scale.set(0.9, 0.225, 1); tag.position.y = 2.15 * sc; tag.renderOrder = 9; g.add(tag);
  }
  // walking pose: phase in radians, amount 0..1
  function pose(phase, amt, t = 0) {
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, sw = Math.sin(phase) * s * 0.55 * amt;
      legs[i].hip.rotation.x = sw; legs[i].knee.rotation.x = Math.max(0, -Math.sin(phase + 0.9) * s) * 0.7 * amt;
      if (!arms[i].fixed) { arms[i].sh.rotation.x = -sw * 0.8; arms[i].el.rotation.x = -0.25 - 0.2 * amt; arms[i].sh.rotation.z = 0.08 * (i ? -1 : 1); }
    }
    body.position.y = Math.abs(Math.cos(phase)) * 0.035 * amt + Math.sin(t * 1.8) * 0.006 * (1 - amt);
    head.rotation.z = Math.sin(t * 0.7 + (c.height || 1) * 9) * 0.03 * (1 - amt);
  }
  pose(0, 0);
  return { g, head, body, pose, legs, arms };
}

// Walkers wander inside an area, avoid solid boxes and say a random line now and then.
// opts: { area: {minX,maxX,minZ,maxZ}, boxes, people: [...persona], bubbleRoot: element }
export function createWalkers(scene, opts) {
  const { area, boxes } = opts;
  const list = opts.people.map((p, i) => {
    const m = makePerson(p.look);
    const w = { id: p.id, p, m, x: 0, z: 0, tx: 0, tz: 0, face: 0, wait: Math.random() * 3, phase: Math.random() * 6, sayT: 3 + Math.random() * 10, bubbleT: 0, stopT: 0, el: null };
    for (let k = 0; k < 20; k++) { // a free spot to start in
      w.x = area.minX + Math.random() * (area.maxX - area.minX); w.z = area.minZ + Math.random() * (area.maxZ - area.minZ);
      if (!boxes.some(b => w.x > b.x0 - 0.4 && w.x < b.x1 + 0.4 && w.z > b.z0 - 0.4 && w.z < b.z1 + 0.4)) break;
    }
    pick(w); m.g.position.set(w.x, 0, w.z); scene.add(m.g);
    const el = document.createElement('div'); el.className = 'bubble'; el.setAttribute('aria-hidden', 'true'); opts.bubbleRoot.appendChild(el); w.el = el;
    return w;
  });
  function pick(w) {
    const lane = w.p.lane || area;
    w.tx = lane.minX + Math.random() * (lane.maxX - lane.minX); w.tz = lane.minZ + Math.random() * (lane.maxZ - lane.minZ);
  }
  function say(w, text, dur = 3.6) { w.el.textContent = text; w.bubbleT = dur; w.el.classList.add('show'); }
  const v = new THREE.Vector3();
  function update(dt, px, pz, project, active) {
    const t = performance.now() / 1000;
    let talking = list.filter(w => w.bubbleT > 0).length;
    for (const w of list) {
      const dpl = Math.hypot(px - w.x, pz - w.z);
      if (w.stopT > 0) { // stopped to talk to her
        w.stopT -= dt;
        const want = Math.atan2(px - w.x, pz - w.z); let d = want - w.face; d = Math.atan2(Math.sin(d), Math.cos(d)); w.face += d * Math.min(1, dt * 6);
        w.mv = Math.max(0, (w.mv || 0) - dt * 4); w.m.pose(w.phase, w.mv, t); // ease out of the walk instead of snapping still
      } else if (w.wait > 0) {
        w.wait -= dt; w.mv = Math.max(0, (w.mv || 0) - dt * 4); if (w.mv > 0) w.phase += dt * (w.p.speed || 1.1) * 6.5 * w.mv; w.m.pose(w.phase, w.mv, t);
      } else {
        const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz), sp = w.p.speed || 1.1;
        if (d < 0.3) { w.wait = 1 + Math.random() * 4; pick(w); }
        else {
          // step aside if she's in the way
          let ax = dx / d, az = dz / d;
          if (dpl < 1.1) { ax += (w.x - px) / dpl * 0.8; az += (w.z - pz) / dpl * 0.8; const l = Math.hypot(ax, az); ax /= l; az /= l; }
          w.mv = Math.min(1, (w.mv || 0) + dt * 3); const ve = sp * (0.3 + 0.7 * w.mv); // ease into the walk
          const nx = w.x + ax * ve * dt, nz = w.z + az * ve * dt;
          const r = collide(nx, nz, 0.3, boxes, w.p.lane || area);
          if (Math.hypot(r[0] - w.x, r[1] - w.z) < ve * dt * 0.3) { w.stuck = (w.stuck || 0) + dt; if (w.stuck > 0.6) { w.stuck = 0; pick(w); } } else w.stuck = 0;
          w.x = r[0]; w.z = r[1];
          const want = Math.atan2(ax, az); let df = want - w.face; df = Math.atan2(Math.sin(df), Math.cos(df)); w.face += df * Math.min(1, dt * 7);
          w.phase += dt * ve * 6.5; w.m.pose(w.phase, w.mv, t);
        }
      }
      w.m.g.position.set(w.x, 0, w.z); w.m.g.rotation.y = w.face;
      // random lines, a few at a time, only near her
      w.sayT -= dt;
      if (w.sayT <= 0 && active) {
        w.sayT = 7 + Math.random() * 12;
        if (dpl < 11 && talking < 2 && w.p.lines?.length) { say(w, w.p.lines[Math.floor(Math.random() * w.p.lines.length)]); talking++; }
      }
      if (w.bubbleT > 0) {
        w.bubbleT -= dt;
        v.set(w.x, 2.25 * (w.p.look.height || 1), w.z);
        const s = project(v);
        w.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
        w.el.classList.toggle('show', w.bubbleT > 0 && s.on && active);
      } else w.el.classList.remove('show');
    }
  }
  function hideAll() { for (const w of list) { w.bubbleT = 0; w.el.classList.remove('show'); } }
  // stations so she can walk up and talk to the ones who have something to say
  function stations() {
    return list.filter(w => w.p.talk).map(w => ({ id: 'amb:' + w.id, label: `Talk to ${w.p.name}`, at: [w.x, w.z], r: 1.0, walker: w }));
  }
  return { list, update, say, hideAll, stations };
}
