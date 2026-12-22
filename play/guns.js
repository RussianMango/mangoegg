// Held weapon models, built in code. Each points its barrel along -Z with the grip down (-Y),
// matching the pistol in her model, and has a `muzzle` marker at the barrel tip.
import * as THREE from 'three';

const M = {
  black: new THREE.MeshStandardMaterial({ color: 0x141318, roughness: 0.45, metalness: 0.7 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x2c2b33, roughness: 0.35, metalness: 0.85 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x7a7e8c, roughness: 0.25, metalness: 0.95 }),
  grip: new THREE.MeshStandardMaterial({ color: 0x1d1a22, roughness: 0.9 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a3420, roughness: 0.6 }),
  purple: new THREE.MeshStandardMaterial({ color: 0x5a2aa8, roughness: 0.5, metalness: 0.3 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff7a22, emissive: 0xff7a22, emissiveIntensity: 1.6 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x37e0ea, emissive: 0x37e0ea, emissiveIntensity: 2 }),
  red: new THREE.MeshStandardMaterial({ color: 0xff3050, emissive: 0xff3050, emissiveIntensity: 1.8 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x40d0ff, emissive: 0x2080ff, emissiveIntensity: 1.2, roughness: 0.05, metalness: 0.5 }),
  ionCore: new THREE.MeshStandardMaterial({ color: 0x9ffcff, emissive: 0x6ff6ff, emissiveIntensity: 2.6, transparent: true, opacity: 0.9 }),
};
function B(g, w, h, d, mat, x, y, z, rx = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; }
function C(g, r, len, mat, x, y, z, seg = 10) { // cylinder along Z
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
}
function muzzle(g, z, y = 0.02) { const o = new THREE.Object3D(); o.position.set(0, y, z); g.add(o); g.userData.muzzle = o; return g; }

function scatter() { // pump shotgun with a wooden stock and fore-end
  const g = new THREE.Group();
  C(g, 0.022, 0.52, M.gun, 0, 0.035, -0.3);           // barrel
  C(g, 0.019, 0.42, M.black, 0, -0.005, -0.25);       // magazine tube
  B(g, 0.05, 0.07, 0.2, M.black, 0, 0.015, -0.02);    // receiver
  B(g, 0.052, 0.012, 0.16, M.orange, 0, 0.055, -0.02); // glow rail
  const pump = B(g, 0.056, 0.05, 0.13, M.wood, 0, -0.005, -0.3); pump.name = 'pump';
  for (let i = 0; i < 4; i++) B(g, 0.058, 0.006, 0.01, M.black, 0, 0.022, -0.35 + i * 0.03);
  B(g, 0.038, 0.1, 0.045, M.grip, 0, -0.06, 0.04, 0.25); // pistol grip
  B(g, 0.01, 0.035, 0.035, M.steel, 0, -0.035, -0.005); // trigger guard
  B(g, 0.045, 0.06, 0.2, M.wood, 0, -0.02, 0.18, -0.12); // stock
  B(g, 0.047, 0.075, 0.025, M.black, 0, -0.035, 0.285, -0.12); // butt pad
  C(g, 0.026, 0.03, M.steel, 0, 0.035, -0.56);         // muzzle ring
  B(g, 0.008, 0.012, 0.012, M.orange, 0, 0.062, -0.54); // front sight
  return muzzle(g, -0.58, 0.035);
}
function hornet() { // compact SMG with a long curved magazine and red-dot sight
  const g = new THREE.Group();
  B(g, 0.05, 0.075, 0.26, M.gun, 0, 0.02, -0.09);      // body
  B(g, 0.052, 0.012, 0.22, M.purple, 0, -0.022, -0.09); // lower panel
  C(g, 0.016, 0.14, M.black, 0, 0.03, -0.29);           // barrel
  C(g, 0.026, 0.09, M.black, 0, 0.03, -0.33, 8);        // suppressor
  for (let i = 0; i < 3; i++) B(g, 0.054, 0.008, 0.012, M.cyan, 0, 0.06, -0.17 + i * 0.05); // vent glow
  const mag = B(g, 0.03, 0.17, 0.045, M.black, 0, -0.1, -0.11, 0.2);   // magazine
  B(g, 0.032, 0.012, 0.047, M.cyan, 0, -0.17, -0.125, 0.2);
  B(g, 0.036, 0.095, 0.045, M.grip, 0, -0.065, 0.03, 0.2); // grip
  B(g, 0.03, 0.04, 0.06, M.black, 0, 0.08, -0.06);      // sight
  B(g, 0.02, 0.022, 0.004, M.red, 0, 0.085, -0.092);    // red dot
  B(g, 0.02, 0.02, 0.14, M.steel, 0, 0.0, 0.1);         // folding stock bar
  B(g, 0.03, 0.06, 0.015, M.steel, 0, -0.015, 0.17);
  mag.name = 'mag';
  return muzzle(g, -0.38, 0.03);
}
function longshot() { // long rifle with a big scope and bipod
  const g = new THREE.Group();
  C(g, 0.016, 0.62, M.gun, 0, 0.035, -0.42);           // barrel
  B(g, 0.055, 0.07, 0.3, M.black, 0, 0.02, -0.06);     // receiver
  B(g, 0.05, 0.055, 0.3, M.gun, 0, 0.0, -0.32);        // handguard
  for (let i = 0; i < 5; i++) B(g, 0.052, 0.006, 0.02, M.orange, 0, 0.03, -0.42 + i * 0.05);
  C(g, 0.028, 0.06, M.steel, 0, 0.035, -0.75, 8);      // muzzle brake
  C(g, 0.026, 0.24, M.black, 0, 0.1, -0.08);           // scope tube
  C(g, 0.034, 0.05, M.black, 0, 0.1, -0.21); C(g, 0.032, 0.04, M.black, 0, 0.1, 0.04);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), M.lens); lens.position.set(0, 0.1, -0.236); lens.rotation.y = Math.PI; g.add(lens);
  B(g, 0.02, 0.04, 0.02, M.black, 0, 0.065, -0.12); B(g, 0.02, 0.04, 0.02, M.black, 0, 0.065, -0.02); // scope mounts
  B(g, 0.016, 0.012, 0.03, M.steel, 0.035, 0.03, 0.02); // bolt handle
  B(g, 0.036, 0.1, 0.045, M.grip, 0, -0.06, 0.06, 0.3); // grip
  B(g, 0.03, 0.09, 0.06, M.black, 0, -0.06, -0.06);    // magazine
  B(g, 0.05, 0.07, 0.24, M.gun, 0, -0.01, 0.24, -0.08); // stock
  B(g, 0.052, 0.012, 0.2, M.purple, 0, 0.03, 0.22, -0.08);
  for (const s of [-1, 1]) { const leg = B(g, 0.01, 0.12, 0.01, M.steel, 0.02 * s, -0.04, -0.46, 0.5); leg.rotation.z = 0.25 * s; }
  return muzzle(g, -0.79, 0.035);
}
function ion() { // energy repeater: glowing core and coil rings, no brass
  const g = new THREE.Group();
  B(g, 0.06, 0.08, 0.3, M.black, 0, 0.02, -0.08);      // body
  const core = C(g, 0.018, 0.26, M.ionCore, 0, 0.065, -0.1, 8); core.name = 'core';
  B(g, 0.064, 0.012, 0.3, M.gun, 0, 0.04, -0.08);      // core housing rails
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 6, 16), i % 2 ? M.cyan : M.steel); r.position.set(0, 0.03, -0.27 - i * 0.04); g.add(r); }
  C(g, 0.012, 0.2, M.steel, 0, 0.03, -0.33);           // emitter rod
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), M.ionCore); tip.position.set(0, 0.03, -0.44); g.add(tip);
  B(g, 0.07, 0.02, 0.12, M.purple, 0, -0.03, -0.12);   // battery pack
  B(g, 0.072, 0.008, 0.1, M.cyan, 0, -0.042, -0.12);
  B(g, 0.036, 0.1, 0.045, M.grip, 0, -0.06, 0.05, 0.25); // grip
  B(g, 0.045, 0.055, 0.12, M.black, 0, 0.0, 0.13);     // short stock
  return muzzle(g, -0.46, 0.03);
}

