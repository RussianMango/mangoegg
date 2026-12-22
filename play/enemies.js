// Enemy and boss models, built in code with rounded parts, panel-line normal maps and glowing details.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blobShadow, panelMaps } from './world.js';

const P = panelMaps();
const hullMat = (c = 0x3a3646) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.75, normalMap: P.normalMap, roughnessMap: P.roughnessMap, normalScale: new THREE.Vector2(0.8, 0.8), emissive: 0xffffff, emissiveIntensity: 0 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.6, metalness: 0.5 });
const jointMat = new THREE.MeshStandardMaterial({ color: 0x6a6e7a, roughness: 0.3, metalness: 0.9 });
const glow = (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
const RED = glow(0xff3050), ORANGE = glow(0xff9a30, 2), BLADE = new THREE.MeshBasicMaterial({ color: 0x9a96aa, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });

function rb(w, h, d, mat, x, y, z, parent, r = 0.04) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), mat); m.position.set(x, y, z); parent.add(m); return m; }
function cyl(r, h, mat, x, y, z, parent, seg = 12, r2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r2 ?? r, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }
function ball(r, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); m.position.set(x, y, z); parent.add(m); return m; }
function shadowsOn(g) { g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; } }); }

function drone(y) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = y;
  const hull = hullMat(0x34303e);
  const core = ball(0.28, hull, 0, 0, 0, body); core.scale.set(1, 0.78, 1);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const p = rb(0.22, 0.12, 0.16, hull, Math.cos(a) * 0.24, 0.07, Math.sin(a) * 0.24, body, 0.04); p.rotation.y = -a; }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.028, 8, 32), RED); ring.rotation.x = Math.PI / 2; body.add(ring);
  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const arm = rb(0.36, 0.04, 0.06, darkMat, Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42, body, 0.015); arm.rotation.y = -a;
    const hub = cyl(0.05, 0.06, jointMat, Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6, body, 10);
    const blade = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), BLADE); blade.rotation.x = -Math.PI / 2; blade.position.set(hub.position.x, 0.16, hub.position.z); body.add(blade);
    rotors.push(blade);
  }
  const house = cyl(0.11, 0.1, darkMat, 0, -0.02, 0.25, body, 14); house.rotation.x = Math.PI / 2;
  const lens = cyl(0.075, 0.03, RED, 0, -0.02, 0.31, body, 14); lens.rotation.x = Math.PI / 2;
  ball(0.03, glow(0xffd0d8, 3), 0, -0.02, 0.33, body);
  cyl(0.008, 0.22, jointMat, 0.08, 0.3, -0.05, body, 4); ball(0.02, RED, 0.08, 0.42, -0.05, body);
  return { g, parts: { body, ring, rotors }, mat: hull };
}

function legs(body, hull, s, scale) { // thigh, knee, shin and foot that swing from the hip
  const leg = new THREE.Group(); leg.position.set(0.17 * s * scale, 0.78 * scale, 0); body.add(leg);
  rb(0.15 * scale, 0.36 * scale, 0.17 * scale, hull, 0, -0.18 * scale, 0, leg, 0.04);
  ball(0.075 * scale, jointMat, 0, -0.38 * scale, 0.02 * scale, leg);
  rb(0.13 * scale, 0.34 * scale, 0.15 * scale, hull, 0, -0.56 * scale, -0.02 * scale, leg, 0.035);
  rb(0.17 * scale, 0.07 * scale, 0.27 * scale, darkMat, 0, -0.75 * scale, 0.04 * scale, leg, 0.02);
  return leg;
}

function gunner() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const hull = hullMat(0x3c3848), plate = hullMat(0x4a4458);
  const legsArr = [legs(body, hull, -1, 1), legs(body, hull, 1, 1)];
  rb(0.42, 0.14, 0.3, darkMat, 0, 0.82, 0, body, 0.04);                 // hips
  cyl(0.14, 0.16, jointMat, 0, 0.94, 0, body, 12);                      // waist
  rb(0.62, 0.48, 0.42, hull, 0, 1.22, 0, body, 0.08);                   // torso
  rb(0.46, 0.3, 0.06, plate, 0, 1.26, 0.22, body, 0.03);                // chest plate
  cyl(0.06, 0.03, ORANGE, 0, 1.26, 0.255, body, 14).rotation.x = Math.PI / 2; // core light
  for (const s of [-1, 1]) {
    rb(0.24, 0.16, 0.34, plate, 0.4 * s, 1.44, 0, body, 0.06);           // shoulder pads
    rb(0.25, 0.03, 0.35, RED, 0.4 * s, 1.36, 0, body, 0.01);
  }
  // left arm
  rb(0.12, 0.3, 0.13, hull, -0.42, 1.18, 0.02, body, 0.03); ball(0.06, jointMat, -0.42, 1.02, 0.04, body); rb(0.11, 0.26, 0.12, hull, -0.42, 0.88, 0.1, body, 0.03);
  // right arm is a cannon
  rb(0.14, 0.26, 0.15, hull, 0.42, 1.2, 0.04, body, 0.04);
  const can = cyl(0.07, 0.55, darkMat, 0.42, 1.06, 0.3, body, 12); can.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16), i % 2 ? jointMat : RED); c.position.set(0.42, 1.06, 0.15 + i * 0.12); body.add(c); }
  cyl(0.04, 0.04, RED, 0.42, 1.06, 0.58, body, 10).rotation.x = Math.PI / 2;
  // head
  cyl(0.06, 0.08, jointMat, 0, 1.5, 0, body, 10);
  rb(0.34, 0.22, 0.3, hull, 0, 1.64, 0, body, 0.07);
  rb(0.28, 0.05, 0.02, RED, 0, 1.65, 0.152, body, 0.01);
  cyl(0.008, 0.25, jointMat, 0.12, 1.85, -0.08, body, 4); ball(0.018, RED, 0.12, 1.98, -0.08, body);
  return { g, parts: { body, legs: legsArr }, mat: hull };
}

function brute() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const hull = hullMat(0x463a40), armor = hullMat(0x5a4650), S = 1.35;
  const legsArr = [legs(body, hull, -1.2, S), legs(body, hull, 1.2, S)];
  for (const l of legsArr) rb(0.24, 0.2, 0.08, armor, 0, -0.5 * S, 0.12, l, 0.03);   // knee guards
  rb(0.8, 0.22, 0.5, darkMat, 0, 1.08, 0, body, 0.06);
  rb(1.25, 0.95, 0.85, hull, 0, 1.6, 0, body, 0.14);                        // torso
  for (let i = 0; i < 4; i++) rb(0.5, 0.04, 0.03, ORANGE, 0, 1.45 + i * 0.09, 0.43, body, 0.01); // chest vents
  for (const s of [-1, 1]) {
    rb(0.55, 0.38, 0.75, armor, 0.85 * s, 2.02, 0, body, 0.12);              // big shoulders
    rb(0.56, 0.06, 0.76, RED, 0.85 * s, 1.86, 0, body, 0.02);
    rb(0.28, 0.5, 0.3, hull, 0.92 * s, 1.55, 0.05, body, 0.06);              // upper arm
    const piston = cyl(0.04, 0.5, jointMat, 0.92 * s + 0.16 * s, 1.35, 0.05, body, 8);
    rb(0.3, 0.45, 0.32, hull, 0.92 * s, 1.08, 0.12, body, 0.06);             // forearm
    rb(0.36, 0.3, 0.36, armor, 0.92 * s, 0.75, 0.16, body, 0.08);            // fist
    cyl(0.07, 0.5, darkMat, 0.35 * s, 2.15, -0.45, body, 10);                // exhaust stacks
    cyl(0.075, 0.04, ORANGE, 0.35 * s, 2.42, -0.45, body, 10);
    void piston;
  }
  rb(0.42, 0.28, 0.38, hull, 0, 2.18, 0.18, body, 0.08);                    // sunken head
  rb(0.34, 0.07, 0.02, RED, 0, 2.2, 0.375, body, 0.01);
  return { g, parts: { body, legs: legsArr }, mat: hull };
}