function fist() { // oversized revolver hand cannon
  const g = new THREE.Group();
  C(g, 0.03, 0.3, M.gun, 0, 0.04, -0.2);                // heavy barrel
  B(g, 0.05, 0.03, 0.3, M.red, 0, 0.075, -0.2);          // glowing top rib
  const cyl = C(g, 0.045, 0.09, M.steel, 0, 0.02, -0.02, 6); cyl.name = 'cyl'; // cylinder
  B(g, 0.06, 0.08, 0.1, M.black, 0, 0.02, 0.04);        // frame
  B(g, 0.04, 0.11, 0.05, M.wood, 0, -0.06, 0.07, 0.35); // grip
  B(g, 0.015, 0.02, 0.03, M.steel, 0, 0.07, 0.08);      // hammer
  C(g, 0.04, 0.04, M.black, 0, 0.04, -0.37, 8);         // muzzle
  return muzzle(g, -0.4, 0.04);
}
function nova() { // three ion emitters bound in a gold frame
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a040, roughness: 0.3, metalness: 0.9 });
  B(g, 0.12, 0.08, 0.24, gold, 0, 0.02, -0.08);
  for (const x of [-0.04, 0, 0.04]) { C(g, 0.012, 0.22, M.ionCore, x, 0.04, -0.28, 8); const t = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M.ionCore); t.position.set(x, 0.04, -0.4); g.add(t); }
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 6, 20), M.cyan); r.position.set(0, 0.04, -0.2 - i * 0.07); g.add(r); }
  B(g, 0.04, 0.1, 0.045, M.grip, 0, -0.06, 0.04, 0.25);
  return muzzle(g, -0.42, 0.04);
}
function ripper() { // rotary barrels on a drum
  const g = new THREE.Group();
  const spin = new THREE.Group(); spin.position.set(0, 0.03, -0.3); spin.name = 'spin'; g.add(spin);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; C(spin, 0.011, 0.42, M.gun, Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0, 6); }
  C(spin, 0.05, 0.03, M.steel, 0, 0, -0.18, 10); C(spin, 0.05, 0.03, M.steel, 0, 0, 0.1, 10);
  B(g, 0.09, 0.1, 0.2, M.black, 0, 0.02, -0.02);        // motor housing
  B(g, 0.092, 0.012, 0.18, M.orange, 0, 0.075, -0.02);
  C(g, 0.06, 0.12, M.purple, 0.07, -0.02, 0.0, 12);      // ammo drum
  B(g, 0.04, 0.1, 0.05, M.grip, 0, -0.07, 0.06, 0.2);
  B(g, 0.03, 0.03, 0.12, M.steel, 0, 0.09, -0.08);       // carry handle
  g.userData.spin = spin;
  return muzzle(g, -0.54, 0.03);
}
const BUILD = { scatter, hornet, longshot, ion, fist, nova, ripper };
export function makeGun(id) { return BUILD[id] ? BUILD[id]() : null; }