function wardenModel() {
  const g = new THREE.Group();
  const hull = hullMat(0x34303e), armor = hullMat(0x4a4456);
  const red = glow(0xff3050, 2.4), amber = glow(0xffa030, 2);
  const body = new THREE.Group(); g.add(body);
  cyl(1.5, 0.9, hull, 0, 1.0, 0, body, 16, 1.8);                           // hover base
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = rb(0.7, 0.5, 0.18, armor, Math.sin(a) * 1.62, 1.0, Math.cos(a) * 1.62, body, 0.06); p.rotation.y = a; }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; cyl(0.16, 0.12, amber, Math.sin(a) * 1.25, 0.5, Math.cos(a) * 1.25, body, 12); } // thrusters
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hull); dome.position.y = 1.45; body.add(dome);
  const visor = rb(1.3, 0.22, 0.14, red, 0, 1.85, 0.98, body, 0.05);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.07, 8, 48), amber); band.rotation.x = Math.PI / 2; band.position.y = 1.05; body.add(band);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.06, 8, 56), red); ring.rotation.x = Math.PI / 2; ring.position.y = 0.4; g.add(ring);
  for (const s of [-1, 1]) {
    rb(0.55, 0.55, 1.7, armor, 1.75 * s, 1.35, 0.3, body, 0.1);              // arm cannons
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), i === 1 ? red : jointMat); c.position.set(1.75 * s, 1.35, 0.7 + i * 0.25); body.add(c); }
    const tip = cyl(0.16, 0.12, red, 1.75 * s, 1.35, 1.2, body, 14); tip.rotation.x = Math.PI / 2;
    cyl(0.05, 1.3, darkMat, 1.2 * s, 1.75, -0.2, body, 6).rotation.z = Math.PI / 2.6 * s; // cables
  }
  // radar and fins on top
  const radar = new THREE.Group(); radar.position.set(0, 2.62, -0.2); body.add(radar);
  cyl(0.06, 0.3, jointMat, 0, -0.1, 0, radar, 8);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), armor); dish.rotation.x = Math.PI / 2.4; dish.position.z = 0.05; radar.add(dish);
  ball(0.05, red, 0, 0.1, 0.25, radar);
  for (let i = 0; i < 3; i++) rb(0.12, 0.8, 0.55, armor, (i - 1) * 0.5, 2.25, -0.55, body, 0.04);
  g.userData.mat = hull; g.userData.ring = ring; g.userData.body = body; g.userData.radar = radar; g.userData.visor = visor;
  shadowsOn(g);
  return g;
}

// Hive Mother: a floating drone carrier with hangar pods and one big eye underneath
function hiveModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 0.6;
  const hull = hullMat(0x2e3a3a), armor = hullMat(0x41504c), green = glow(0x8cff3a, 2.2), red = glow(0xff3050, 2.4);
  const core = ball(1.25, hull, 0, 2.0, 0, body); core.scale.set(1, 0.7, 1);
  const eye = ball(0.42, red, 0, 1.25, 0.55, body); eye.scale.set(1, 0.7, 0.5);
  cyl(0.5, 0.12, armor, 0, 1.3, 0.5, body, 16).rotation.x = 1.2;
  for (let i = 0; i < 3; i++) { // hangar pods with glowing bay doors
    const a = i / 3 * Math.PI * 2;
    const pod = rb(0.9, 0.8, 1.1, armor, Math.sin(a) * 1.6, 1.8, Math.cos(a) * 1.6, body, 0.18); pod.rotation.y = a;
    const bay = rb(0.5, 0.42, 0.06, green, Math.sin(a) * 2.16, 1.8, Math.cos(a) * 2.16, body, 0.03); bay.rotation.y = a;
    cyl(0.14, 0.5, darkMat, Math.sin(a) * 1.6, 1.25, Math.cos(a) * 1.6, body, 8);
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sp = rb(0.12, 0.5, 0.12, armor, Math.sin(a) * 1.05, 2.75, Math.cos(a) * 1.05, body, 0.04); sp.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); }
  ball(0.2, green, 0, 2.95, 0, body);
  const ring = new THREE.Group(); ring.rotation.x = Math.PI / 2; ring.position.y = 2.0; body.add(ring);
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.08, 8, 64), green));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const d = drone(0).g; d.scale.setScalar(0.7); d.rotation.x = -Math.PI / 2; d.position.set(Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0); ring.add(d); }
  g.userData.mat = hull; g.userData.ring = ring; g.userData.body = body; g.userData.eye = eye;
  shadowsOn(g); return g;
}
// Scrapjaw: a rusted tracked hulk with a mortar on its back and a jaw full of teeth
function juggModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const rust = hullMat(0x6a4630), armor = hullMat(0x4a3a30), tread = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.85, metalness: 0.4 });
  const amber = glow(0xffa030, 2.2), red = glow(0xff3050, 2.4);
  for (const s of [-1, 1]) { // tank treads with wheels
    rb(0.9, 0.9, 3.8, tread, 1.45 * s, 0.45, 0, body, 0.4);
    for (let i = 0; i < 5; i++) { const w = cyl(0.3, 0.95, jointMat, 1.45 * s, 0.45, -1.4 + i * 0.7, body, 14); w.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 12; i++) rb(0.95, 0.08, 0.16, darkMat, 1.45 * s, 0.92, -1.75 + i * 0.32, body, 0.02);
  }
  rb(2.4, 1.1, 3.4, rust, 0, 1.35, 0, body, 0.2); // hull
  rb(2.0, 0.9, 2.2, armor, 0, 2.3, -0.3, body, 0.2); // upper deck
  // jaw: a grill of teeth at the front with a red furnace glow behind
  rb(1.9, 0.75, 0.2, red, 0, 1.4, 1.62, body, 0.05);
  for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 4), jointMat); t.position.set(-0.84 + i * 0.24, 1.72, 1.78); t.rotation.x = Math.PI; body.add(t); const b = t.clone(); b.position.y = 1.08; b.rotation.x = 0; body.add(b); }
  for (const s of [-1, 1]) rb(0.34, 0.2, 0.1, amber, 0.62 * s, 2.45, 0.82, body, 0.04); // eyes
  // mortar tube and exhaust stacks
  const mortar = new THREE.Group(); mortar.position.set(0, 2.85, -0.6); body.add(mortar);
  cyl(0.55, 0.4, armor, 0, 0, 0, mortar, 16);
  const tube = cyl(0.3, 1.5, darkMat, 0, 0.6, -0.3, mortar, 14); tube.rotation.x = -0.5;
  const mouth = cyl(0.24, 0.06, amber, 0, 1.25, -0.68, mortar, 14); mouth.rotation.x = -0.5;
  for (const s of [-1, 1]) { cyl(0.14, 1.0, darkMat, 0.85 * s, 3.0, -1.2, body, 8); cyl(0.16, 0.08, amber, 0.85 * s, 3.52, -1.2, body, 8); }
  for (let i = 0; i < 10; i++) { const b = ball(0.06, jointMat, -1.1 + (i % 5) * 0.55, 1.95, i < 5 ? 1.55 : -1.55, body); b.scale.y = 0.6; } // rivets
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.06, 8, 56), amber); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; g.add(ring);
  g.userData.mat = rust; g.userData.ring = ring; g.userData.body = body; g.userData.radar = mortar;
  shadowsOn(g); return g;
}
// Glitch Queen: a floating hologram with a shard crown and blade arms
function glitchModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 0.4;
  const holo = new THREE.MeshStandardMaterial({ color: 0x2a1030, emissive: 0xff4fa8, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.88 });
  const cyan = glow(0x3fe6f0, 2.6), pink = glow(0xff4fa8, 2.6), dark = hullMat(0x1e1428);
  // flowing skirt made of stacked rings that fade out toward the ground
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.55 + i * 0.16, 0.65 + i * 0.16, 0.32, 20, 1, true), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff4fa8 : 0x3fe6f0, transparent: true, opacity: 0.5 - i * 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); r.position.y = 1.3 - i * 0.3; body.add(r); }
  rb(0.9, 1.1, 0.55, dark, 0, 2.1, 0, body, 0.2); // torso
  rb(0.92, 0.1, 0.57, cyan, 0, 1.6, 0, body, 0.03);
  rb(0.5, 0.5, 0.06, pink, 0, 2.2, 0.29, body, 0.05); // core
  const head = ball(0.32, holo, 0, 2.95, 0, body); head.scale.set(0.9, 1.1, 0.9);
  rb(0.5, 0.08, 0.06, cyan, 0, 2.98, 0.26, body, 0.03); // visor slit
  const crown = new THREE.Group(); crown.position.y = 3.3; body.add(crown);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), i % 2 ? cyan : pink); sh.scale.y = 2.4; sh.position.set(Math.sin(a) * 0.34, 0.1, Math.cos(a) * 0.34); crown.add(sh); }
  for (const s of [-1, 1]) { // shoulder pads and blade arms
    rb(0.45, 0.3, 0.5, dark, 0.66 * s, 2.55, 0, body, 0.1);
    const arm = new THREE.Group(); arm.position.set(0.72 * s, 2.4, 0); arm.rotation.z = 0.35 * s; body.add(arm);
    rb(0.2, 0.8, 0.22, dark, 0, -0.4, 0, arm, 0.06);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.4, 4), s < 0 ? cyan : pink); blade.position.y = -1.4; blade.rotation.x = Math.PI; arm.add(blade);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 6, 40), cyan); ring.position.set(0, 3.15, -0.15); body.add(ring);
  g.userData.mat = holo; g.userData.ring = ring; g.userData.body = body; g.userData.radar = crown;
  shadowsOn(g); return g;
}
// Chairman Voss: the Net Key's keeper. A tall executive in a charcoal suit, with a chrome bionic right arm and a red cyber eye.
function execModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const S = 1.45; body.scale.setScalar(S);
  const suit = new THREE.MeshStandardMaterial({ color: 0x23232c, roughness: 0.55, metalness: 0.15, emissive: 0xffffff, emissiveIntensity: 0 });
  const lapel = new THREE.MeshStandardMaterial({ color: 0x15151b, roughness: 0.4, metalness: 0.2 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xe8e8ee, roughness: 0.6 });
  const tie = new THREE.MeshStandardMaterial({ color: 0xb01830, roughness: 0.35, metalness: 0.2 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc89a78, roughness: 0.55 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x1a1618, roughness: 0.35, metalness: 0.2 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.2, metalness: 0.4 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd6, roughness: 0.18, metalness: 1 });
  const red = glow(0xff2040, 2.8);
  // legs: trouser legs that swing from the hip
  const legsArr = [-1, 1].map(s => {
    const leg = new THREE.Group(); leg.position.set(0.13 * s, 0.98, 0); body.add(leg);
    rb(0.17, 0.52, 0.19, suit, 0, -0.26, 0, leg, 0.05); rb(0.15, 0.46, 0.17, suit, 0, -0.72, 0, leg, 0.05);
    rb(0.16, 0.08, 0.3, shoe, 0, -0.96, 0.06, leg, 0.03); return leg; });
  rb(0.42, 0.18, 0.26, suit, 0, 1.02, 0, body, 0.05);                       // hips
  rb(0.56, 0.62, 0.32, suit, 0, 1.42, 0, body, 0.1);                        // jacket
  rb(0.2, 0.36, 0.02, shirt, 0, 1.56, 0.162, body, 0.02);                    // shirt front
  rb(0.06, 0.32, 0.02, tie, 0, 1.52, 0.176, body, 0.01);                     // tie
  rb(0.08, 0.06, 0.03, tie, 0, 1.7, 0.176, body, 0.01);                      // knot
  for (const s of [-1, 1]) { const l = rb(0.1, 0.42, 0.02, lapel, 0.12 * s, 1.55, 0.17, body, 0.01); l.rotation.z = -0.35 * s; }
  for (let i = 0; i < 2; i++) ball(0.015, chrome, 0.0, 1.3 - i * 0.1, 0.168, body);   // buttons
  rb(0.6, 0.12, 0.34, suit, 0, 1.72, 0, body, 0.06);                        // shoulders
  // left arm: suit sleeve and a hand
  rb(0.15, 0.36, 0.16, suit, -0.36, 1.48, 0, body, 0.05); rb(0.13, 0.32, 0.15, suit, -0.37, 1.16, 0.04, body, 0.05); ball(0.065, skin, -0.37, 0.97, 0.06, body);
  // right arm: chrome bionics with glowing joints and a forearm cannon
  ball(0.1, chrome, 0.36, 1.66, 0, body); cyl(0.06, 0.34, chrome, 0.38, 1.46, 0, body, 10); ball(0.07, red, 0.38, 1.28, 0.02, body);
  const fore = cyl(0.085, 0.42, chrome, 0.38, 1.24, 0.22, body, 12); fore.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16), i === 1 ? red : darkMat); r.position.set(0.38, 1.24, 0.08 + i * 0.12); body.add(r); }
  const muzzle = cyl(0.05, 0.04, red, 0.38, 1.24, 0.44, body, 12); muzzle.rotation.x = Math.PI / 2;
  // neck, head, slicked hair, half-chrome face and a red eye
  cyl(0.06, 0.1, skin, 0, 1.82, 0, body, 10); rb(0.16, 0.05, 0.14, shirt, 0, 1.79, 0.02, body, 0.02);
  const head = ball(0.14, skin, 0, 1.98, 0.01, body); head.scale.set(0.95, 1.12, 1);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), hair); cap.position.set(0, 2.01, -0.015); cap.scale.set(1, 0.85, 1.05); body.add(cap);
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.146, 14, 10, -0.2, Math.PI / 1.6, 0.6, 1.3), chrome); plate.position.set(0, 1.98, 0.012); plate.scale.set(0.95, 1.12, 1); body.add(plate);
  ball(0.025, red, 0.055, 2.0, 0.13, body);
  rb(0.03, 0.012, 0.02, darkMat, -0.055, 2.0, 0.132, body, 0.004);
  // glowing cables down his back
  for (const s of [-1, 1]) { const c = cyl(0.018, 0.5, red, 0.08 * s, 1.6, -0.17, body, 6); c.rotation.x = 0.15; }
  // a red hover ring around his feet, his personal shield
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 8, 48), red); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  g.userData.mat = suit; g.userData.ring = ring; g.userData.body = body; g.userData.legs = legsArr; g.userData.shadowR = 1.7;
  shadowsOn(g); return g;
}
// Razorback: a low, four-legged blade hound in chrome and blood red, with a spine of saw teeth
function razorModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.scale.setScalar(1.45);
  const hull = hullMat(0x6a2a34), chrome = new THREE.MeshStandardMaterial({ color: 0xd0d4de, roughness: 0.15, metalness: 1 }), red = glow(0xff1838, 2.8);
  const torso = rb(1.3, 0.8, 2.6, hull, 0, 1.45, 0, body, 0.3);                       // long chest
  rb(1.0, 0.6, 1.0, hull, 0, 1.55, -1.5, body, 0.22);                                  // haunches
  for (let i = 0; i < 4; i++) rb(1.36, 0.06, 0.18, red, 0, 1.3, 0.9 - i * 0.55, body, 0.02); // glowing rib lines
  // head: a wedge snout with jaw blades and a red eye slit
  const head = new THREE.Group(); head.position.set(0, 1.65, 1.55); body.add(head);
  rb(0.85, 0.55, 0.9, hull, 0, 0, 0.1, head, 0.15); rb(0.6, 0.3, 0.6, hull, 0, -0.12, 0.65, head, 0.1);
  rb(0.7, 0.07, 0.04, red, 0, 0.1, 0.56, head, 0.02);
  for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.6, 4), chrome); j.position.set(0.25 * s, -0.32, 0.8); j.rotation.x = Math.PI / 2 + 0.3; head.add(j); }
  // saw-tooth spine
  for (let i = 0; i < 7; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55 - Math.abs(i - 3) * 0.05, 4), chrome); t.position.set(0, 1.98, 1.0 - i * 0.42); t.rotation.x = -0.35; body.add(t); }
  // four legs that swing like a hound's, each ending in a blade claw
  const legsArr = [];
  for (const [x, z] of [[-0.62, 0.9], [0.62, 0.9], [-0.58, -1.45], [0.58, -1.45]]) {
    const leg = new THREE.Group(); leg.position.set(x, 1.3, z); body.add(leg);
    rb(0.26, 0.7, 0.32, hull, 0, -0.35, 0, leg, 0.08); ball(0.12, chrome, 0, -0.72, 0.02, leg);
    rb(0.2, 0.55, 0.24, hull, 0, -1.0, 0.08, leg, 0.06);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 4), chrome); claw.position.set(0, -1.26, 0.28); claw.rotation.x = Math.PI / 2; leg.add(claw);
    legsArr.push(leg);
  }
  const tail = cyl(0.06, 1.4, chrome, 0, 1.75, -2.4, body, 8); tail.rotation.x = 1.0;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.05, 8, 56), red); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  void torso;
  g.userData.mat = hull; g.userData.ring = ring; g.userData.body = body; g.userData.legs = legsArr; g.userData.shadowR = 3.8;
  shadowsOn(g); return g;
}
// Static Saint: a floating tesla shrine, a robed figure of copper coils with a halo of crackling static
function saintModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 0.5; body.scale.setScalar(1.15);
  const robe = hullMat(0x40476a), copper = new THREE.MeshStandardMaterial({ color: 0xc07a40, roughness: 0.3, metalness: 1 }), volt = glow(0xffe94a, 3), blue = glow(0x6ad8ff, 2.6);
  cyl(0.5, 2.2, robe, 0, 1.3, 0, body, 16, 1.25);                                     // robe
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.1, 0.04, 6, 28), copper); r.rotation.x = Math.PI / 2; r.position.y = 2.25 - i * 0.32; body.add(r); } // coil windings
  rb(1.3, 0.35, 0.6, robe, 0, 2.5, 0, body, 0.12);                                     // shoulders
  const head = ball(0.32, robe, 0, 2.95, 0, body); head.scale.set(0.9, 1.15, 0.9);
  rb(0.42, 0.08, 0.05, volt, 0, 2.97, 0.28, body, 0.02);                               // glowing eye band
  for (const s of [-1, 1]) { // raised arms ending in tesla orbs
    const arm = new THREE.Group(); arm.position.set(0.65 * s, 2.5, 0); arm.rotation.z = -0.9 * s; body.add(arm);
    cyl(0.1, 0.9, robe, 0, 0.45, 0, arm, 10); ball(0.2, blue, 0, 1.0, 0, arm);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 16), copper); c.position.y = 0.3 + i * 0.2; c.rotation.x = Math.PI / 2; arm.add(c); }
  }
  const halo = new THREE.Group(); halo.position.y = 3.45; body.add(halo);
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 40), volt));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), i % 2 ? volt : blue); sp.scale.y = 2.2; sp.position.set(Math.sin(a) * 0.55, Math.cos(a) * 0.55, 0); halo.add(sp); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 8, 56), volt); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
  g.userData.mat = robe; g.userData.ring = ring; g.userData.body = body; g.userData.radar = halo; g.userData.shadowR = 2.6;
  shadowsOn(g); return g;
}
// Aegis-7: a corporate security walker tank with a white shell, a cyan shield wall and twin laser turrets
function aegisModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const shell = hullMat(0xd8dce4), dark = hullMat(0x2a2e38), cyan = glow(0x3fe6f0, 2.6), shieldMat = new THREE.MeshBasicMaterial({ color: 0x3fe6f0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) { rb(0.9, 0.7, 3.0, dark, 1.35 * s, 0.4, 0, body, 0.18); for (let i = 0; i < 5; i++) cyl(0.2, 0.92, jointMat, 1.35 * s, 0.3, -1.1 + i * 0.55, body, 10).rotation.z = Math.PI / 2; } // tracks
  rb(2.4, 0.9, 2.6, shell, 0, 1.2, 0, body, 0.25);                                    // hull
  rb(2.42, 0.08, 2.62, cyan, 0, 1.05, 0, body, 0.03);
  rb(1.6, 0.7, 1.5, shell, 0, 2.0, -0.1, body, 0.2);                                  // turret block
  rb(1.0, 0.12, 0.06, cyan, 0, 2.05, 0.66, body, 0.03);                                // sensor slit
  const radar = new THREE.Group(); radar.position.set(0, 2.45, -0.1); body.add(radar);
  for (const s of [-1, 1]) { const b = cyl(0.12, 1.4, dark, 0.55 * s, 0, 0.6, radar, 10); b.rotation.x = Math.PI / 2; cyl(0.1, 0.06, cyan, 0.55 * s, 0, 1.32, radar, 10).rotation.x = Math.PI / 2; }
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 2.4, 32, 1, true, -0.9, 1.8), shieldMat); shield.position.y = 1.4; body.add(shield);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.06, 8, 56), cyan); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; g.add(ring);
  g.userData.mat = shell; g.userData.ring = ring; g.userData.body = body; g.userData.radar = radar; g.userData.shadowR = 3.6;
  shadowsOn(g); return g;
}
const BOSS_MODELS = { warden: wardenModel, hive: hiveModel, jugg: juggModel, glitch: glitchModel, exec: execModel, razor: razorModel, saint: saintModel, aegis: aegisModel };
export function bossModel(type = 'warden') { return (BOSS_MODELS[type] || wardenModel)(); }

const skinGlows = {}; const skinGlow = c => skinGlows[c] || (skinGlows[c] = glow(c, 2.4));
// gold crown and glow for elite enemies
const eliteMat = glow(0xffd060, 2.6);
function eliteMark(g, h) {
  const crown = new THREE.Group(); crown.position.y = h;
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), eliteMat); ring.rotation.x = Math.PI / 2; crown.add(ring); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), eliteMat); sp.position.set(Math.sin(a) * 0.22, 0.08, Math.cos(a) * 0.22); crown.add(sp); }
  g.add(crown); return crown;
}

export function makeEnemy(kind, KINDS, o = {}) {
  if (kind === 'boss') { const g = bossModel(o.boss); g.add(blobShadow(g.userData.shadowR || 4.5, 0.6)); return { g, parts: { body: g.userData.body, ring: g.userData.ring, radar: g.userData.radar, legs: g.userData.legs } }; }
  const e = kind === 'drone' ? drone(KINDS.drone.y) : kind === 'gunner' ? gunner() : brute();
  e.g.add(blobShadow(kind === 'brute' ? 1.9 : 0.9, 0.55));
  e.g.userData.mat = e.mat;
  shadowsOn(e.g);
  if (o.skin) { // a variant's paint job: hull colour and its own glow colour
    const gm = skinGlow(o.skin.glow);
    e.g.traverse(m => { if (!m.isMesh) return; if (m.material === RED || m.material === ORANGE) m.material = gm; else if (m.material.normalMap === P.normalMap) m.material.color.setHex(o.skin.hull); });
    if (o.skin.extra) o.skin.extra(e, { rb, cyl, ball, glow: gm, dark: darkMat, joint: jointMat });
  }
  if (o.elite) { e.g.scale.setScalar(1.3); e.parts.crown = eliteMark(e.g, kind === 'brute' ? 2.6 : kind === 'gunner' ? 2.05 : 1.75); e.mat.emissive = new THREE.Color(0xffb020); }
  return e;
}
